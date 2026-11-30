/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：deepseek-flash

【文件职责】
  「AI 迷雾侦探社」后端控制器：一个由大模型驱动的互动推理游戏。
  玩家拿到一桩命案，搜查地点、审问嫌疑人、出示证据，最后指认真凶；
  AI 分别扮演"每个嫌疑人"和"结案主持人"，真相只保存在后端内存里。

【为什么这是新方向】
  课上做过的 AI 客服、知识库、语音识别、图片识别，本质都是"你问我答"或"识别内容"。
  这个项目把 LLM 放进一个有状态、有秘密、有对抗的推理游戏里：
    - 每个嫌疑人由同一模型分饰，但人设、秘密、知不知道凶手完全不同；
    - 玩家可以用"证据"逼问，嫌疑人要按人设狡辩，不能直接认罪；
    - 真凶、动机、手法存在服务端 Map 中，前端拿不到，防止 F12 看答案；
    - 结案时 AI 根据玩家找到的线索写一段结案陈词，再由后端给出确定性评分。

【接口一览】
  GET  /api/detective/demo          载入内置案件
  POST /api/detective/case          AI 生成新案件（JSON 结构化输出）
  POST /api/detective/search        搜查某个地点，返回一条线索
  POST /api/detective/interrogate   审问某个嫌疑人（多轮 + 可出示证据）
  POST /api/detective/hint          侦探助手给一句不剧透的提示
  POST /api/detective/accuse        指认真凶，返回真相、评分与结案陈词

【答辩要点】
  - 同一个 Key、同一个模型，用不同 system 人设分饰多个角色（成本低、效果好）；
  - 案件 JSON 由模型生成，后端做字段校验与兜底，模型跑偏也不会白屏；
  - 真相只存后端，前端只拿到"公开档案"，这是比纯前端游戏更工程化的地方；
  - 评分用确定性规则，不交给模型，避免"AI 判案"不稳定。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

// 服务端案件仓库：key 是 caseId，value 是含真相的完整案件。
// 课程演示是单机单用户，内存存储足够；服务重启后旧案件失效，重新开局即可。
const zyx_caseStore = new Map();
const zyx_maxCases = 30;

/**
 * 内置案件：雨夜图书馆古籍失窃案。
 * 之所以内置一份，是为了保证课堂演示"网络慢/模型抖动"时也能完整玩一局。
 */
function zyx_builtinCase() {
  return {
    zyx_title: '雨夜 · 第七排书架',
    zyx_subtitle: '校图书馆古籍失窃案',
    zyx_difficulty: '★★☆',
    zyx_time: '11 月 21 日 21:30',
    zyx_place: '校图书馆四楼 · 古籍室',
    zyx_intro: '暴雨夜，图书馆提前闭馆。四楼古籍室的第七排书架旁，古籍修复师周明远倒在血泊中。监控在 21:10 到 21:25 之间出现雪花，四个人都留在了四楼。天亮前，你只有一次指认的机会。',
    zyx_victim: {
      zyx_name: '周明远',
      zyx_identity: '图书馆古籍修复师，58 岁',
      zyx_found: '倒在第七排书架旁，后脑有钝器伤；手边散落着半页被雨水打湿的鉴定报告，保险柜里的《山海经》残卷不翼而飞。死亡时间约 21:10—21:30。'
    },
    zyx_locations: [
      { zyx_id: 'loc_ancient', zyx_name: '古籍室', zyx_desc: '四楼最里侧，恒温恒湿，第七排书架旁拉着警戒线。' },
      { zyx_id: 'loc_backdoor', zyx_name: '后门走廊', zyx_desc: '铁门通向消防通道，雨声最大，地上有拖把拖过的水痕。' },
      { zyx_id: 'loc_monitor', zyx_name: '监控室', zyx_desc: '一楼保安室隔壁，屏幕墙还闪着雪花。' },
      { zyx_id: 'loc_office', zyx_name: '副馆长办公室', zyx_desc: '四楼东侧，桌上的视频会议终端还亮着待机灯。' },
      { zyx_id: 'loc_restore', zyx_name: '修复室', zyx_desc: '古籍室隔壁，工作台上摊着未完成的临摹纸。' },
      { zyx_id: 'loc_reading', zyx_name: '阅览区', zyx_desc: '四楼大厅，借阅台和门禁闸机都在这里。' }
    ],
    zyx_suspects: [
      {
        zyx_id: 's_gu',
        zyx_name: '顾言',
        zyx_identity: '图书馆副馆长，46 岁',
        zyx_age: '46',
        zyx_personality: '温和、滴水不漏，习惯用"按规定"压人。',
        zyx_alibi: '21:00—21:30 一直在四楼办公室和校外供应商打视频电话。',
        zyx_relation: '周明远的直属上级，两人近期因古籍数字化项目预算频繁争吵。',
        zyx_public: '主管古籍采购与借阅，最近在推进古籍数字化项目，是馆里最有实权的人。',
        zyx_secret: '三年前他利用职务把真残卷掉包，换成了高仿；周明远最近拿到了鉴定报告，准备第二天交到校长室。',
        zyx_knows: [
          '办公室有一套四件黄铜书具，是 2019 年馆办定制的',
          '后门的锁确实坏了',
          '陈默最近手头紧'
        ],
        zyx_isCulprit: true
      },
      {
        zyx_id: 's_lin',
        zyx_name: '林秋白',
        zyx_identity: '古籍修复师，周明远的徒弟，27 岁',
        zyx_age: '27',
        zyx_personality: '安静、敏感，说话轻声细语，紧张时会反复搓手指。',
        zyx_alibi: '21:00 后在修复室整理工具，听到过一声闷响，以为是雷。',
        zyx_relation: '周明远最信任的徒弟，也是最后一个见到他活着的人。',
        zyx_public: '最近在准备古籍修复师资格考试，经常一个人在修复室待到很晚。',
        zyx_secret: '她确实在偷偷临摹残卷，但只是为了练习；她 21:15 左右看到顾言从古籍室方向出来，却因为害怕丢工作不敢说。',
        zyx_knows: [
          '修复室里那张临摹纸是她自己的',
          '21:15 左右看到顾言从古籍室方向出来，袖口是湿的',
          '周明远最近一直在说什么"假的，都是假的"'
        ],
        zyx_isCulprit: false
      },
      {
        zyx_id: 's_chen',
        zyx_name: '陈默',
        zyx_identity: '图书馆夜班保安，34 岁',
        zyx_age: '34',
        zyx_personality: '急躁、爱抱怨，说话带点江湖气，被追问时会提高音量。',
        zyx_alibi: '21:00—21:30 在一楼巡逻，后门的锁坏了，他去修锁。',
        zyx_relation: '与周明远没有直接矛盾，只是经常被周明远投诉值班玩手机。',
        zyx_public: '最近被债主追债，情绪不稳定，值班时总在看手机。',
        zyx_secret: '他收了顾言两千块钱，帮忙在 21:10 关掉四楼走廊监控 15 分钟，并谎称是线路故障。',
        zyx_knows: [
          '四楼监控是手动关闭的，不是故障',
          '顾言给了他两千块现金',
          '后门锁是被人在里面撬的，不是外面'
        ],
        zyx_isCulprit: false
      },
      {
        zyx_id: 's_su',
        zyx_name: '苏晚晴',
        zyx_identity: '古典文献学研究生，24 岁',
        zyx_age: '24',
        zyx_personality: '骄傲、直接，不喜欢绕弯子，被质疑时会冷笑。',
        zyx_alibi: '21:00 前已经离开图书馆回宿舍，但借阅卡在 21:12 刷开了四楼门禁。',
        zyx_relation: '周明远的学生，因论文被公开批评而怀恨在心。',
        zyx_public: '成绩拔尖，最近因为论文抄袭的指控和周明远关系紧张。',
        zyx_secret: '她 21:12 确实回来过，是为了偷拿周明远扣下的论文修改稿；她看到古籍室门虚掩，但没进去。',
        zyx_knows: [
          '21:12 她回来拿论文修改稿',
          '古籍室的门当时虚掩着',
          '她听到里面有两个人压着声音争吵，其中一个声音很像顾言'
        ],
        zyx_isCulprit: false
      }
    ],
    zyx_clues: [
      {
        zyx_id: 'c1',
        zyx_location: 'loc_ancient',
        zyx_title: '黄铜书立',
        zyx_detail: '第七排书架旁的地毯上有一枚黄铜书立，底部沾着暗红色血迹；书立背面刻着"馆办 2019"。',
        zyx_scene: '你掀开警戒线，在第七排书架投下的阴影里看到一枚黄铜书立，血迹已经发暗，背面那行"馆办 2019"却很清楚。',
        zyx_key: true
      },
      {
        zyx_id: 'c2',
        zyx_location: 'loc_ancient',
        zyx_title: '半页鉴定报告',
        zyx_detail: '死者左手压着半页被雨水打湿的纸，上面写着"《山海经》残卷（馆藏编号 029）经鉴定为现代高仿，与三年前入库记录不符"，落款是周明远。',
        zyx_scene: '你抽出死者手下的半页纸，雨水把墨迹晕开了，但"现代高仿"四个字仍然刺眼。',
        zyx_key: true
      },
      {
        zyx_id: 'c3',
        zyx_location: 'loc_backdoor',
        zyx_title: '从里向外撬的门锁',
        zyx_detail: '后门锁芯有新鲜撬痕，但撬痕是从里面向外撬的；地上有一串湿脚印，从后门走到四楼，尺码 42，鞋底纹路是馆办统一配发的皮鞋。',
        zyx_scene: '你蹲下看后门的锁，撬痕的方向让你皱起眉——有人想把它伪装成外部入侵，但下手的位置不对。',
        zyx_key: false
      },
      {
        zyx_id: 'c4',
        zyx_location: 'loc_monitor',
        zyx_title: '被手动关闭的监控',
        zyx_detail: '21:10—21:25 四楼走廊监控被手动关闭，操作账号是保安陈默；同一时间，副馆长办公室的视频会议软件显示"麦克风静音、摄像头关闭"。',
        zyx_scene: '监控屏幕的雪花不是故障。日志里那行"手动关闭"和隔壁办公室的静音记录，在时间轴上严丝合缝。',
        zyx_key: true
      },
      {
        zyx_id: 'c5',
        zyx_location: 'loc_office',
        zyx_title: '缺了一件书具',
        zyx_detail: '办公室书柜上有一套黄铜书具，共四件，现在只剩三件；底座有与古籍室书立相同的"馆办 2019"刻字。',
        zyx_scene: '副馆长办公室收拾得很整齐，唯独书柜上那套黄铜书具空了一个位置，像被人匆忙抽走。',
        zyx_key: true
      },
      {
        zyx_id: 'c6',
        zyx_location: 'loc_restore',
        zyx_title: '临摹到一半的残卷',
        zyx_detail: '林秋白的工作台上摊着一张临摹到一半的残卷，旁边是她的练习笔记；纸墨都是旧的，但笔迹很新。',
        zyx_scene: '修复室的台灯还亮着，临摹纸上的墨迹没干透。这个姑娘显然在复制什么，但复制不等于盗窃。',
        zyx_key: false
      },
      {
        zyx_id: 'c7',
        zyx_location: 'loc_reading',
        zyx_title: '被撕掉的借阅记录',
        zyx_detail: '四楼门禁记录显示苏晚晴 21:12 刷卡进入、21:18 离开；但纸质登记本上 21:12 那一行被撕掉了。',
        zyx_scene: '电子门禁不会说谎：苏晚晴确实回来过。纸质登记本上那个缺口，反而让她的隐瞒显得可疑。',
        zyx_key: false
      },
      {
        zyx_id: 'c8',
        zyx_location: 'loc_backdoor',
        zyx_title: '滴水的黑伞',
        zyx_detail: '后门伞架上有一把黑色长柄伞，伞柄刻着"顾"字；伞面还在滴水，说明主人刚回来不久。',
        zyx_scene: '后门伞架上那把黑伞还在滴水，伞柄上的"顾"字被雨水泡得发亮。有人从外面回来，而且回来得很急。',
        zyx_key: true
      }
    ],
    zyx_solution: {
      zyx_culpritId: 's_gu',
      zyx_motive: '周明远拿到了残卷被掉包的鉴定报告，准备第二天交到校长室；顾言三年前用高仿换走真品，一旦曝光，职位和学术声誉全毁。',
      zyx_method: '21:10 顾言让陈默关闭四楼监控，从后门制造外部入侵假象；21:15 在古籍室与周明远争执，用办公室的黄铜书立击中其后脑，取走真残卷，留下高仿和半页报告，再回办公室保持视频会议在线。',
      zyx_explanation: '黄铜书立与办公室缺失的书具是一套；监控关闭时段与视频会议静音时段重合；后门脚印是馆办皮鞋且从内向外撬；顾言的伞还在滴水；周明远手边的鉴定报告直接指向掉包案。林秋白的临摹和苏晚晴的借阅记录都是烟雾弹。',
      zyx_keyClueIds: ['c1', 'c2', 'c4', 'c5', 'c8']
    }
  };
}

/**
 * 生成一个安全、不会重复的 caseId，并把完整案件存入服务端 Map。
 */
function zyx_storeCase(zyx_case) {
  const zyx_caseId = `zyx_det_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  zyx_case.zyx_caseId = zyx_caseId;
  zyx_caseStore.set(zyx_caseId, zyx_case);
  // 限制内存占用：超过上限就删掉最早的一局
  if (zyx_caseStore.size > zyx_maxCases) {
    const zyx_oldest = zyx_caseStore.keys().next().value;
    zyx_caseStore.delete(zyx_oldest);
  }
  return zyx_caseId;
}

/**
 * 把完整案件裁剪成"玩家可见档案"：
 * 去掉凶手标记、每个嫌疑人的秘密、全部线索和真相。
 */
function zyx_publicCase(zyx_case) {
  return {
    zyx_title: zyx_case.zyx_title,
    zyx_subtitle: zyx_case.zyx_subtitle,
    zyx_difficulty: zyx_case.zyx_difficulty,
    zyx_time: zyx_case.zyx_time,
    zyx_place: zyx_case.zyx_place,
    zyx_intro: zyx_case.zyx_intro,
    zyx_victim: zyx_case.zyx_victim,
    zyx_locations: zyx_case.zyx_locations,
    zyx_suspects: zyx_case.zyx_suspects.map(function zyx_publicSuspect(zyx_suspect) {
      return {
        zyx_id: zyx_suspect.zyx_id,
        zyx_name: zyx_suspect.zyx_name,
        zyx_identity: zyx_suspect.zyx_identity,
        zyx_age: zyx_suspect.zyx_age,
        zyx_personality: zyx_suspect.zyx_personality,
        zyx_alibi: zyx_suspect.zyx_alibi,
        zyx_relation: zyx_suspect.zyx_relation,
        zyx_public: zyx_suspect.zyx_public
      };
    }),
    zyx_clueCount: zyx_case.zyx_clues.length,
    zyx_locationCount: zyx_case.zyx_locations.length,
    zyx_notice: zyx_case.zyx_notice || ''
  };
}

/**
 * 上游英文报错翻译成中文友好提示。
 */
function zyx_formatAiError(zyx_message) {
  const zyx_text = String(zyx_message || '');
  if (/invalid|unauthor|token|key|401|403/i.test(zyx_text)) {
    return 'Key 无效，请检查 backend/.env 中的 ARK_API_KEY';
  }
  if (/timeout|ETIMEDOUT|abort/i.test(zyx_text)) {
    return 'AI 响应超时，请稍后重试';
  }
  return `AI 服务请求失败：${zyx_text}`;
}

/**
 * 调用火山方舟的统一封装。
 * zyx_options.jsonMode=true 时强制 JSON 输出（system 里必须出现 json 字样）。
 */
async function zyx_callArk(zyx_messages, zyx_options = {}) {
  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) {
    throw new Error('服务端未配置方舟密钥，请检查 backend/.env');
  }
  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';
  const zyx_payload = {
    model: zyx_model,
    messages: zyx_messages,
    thinking: { type: 'disabled' },
    temperature: zyx_options.temperature === undefined ? 0.8 : zyx_options.temperature,
    max_tokens: zyx_options.maxTokens || 800,
    stream: false
  };
  if (zyx_options.jsonMode) {
    zyx_payload.response_format = { type: 'json_object' };
  }

  console.log('[zyx][detective] ===== 发送给方舟的数据 START =====');
  console.log(JSON.stringify({ zyx_model: zyx_model, zyx_messages: zyx_messages }, null, 2));
  console.log('[zyx][detective] ===== 发送给方舟的数据 END =====');

  const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${zyx_apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(zyx_payload)
  });
  const zyx_data = await zyx_upstream.json();
  if (!zyx_upstream.ok) {
    const zyx_errorMsg = zyx_data.error && zyx_data.error.message
      ? zyx_data.error.message
      : `HTTP ${zyx_upstream.status}`;
    throw new Error(zyx_errorMsg);
  }
  const zyx_choice = zyx_data.choices && zyx_data.choices[0];
  return {
    zyx_reply: (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '',
    zyx_model: zyx_data.model || zyx_model,
    zyx_usage: zyx_data.usage || {}
  };
}

/**
 * 从模型回复中抽取 JSON 对象，兼容 ```json 代码块和前后废话。
 */
function zyx_parseJson(zyx_reply) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\{[\s\S]*\})/);
  try {
    const zyx_parsed = JSON.parse(zyx_match ? zyx_match[1] : zyx_text);
    return zyx_parsed && typeof zyx_parsed === 'object' ? zyx_parsed : null;
  } catch (zyx_error) {
    return null;
  }
}

/**
 * 宽松布尔解析：模型可能把 true/false 输出成字符串或数字，不能直接用 Boolean()。
 */
function zyx_toBool(zyx_value) {
  return zyx_value === true || zyx_value === 1 || zyx_value === 'true' || zyx_value === '1';
}

/**
 * 把 AI 生成的无前缀 JSON 规范化成内部 zyx_ 字段，并做一致性校验。
 * 返回 null 表示这份案件不可用，调用方会回退到内置案件。
 */
function zyx_normalizeGeneratedCase(zyx_raw) {
  if (!zyx_raw || typeof zyx_raw !== 'object') {
    return null;
  }
  const zyx_locationsRaw = Array.isArray(zyx_raw.locations) ? zyx_raw.locations : [];
  const zyx_suspectsRaw = Array.isArray(zyx_raw.suspects) ? zyx_raw.suspects : [];
  const zyx_cluesRaw = Array.isArray(zyx_raw.clues) ? zyx_raw.clues : [];
  if (zyx_locationsRaw.length < 3 || zyx_suspectsRaw.length < 3 || zyx_cluesRaw.length < 5) {
    return null;
  }

  const zyx_locations = zyx_locationsRaw.slice(0, 6).map(function zyx_mapLocation(zyx_item, zyx_index) {
    return {
      zyx_id: String(zyx_item.id || `loc_${zyx_index + 1}`),
      zyx_name: String(zyx_item.name || `地点 ${zyx_index + 1}`).slice(0, 30),
      zyx_desc: String(zyx_item.desc || '').slice(0, 120)
    };
  });
  const zyx_locationIds = zyx_locations.map(function zyx_locId(zyx_item) { return zyx_item.zyx_id; });
  const zyx_locationNames = zyx_locations.map(function zyx_locName(zyx_item) { return zyx_item.zyx_name; });

  const zyx_suspects = zyx_suspectsRaw.slice(0, 4).map(function zyx_mapSuspect(zyx_item, zyx_index) {
    return {
      zyx_id: String(zyx_item.id || `s_${zyx_index + 1}`),
      zyx_name: String(zyx_item.name || `嫌疑人 ${zyx_index + 1}`).slice(0, 20),
      zyx_identity: String(zyx_item.identity || '身份不明').slice(0, 60),
      zyx_age: String(zyx_item.age || '').slice(0, 10),
      zyx_personality: String(zyx_item.personality || '性格内敛').slice(0, 100),
      zyx_alibi: String(zyx_item.alibi || '拒绝说明').slice(0, 120),
      zyx_relation: String(zyx_item.relation || '与死者关系一般').slice(0, 120),
      zyx_public: String(zyx_item.public || '').slice(0, 160),
      zyx_secret: String(zyx_item.secret || '没有不可告人的秘密').slice(0, 220),
      zyx_knows: Array.isArray(zyx_item.knows)
        ? zyx_item.knows.slice(0, 5).map(function zyx_know(zyx_k) { return String(zyx_k).slice(0, 120); })
        : [],
      zyx_isCulprit: zyx_toBool(zyx_item.isCulprit)
    };
  });
  const zyx_suspectIds = zyx_suspects.map(function zyx_sid(zyx_item) { return zyx_item.zyx_id; });

  // 线索地点兼容 id 或名称；实在匹配不上就放到第一个地点
  const zyx_clues = zyx_cluesRaw.slice(0, 9).map(function zyx_mapClue(zyx_item, zyx_index) {
    let zyx_location = String(zyx_item.location || '');
    if (!zyx_locationIds.includes(zyx_location)) {
      const zyx_nameIndex = zyx_locationNames.indexOf(zyx_location);
      zyx_location = zyx_nameIndex >= 0 ? zyx_locationIds[zyx_nameIndex] : zyx_locationIds[0];
    }
    return {
      zyx_id: String(zyx_item.id || `c_${zyx_index + 1}`),
      zyx_location: zyx_location,
      zyx_title: String(zyx_item.title || `线索 ${zyx_index + 1}`).slice(0, 40),
      zyx_detail: String(zyx_item.detail || '').slice(0, 220),
      zyx_scene: String(zyx_item.scene || '').slice(0, 160),
      zyx_key: zyx_toBool(zyx_item.key)
    };
  });

  const zyx_solutionRaw = zyx_raw.solution && typeof zyx_raw.solution === 'object' ? zyx_raw.solution : {};
  let zyx_culpritId = String(zyx_solutionRaw.culpritId || '');
  if (!zyx_suspectIds.includes(zyx_culpritId)) {
    const zyx_marked = zyx_suspects.find(function zyx_findCulprit(zyx_item) { return zyx_item.zyx_isCulprit; });
    zyx_culpritId = zyx_marked ? zyx_marked.zyx_id : zyx_suspectIds[zyx_suspectIds.length - 1];
  }
  // 强制只有一个人被标记为凶手，避免模型标了多个
  zyx_suspects.forEach(function zyx_syncCulprit(zyx_item) {
    zyx_item.zyx_isCulprit = zyx_item.zyx_id === zyx_culpritId;
  });

  let zyx_keyClueIds = Array.isArray(zyx_solutionRaw.keyClueIds)
    ? zyx_solutionRaw.keyClueIds.map(String).filter(function zyx_keepKey(zyx_id) {
      return zyx_clues.some(function zyx_hasClue(zyx_clue) { return zyx_clue.zyx_id === zyx_id; });
    })
    : [];
  if (zyx_keyClueIds.length < 2) {
    const zyx_markedKeys = zyx_clues
      .filter(function zyx_marked(zyx_clue) { return zyx_clue.zyx_key; })
      .map(function zyx_keyId(zyx_clue) { return zyx_clue.zyx_id; });
    zyx_keyClueIds = zyx_markedKeys.length >= 2
      ? zyx_markedKeys
      : zyx_clues.slice(0, 3).map(function zyx_firstKey(zyx_clue) { return zyx_clue.zyx_id; });
  }

  return {
    zyx_title: String(zyx_raw.title || '无名案件').slice(0, 40),
    zyx_subtitle: String(zyx_raw.subtitle || 'AI 生成推理案件').slice(0, 40),
    zyx_difficulty: String(zyx_raw.difficulty || '★★☆').slice(0, 8),
    zyx_time: String(zyx_raw.time || '').slice(0, 40),
    zyx_place: String(zyx_raw.place || '').slice(0, 60),
    zyx_intro: String(zyx_raw.intro || '').slice(0, 260),
    zyx_victim: {
      zyx_name: String((zyx_raw.victim && zyx_raw.victim.name) || '死者').slice(0, 20),
      zyx_identity: String((zyx_raw.victim && zyx_raw.victim.identity) || '身份不明').slice(0, 80),
      zyx_found: String((zyx_raw.victim && zyx_raw.victim.found) || '死因不明').slice(0, 260)
    },
    zyx_locations: zyx_locations,
    zyx_suspects: zyx_suspects,
    zyx_clues: zyx_clues,
    zyx_solution: {
      zyx_culpritId: zyx_culpritId,
      zyx_motive: String(zyx_solutionRaw.motive || '暂无').slice(0, 260),
      zyx_method: String(zyx_solutionRaw.method || '暂无').slice(0, 260),
      zyx_explanation: String(zyx_solutionRaw.explanation || '暂无').slice(0, 320),
      zyx_keyClueIds: zyx_keyClueIds
    }
  };
}

/**
 * 读取案件，找不到时回写失败响应并返回 null。
 */
function zyx_getCase(zyx_body, zyx_res) {
  const zyx_caseId = String(zyx_body.zyx_caseId || zyx_body.caseId || '');
  const zyx_case = zyx_caseStore.get(zyx_caseId);
  if (!zyx_case) {
    zyx_response.zyx_fail(zyx_res, '案件不存在或已过期，请重新开局', 404);
    return null;
  }
  return zyx_case;
}

/**
 * 把客户端传来的 foundClueIds 映射成案件中的线索对象。
 */
function zyx_findClues(zyx_case, zyx_ids) {
  const zyx_set = new Set(Array.isArray(zyx_ids) ? zyx_ids.map(String) : []);
  return zyx_case.zyx_clues.filter(function zyx_keep(zyx_clue) { return zyx_set.has(zyx_clue.zyx_id); });
}

/**
 * 按地点 id 找地点名；找不到时回退"现场"，避免 AI 生成数据缺字段导致报错。
 */
function zyx_locationName(zyx_case, zyx_locationId) {
  const zyx_location = zyx_case.zyx_locations.find(function zyx_find(zyx_item) {
    return zyx_item.zyx_id === zyx_locationId;
  });
  return zyx_location ? zyx_location.zyx_name : '现场';
}

/**
 * GET /api/detective/demo：载入内置案件，返回公开档案 + caseId。
 */
function zyx_demoCase(zyx_req, zyx_res) {
  const zyx_case = zyx_builtinCase();
  const zyx_caseId = zyx_storeCase(zyx_case);
  zyx_response.zyx_success(zyx_res, {
    zyx_caseId: zyx_caseId,
    zyx_case: zyx_publicCase(zyx_case),
    zyx_model: process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628'
  }, '内置案件加载成功');
}

/**
 * POST /api/detective/case：AI 生成一桩新案件。
 * 生成失败或结构不合格时，自动回退到内置案件并给出提示，保证演示不中断。
 */
async function zyx_generateCase(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_theme = String(zyx_body.theme || zyx_body.zyx_theme || '校园悬疑').slice(0, 40);
  const zyx_difficulty = String(zyx_body.difficulty || zyx_body.zyx_difficulty || '★★☆').slice(0, 8);

  const zyx_system = '你是一名中文悬疑推理游戏设计师。请设计一个原创、可推理、逻辑自洽的短篇侦探案件，' +
    '并且只输出一个严格的 JSON 对象，不要任何解释、Markdown 或代码块。' +
    'JSON 结构必须如下：' +
    '{"title":"案件标题","subtitle":"副标题","difficulty":"★☆☆|★★☆|★★★","time":"案发时间","place":"案发地点",' +
    '"intro":"120字以内的案件引言","victim":{"name":"死者","identity":"身份","found":"尸体与现场概况"},' +
    '"locations":[{"id":"loc_1","name":"地点名","desc":"地点描述"}],' +
    '"suspects":[{"id":"s_1","name":"姓名","identity":"身份","age":"年龄","personality":"性格","alibi":"公开说辞",' +
    '"relation":"与死者关系","public":"公开信息","secret":"不可告人的秘密","knows":["知道的事"],"isCulprit":true}],' +
    '"clues":[{"id":"c_1","location":"loc_1","title":"线索名","detail":"线索详情","scene":"搜查时的画面描写","key":true}],' +
    '"solution":{"culpritId":"s_x","motive":"动机","method":"手法","explanation":"推理链","keyClueIds":["c_1","c_2","c_3"]}}。' +
    '要求：3 到 4 名嫌疑人，恰好 1 名凶手；4 到 6 个地点；6 到 9 条线索，至少 3 条关键线索直接指向凶手；' +
    '每名嫌疑人都有秘密和动机，但只有真凶真正杀人；时间线清晰，线索能支撑唯一结论；' +
    '所有 id 使用英文加数字并保持一致；不要出现真实人名或真实机构；语言为中文，风格冷峻克制。';

  const zyx_user = `主题：${zyx_theme}。难度：${zyx_difficulty}。请输出严格的 JSON 案件。`;

  try {
    const zyx_result = await zyx_callArk([
      { role: 'system', content: zyx_system },
      { role: 'user', content: zyx_user }
    ], { jsonMode: true, temperature: 0.9, maxTokens: 3000 });

    const zyx_parsed = zyx_parseJson(zyx_result.zyx_reply);
    const zyx_case = zyx_normalizeGeneratedCase(zyx_parsed);
    if (!zyx_case) {
      throw new Error('AI 返回的案件结构不完整');
    }
    zyx_case.zyx_notice = `本局由 AI 根据「${zyx_theme}」即时生成。`;
    const zyx_caseId = zyx_storeCase(zyx_case);
    zyx_response.zyx_success(zyx_res, {
      zyx_caseId: zyx_caseId,
      zyx_case: zyx_publicCase(zyx_case),
      zyx_model: zyx_result.zyx_model,
      zyx_usage: zyx_result.zyx_usage
    }, 'AI 案件生成成功');
  } catch (zyx_error) {
    console.error('[zyx][detective] 生成案件失败：', zyx_error.message);
    // 兜底：用内置案件继续，前端会显示提示
    const zyx_fallback = zyx_builtinCase();
    zyx_fallback.zyx_notice = 'AI 生成超时或格式异常，已切换为内置案件，可直接开始调查。';
    const zyx_caseId = zyx_storeCase(zyx_fallback);
    zyx_response.zyx_success(zyx_res, {
      zyx_caseId: zyx_caseId,
      zyx_case: zyx_publicCase(zyx_fallback),
      zyx_fallback: true
    }, '已切换为内置案件');
  }
}

/**
 * POST /api/detective/search：搜查地点，按顺序返回该地点尚未发现的线索。
 */
function zyx_searchLocation(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_case = zyx_getCase(zyx_body, zyx_res);
  if (!zyx_case) {
    return;
  }
  const zyx_locationId = String(zyx_body.zyx_locationId || zyx_body.locationId || '');
  const zyx_location = zyx_case.zyx_locations.find(function zyx_findLoc(zyx_item) {
    return zyx_item.zyx_id === zyx_locationId;
  });
  if (!zyx_location) {
    zyx_response.zyx_fail(zyx_res, '搜查地点不存在', 400);
    return;
  }

  const zyx_found = zyx_findClues(zyx_case, zyx_body.zyx_foundClueIds || zyx_body.foundClueIds);
  const zyx_foundIds = new Set(zyx_found.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; }));
  const zyx_remaining = zyx_case.zyx_clues.filter(function zyx_filter(zyx_clue) {
    return zyx_clue.zyx_location === zyx_locationId && !zyx_foundIds.has(zyx_clue.zyx_id);
  });

  if (zyx_remaining.length === 0) {
    zyx_response.zyx_success(zyx_res, {
      zyx_empty: true,
      zyx_narration: `你重新搜查了${zyx_location.zyx_name}，没有发现新的线索。`
    }, '没有新的线索');
    return;
  }

  const zyx_clue = zyx_remaining[0];
  zyx_response.zyx_success(zyx_res, {
    zyx_clue: {
      zyx_id: zyx_clue.zyx_id,
      zyx_location: zyx_clue.zyx_location,
      zyx_title: zyx_clue.zyx_title,
      zyx_detail: zyx_clue.zyx_detail,
      zyx_scene: zyx_clue.zyx_scene
    },
    zyx_narration: zyx_clue.zyx_scene || `在${zyx_location.zyx_name}，你发现了「${zyx_clue.zyx_title}」。`,
    zyx_remainingCount: zyx_remaining.length - 1
  }, `发现线索：${zyx_clue.zyx_title}`);
}

/**
 * 构造嫌疑人 system 人设。
 * 同一个模型分饰多人，区别全在这段"只有后端知道"的设定里。
 */
function zyx_buildSuspectSystem(zyx_case, zyx_suspect, zyx_foundClues) {
  const zyx_others = zyx_case.zyx_suspects
    .filter(function zyx_other(zyx_item) { return zyx_item.zyx_id !== zyx_suspect.zyx_id; })
    .map(function zyx_line(zyx_item) {
      return `- ${zyx_item.zyx_name}（${zyx_item.zyx_identity}）：公开说辞「${zyx_item.zyx_alibi}」`;
    })
    .join('\n');

  const zyx_evidence = zyx_foundClues.length
    ? zyx_foundClues.map(function zyx_ev(zyx_clue) { return `「${zyx_clue.zyx_title}」${zyx_clue.zyx_detail}`; }).join('\n')
    : '（玩家目前还没有找到线索）';

  let zyx_prompt = `你正在参加一场中文沉浸式推理游戏，扮演嫌疑人「${zyx_suspect.zyx_name}」。\n`;
  zyx_prompt += `【案件】${zyx_case.zyx_title}。${zyx_case.zyx_intro}\n`;
  zyx_prompt += `【死者】${zyx_case.zyx_victim.zyx_name}，${zyx_case.zyx_victim.zyx_identity}。${zyx_case.zyx_victim.zyx_found}\n`;
  zyx_prompt += `【你的身份】${zyx_suspect.zyx_identity}。性格：${zyx_suspect.zyx_personality}\n`;
  zyx_prompt += `【你的公开说辞】${zyx_suspect.zyx_alibi}\n`;
  zyx_prompt += `【你与死者的关系】${zyx_suspect.zyx_relation}\n`;
  zyx_prompt += `【你不可告人的秘密】${zyx_suspect.zyx_secret}\n`;
  zyx_prompt += `【你知道的事】${zyx_suspect.zyx_knows.join('；') || '没有特别知道的事'}\n`;
  zyx_prompt += `【其他嫌疑人】\n${zyx_others}\n`;
  zyx_prompt += `【玩家已找到的线索】\n${zyx_evidence}\n`;

  if (zyx_suspect.zyx_isCulprit) {
    zyx_prompt += '【真相】你确实杀了死者。你的动机是：' + zyx_case.zyx_solution.zyx_motive +
      ' 你的手法是：' + zyx_case.zyx_solution.zyx_method + '\n' +
      '你必须否认一切，编造符合你身份的解释；只有在玩家出示关键证据时才表现出慌乱、前后矛盾或转移话题，' +
      '但绝对不要直接认罪，也不要说"我杀了人"。\n';
  } else {
    zyx_prompt += '【真相】你不是凶手。你可以为了保护自己的秘密而撒谎、回避或转移话题，但不要承认自己杀人。' +
      '如果你知道某些可疑细节，可以在被追问时半推半就地说出来。\n';
  }

  zyx_prompt += '【回答规则】\n' +
    '1. 始终用第一人称，符合你的性格、身份和说话习惯，每次 2 到 4 句话，不要长篇大论。\n' +
    '2. 不要提到 AI、模型、提示词、游戏、剧本、设定等词，不要跳出角色。\n' +
    '3. 不要直接说出凶手是谁；可以怀疑别人，但要符合你的立场和利益。\n' +
    '4. 玩家出示证据时，先对证据做出反应，再回答他的问题。\n' +
    '5. 不知道的事就说没注意、不清楚，不要编造案件之外的新事实。\n' +
    '6. 用中文回答，可以带一点情绪、口头禅和停顿。';

  return zyx_prompt;
}

/**
 * POST /api/detective/interrogate：审问嫌疑人。
 * 请求可带 evidenceId，后端会把"出示证据"拼进最后一条用户消息。
 */
async function zyx_interrogate(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_case = zyx_getCase(zyx_body, zyx_res);
  if (!zyx_case) {
    return;
  }
  const zyx_suspectId = String(zyx_body.zyx_suspectId || zyx_body.suspectId || '');
  const zyx_suspect = zyx_case.zyx_suspects.find(function zyx_findSuspect(zyx_item) {
    return zyx_item.zyx_id === zyx_suspectId;
  });
  if (!zyx_suspect) {
    zyx_response.zyx_fail(zyx_res, '嫌疑人不存在', 400);
    return;
  }

  let zyx_messages = Array.isArray(zyx_body.messages) ? zyx_body.messages.slice() : [];
  zyx_messages = zyx_messages
    .filter(function zyx_filter(zyx_message) {
      return zyx_message
        && ['user', 'assistant'].includes(zyx_message.role)
        && typeof zyx_message.content === 'string'
        && zyx_message.content.trim();
    })
    .slice(-12)
    .map(function zyx_map(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content.slice(0, 800) };
    });
  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '审问内容不能为空', 400);
    return;
  }

  // 出示证据：拼到最后一条 user 消息里，让模型同时回应"证据 + 问题"
  const zyx_evidenceId = String(zyx_body.zyx_evidenceId || zyx_body.evidenceId || '');
  if (zyx_evidenceId) {
    const zyx_evidence = zyx_case.zyx_clues.find(function zyx_findClue(zyx_item) {
      return zyx_item.zyx_id === zyx_evidenceId;
    });
    if (zyx_evidence) {
      const zyx_last = zyx_messages[zyx_messages.length - 1];
      if (zyx_last && zyx_last.role === 'user') {
        zyx_last.content = `【你向${zyx_suspect.zyx_name}出示了证据：${zyx_evidence.zyx_title}——${zyx_evidence.zyx_detail}】\n\n玩家的提问：${zyx_last.content}`;
      } else {
        zyx_messages.push({
          role: 'user',
          content: `【你向${zyx_suspect.zyx_name}出示了证据：${zyx_evidence.zyx_title}——${zyx_evidence.zyx_detail}】`
        });
      }
    }
  }

  const zyx_foundClues = zyx_findClues(zyx_case, zyx_body.zyx_foundClueIds || zyx_body.foundClueIds);
  const zyx_system = zyx_buildSuspectSystem(zyx_case, zyx_suspect, zyx_foundClues);
  zyx_messages.unshift({ role: 'system', content: zyx_system });

  try {
    const zyx_result = await zyx_callArk(zyx_messages, {
      jsonMode: false,
      temperature: 0.85,
      maxTokens: 500
    });
    console.log('[zyx][detective] ===== 接收自方舟的数据 START =====');
    console.log(JSON.stringify({ zyx_reply: zyx_result.zyx_reply }, null, 2));
    console.log('[zyx][detective] ===== 接收自方舟的数据 END =====');
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_result.zyx_reply,
      zyx_suspectId: zyx_suspect.zyx_id,
      zyx_suspectName: zyx_suspect.zyx_name,
      zyx_model: zyx_result.zyx_model,
      zyx_usage: zyx_result.zyx_usage
    }, '审问完成');
  } catch (zyx_error) {
    console.error('[zyx][detective] 审问失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

/**
 * POST /api/detective/hint：侦探助手给一句不剧透的提示。
 * 模型失败时用确定性兜底：指向一条尚未找到的关键线索所在地点。
 */
async function zyx_hint(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_case = zyx_getCase(zyx_body, zyx_res);
  if (!zyx_case) {
    return;
  }
  const zyx_foundClues = zyx_findClues(zyx_case, zyx_body.zyx_foundClueIds || zyx_body.foundClueIds);
  const zyx_foundIds = new Set(zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; }));
  const zyx_missingKey = zyx_case.zyx_solution.zyx_keyClueIds
    .filter(function zyx_missing(zyx_id) { return !zyx_foundIds.has(zyx_id); })
    .map(function zyx_clue(zyx_id) {
      return zyx_case.zyx_clues.find(function zyx_find(zyx_clue) { return zyx_clue.zyx_id === zyx_id; });
    })
    .filter(Boolean);

  const zyx_system = '你是一名推理游戏里的侦探助手，知道案件真相。请根据玩家已找到的线索，给一句 60 字以内的中文提示，' +
    '帮助玩家推进推理，但不要直接说出凶手名字，也不要编造案件之外的新线索。语气像冷静的搭档，不要 Markdown。';
  const zyx_user = `案件：${zyx_case.zyx_title}\n真相：凶手是 ${zyx_case.zyx_solution.zyx_culpritId}，动机：${zyx_case.zyx_solution.zyx_motive}\n` +
    `玩家已找到的线索：${zyx_foundClues.map(function zyx_t(zyx_clue) { return zyx_clue.zyx_title; }).join('、') || '无'}\n` +
    `还没被发现的关键线索：${zyx_missingKey.map(function zyx_t(zyx_clue) { return `${zyx_clue.zyx_title}（在${zyx_locationName(zyx_case, zyx_clue.zyx_location)}）`; }).join('；') || '无'}\n` +
    '请给一句提示。';

  try {
    const zyx_result = await zyx_callArk([
      { role: 'system', content: zyx_system },
      { role: 'user', content: zyx_user }
    ], { jsonMode: false, temperature: 0.7, maxTokens: 200 });
    zyx_response.zyx_success(zyx_res, {
      zyx_hint: zyx_result.zyx_reply.trim(),
      zyx_model: zyx_result.zyx_model
    }, '提示已生成');
  } catch (zyx_error) {
    console.error('[zyx][detective] 提示失败：', zyx_error.message);
    // 兜底：指向一条尚未找到的关键线索
    let zyx_fallback = '再仔细看看现场，有些细节可能被忽略了。';
    if (zyx_missingKey.length) {
      const zyx_first = zyx_missingKey[0];
      zyx_fallback = `建议再搜查一次${zyx_locationName(zyx_case, zyx_first.zyx_location)}，那里还有没被注意到的细节。`;
    }
    zyx_response.zyx_success(zyx_res, {
      zyx_hint: zyx_fallback,
      zyx_fallback: true
    }, '提示已生成（兜底）');
  }
}

/**
 * POST /api/detective/accuse：指认真凶。
 * 对错由后端确定性判断；AI 只负责写结案陈词，避免模型"判错案"。
 */
async function zyx_accuse(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_case = zyx_getCase(zyx_body, zyx_res);
  if (!zyx_case) {
    return;
  }
  const zyx_accusedId = String(zyx_body.zyx_accusedId || zyx_body.accusedId || '');
  const zyx_accused = zyx_case.zyx_suspects.find(function zyx_find(zyx_item) {
    return zyx_item.zyx_id === zyx_accusedId;
  });
  if (!zyx_accused) {
    zyx_response.zyx_fail(zyx_res, '请选择要指认的嫌疑人', 400);
    return;
  }

  const zyx_culprit = zyx_case.zyx_suspects.find(function zyx_find(zyx_item) {
    return zyx_item.zyx_id === zyx_case.zyx_solution.zyx_culpritId;
  });
  const zyx_correct = zyx_accusedId === zyx_case.zyx_solution.zyx_culpritId;
  const zyx_foundClues = zyx_findClues(zyx_case, zyx_body.zyx_foundClueIds || zyx_body.foundClueIds);
  const zyx_foundIds = new Set(zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; }));
  const zyx_totalKey = zyx_case.zyx_solution.zyx_keyClueIds.length || 1;
  const zyx_foundKey = zyx_case.zyx_solution.zyx_keyClueIds.filter(function zyx_key(zyx_id) {
    return zyx_foundIds.has(zyx_id);
  }).length;
  const zyx_ratio = zyx_foundKey / zyx_totalKey;

  const zyx_questionCount = Math.max(0, Number(zyx_body.zyx_questionCount || zyx_body.questionCount) || 0);
  const zyx_hintCount = Math.max(0, Number(zyx_body.zyx_hintCount || zyx_body.hintCount) || 0);

  // 确定性评分：指认正确是前提，找到的关键线索越多、提问/提示越少，分越高
  let zyx_score;
  if (zyx_correct) {
    zyx_score = 55 + Math.round(25 * zyx_ratio);
    if (zyx_questionCount <= 12) {
      zyx_score += 10;
    } else if (zyx_questionCount <= 20) {
      zyx_score += 5;
    }
    if (zyx_hintCount === 0) {
      zyx_score += 10;
    } else if (zyx_hintCount <= 2) {
      zyx_score += 5;
    }
  } else {
    zyx_score = 15 + Math.round(15 * zyx_ratio);
    zyx_score = Math.min(zyx_score, 49);
  }
  zyx_score = Math.max(0, Math.min(100, zyx_score));
  const zyx_rank = zyx_score >= 90 ? 'S' : zyx_score >= 80 ? 'A' : zyx_score >= 65 ? 'B' : zyx_score >= 50 ? 'C' : 'D';

  const zyx_keyClues = zyx_case.zyx_solution.zyx_keyClueIds.map(function zyx_keyClue(zyx_id) {
    return zyx_case.zyx_clues.find(function zyx_find(zyx_clue) { return zyx_clue.zyx_id === zyx_id; });
  }).filter(Boolean);

  // 结案陈词交给 AI 写：有画面感，但真相字段由后端提供，模型不能改判
  const zyx_system = '你是一名推理游戏的主持人。请根据给出的案件真相，写一段 150 到 220 字的中文结案陈词：' +
    '先公布真凶、动机和手法，再点评玩家这一局的推理表现。语气冷静、有画面感，不要 Markdown，不要 JSON，不要编造案件之外的信息。';
  const zyx_user = `案件：${zyx_case.zyx_title}\n真凶：${zyx_culprit ? zyx_culprit.zyx_name : '未知'}\n` +
    `玩家指认：${zyx_accused.zyx_name}（${zyx_correct ? '正确' : '错误'}）\n` +
    `动机：${zyx_case.zyx_solution.zyx_motive}\n手法：${zyx_case.zyx_solution.zyx_method}\n` +
    `推理链：${zyx_case.zyx_solution.zyx_explanation}\n` +
    `玩家找到的线索：${zyx_foundClues.map(function zyx_t(zyx_clue) { return zyx_clue.zyx_title; }).join('、') || '无'}\n` +
    `玩家提问 ${zyx_questionCount} 次，使用提示 ${zyx_hintCount} 次。请写结案陈词。`;

  let zyx_report = '';
  let zyx_reportModel = '';
  try {
    const zyx_result = await zyx_callArk([
      { role: 'system', content: zyx_system },
      { role: 'user', content: zyx_user }
    ], { jsonMode: false, temperature: 0.7, maxTokens: 500 });
    zyx_report = zyx_result.zyx_reply.trim();
    zyx_reportModel = zyx_result.zyx_model;
  } catch (zyx_error) {
    console.error('[zyx][detective] 结案陈词生成失败：', zyx_error.message);
    zyx_report = zyx_correct
      ? `案子破了。真凶是${zyx_culprit ? zyx_culprit.zyx_name : '未知'}。${zyx_case.zyx_solution.zyx_explanation}`
      : `你指认了${zyx_accused.zyx_name}，但真正的凶手是${zyx_culprit ? zyx_culprit.zyx_name : '未知'}。${zyx_case.zyx_solution.zyx_explanation}`;
  }

  zyx_response.zyx_success(zyx_res, {
    zyx_correct: zyx_correct,
    zyx_accusedName: zyx_accused.zyx_name,
    zyx_culpritName: zyx_culprit ? zyx_culprit.zyx_name : '未知',
    zyx_motive: zyx_case.zyx_solution.zyx_motive,
    zyx_method: zyx_case.zyx_solution.zyx_method,
    zyx_explanation: zyx_case.zyx_solution.zyx_explanation,
    zyx_keyClues: zyx_keyClues.map(function zyx_publicClue(zyx_clue) {
      return { zyx_title: zyx_clue.zyx_title, zyx_detail: zyx_clue.zyx_detail };
    }),
    zyx_foundKeyCount: zyx_foundKey,
    zyx_totalKeyCount: zyx_totalKey,
    zyx_questionCount: zyx_questionCount,
    zyx_hintCount: zyx_hintCount,
    zyx_score: zyx_score,
    zyx_rank: zyx_rank,
    zyx_report: zyx_report,
    zyx_model: zyx_reportModel
  }, zyx_correct ? '指认正确，案件告破' : '指认错误，真相另有其人');
}

module.exports = {
  zyx_demoCase,
  zyx_generateCase,
  zyx_searchLocation,
  zyx_interrogate,
  zyx_hint,
  zyx_accuse
};
