/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

【文件职责】
  GitHub Pages 静态托管适配层。Pages 只提供静态文件、没有 Node 后端，
  本脚本在 github.io 域名下拦截原生 fetch：
  - 数据库读取类接口 → 读 frontend/data/ 下从 Supabase 导出的静态 JSON 快照；
  - 通用 AI 对话 / 图像识别 → Supabase Edge Function（云函数），失败自动回退演示；
  - 视频、错题、生成式界面、语音、知识库管理、侦探社等工具类 → 内置演示数据。

【为什么不直接前端连 Supabase / 调大模型】
  - 项目规则禁止第三方库和 CDN，不能用 @supabase/supabase-js；
  - 大模型 Key 只存在后端 .env / Supabase Secrets，前端绝不能拿到；
  - 静态快照 + 内置演示零依赖，云函数负责真实 AI，二者结合适合课程在线展示。

【答辩说法】
  线上 Pages 是"静态演示版"（读 Supabase 快照 + 云函数真 AI + 工具类内置演示）；
  本地 8029 是"完整版"（真连 Supabase + 真调大模型）。数据是同一套。
*/
(function zyx_initStaticApi() {
  'use strict';

  var zyx_isPages = /\.github\.io$/i.test(window.location.hostname);
  if (!zyx_isPages) return;

  // 推算 Pages 子路径前缀
  // Supabase 云函数地址（Edge Function）：部署 zyx-ai-proxy 后即可在线真调大模型
  var zyx_SUPABASE_URL = 'https://xmmmtsegqgviqziagobu.supabase.co';
  var zyx_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtbW10c2VncWd2aXF6aWFnb2J1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2NDg4MTIsImV4cCI6MjExMTIyNDgxMn0.mqbmokiqAUQiuSCtoQpJ3lyPUuzp4bXv4PoOTGDdljM';
  var zyx_EDGE_URL = zyx_SUPABASE_URL + '/functions/v1/zyx-ai-proxy';
  // 是否启用云函数（默认开启；未部署时自动回退演示数据）
  var zyx_useEdge = true;

  // 工具类接口依赖服务端状态、文件处理或特定 JSON 结构；云函数只做通用聊天，
  // 这些接口在线上静态版直接走内置演示，避免返回不符合页面结构的数据。
  var zyx_DEMO_ONLY = /^\/api\/((?:029\/)?detective\/|(?:029\/)?speech_recognize$|(?:029\/)?sentiment$|(?:029\/)?knowledge_upload$|(?:029\/)?knowledge_delete$|video\/(subtitle|auto-subtitle|export-clips|extract|ask-at-point|search|highlights|locate|quiz-at-point)$|mistake(\/video)?$|travel-video\/analyze$|genui\/generate$)/;

  // ===== 侦探社内置案件（仅线上静态演示版使用）=====
  // 完整版中案件真相只存在后端内存；Pages 没有 Node 后端，这里内置一份完整案件。
  // 注意：静态页面的 JS 可被查看，因此线上演示版不保证"真相"对玩家严格保密。
  var zyx_DETECTIVE_CASE = {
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
        zyx_public: '主管古籍采购与借阅，最近在推进古籍数字化项目，是馆里最有实权的人。'
      },
      {
        zyx_id: 's_lin',
        zyx_name: '林秋白',
        zyx_identity: '古籍修复师，周明远的徒弟，27 岁',
        zyx_age: '27',
        zyx_personality: '安静、敏感，说话轻声细语，紧张时会反复搓手指。',
        zyx_alibi: '21:00 后在修复室整理工具，听到过一声闷响，以为是雷。',
        zyx_relation: '周明远最信任的徒弟，也是最后一个见到他活着的人。',
        zyx_public: '最近在准备古籍修复师资格考试，经常一个人在修复室待到很晚。'
      },
      {
        zyx_id: 's_chen',
        zyx_name: '陈默',
        zyx_identity: '图书馆夜班保安，34 岁',
        zyx_age: '34',
        zyx_personality: '急躁、爱抱怨，说话带点江湖气，被追问时会提高音量。',
        zyx_alibi: '21:00—21:30 在一楼巡逻，后门的锁坏了，他去修锁。',
        zyx_relation: '与周明远没有直接矛盾，只是经常被周明远投诉值班玩手机。',
        zyx_public: '最近被债主追债，情绪不稳定，值班时总在看手机。'
      },
      {
        zyx_id: 's_su',
        zyx_name: '苏晚晴',
        zyx_identity: '古典文献学研究生，24 岁',
        zyx_age: '24',
        zyx_personality: '骄傲、直接，不喜欢绕弯子，被质疑时会冷笑。',
        zyx_alibi: '21:00 前已经离开图书馆回宿舍，但借阅卡在 21:12 刷开了四楼门禁。',
        zyx_relation: '周明远的学生，因论文被公开批评而怀恨在心。',
        zyx_public: '成绩拔尖，最近因为论文抄袭的指控和周明远关系紧张。'
      }
    ],
    zyx_clues: [
      { zyx_id: 'c1', zyx_location: 'loc_ancient', zyx_title: '黄铜书立', zyx_detail: '第七排书架旁的地毯上有一枚黄铜书立，底部沾着暗红色血迹；书立背面刻着"馆办 2019"。', zyx_scene: '你掀开警戒线，在第七排书架投下的阴影里看到一枚黄铜书立，血迹已经发暗，背面那行"馆办 2019"却很清楚。', zyx_key: true },
      { zyx_id: 'c2', zyx_location: 'loc_ancient', zyx_title: '半页鉴定报告', zyx_detail: '死者左手压着半页被雨水打湿的纸，上面写着"《山海经》残卷（馆藏编号 029）经鉴定为现代高仿，与三年前入库记录不符"，落款是周明远。', zyx_scene: '你抽出死者手下的半页纸，雨水把墨迹晕开了，但"现代高仿"四个字仍然刺眼。', zyx_key: true },
      { zyx_id: 'c3', zyx_location: 'loc_backdoor', zyx_title: '从里向外撬的门锁', zyx_detail: '后门锁芯有新鲜撬痕，但撬痕是从里面向外撬的；地上有一串湿脚印，从后门走到四楼，尺码 42，鞋底纹路是馆办统一配发的皮鞋。', zyx_scene: '你蹲下看后门的锁，撬痕的方向让你皱起眉——有人想把它伪装成外部入侵，但下手的位置不对。', zyx_key: false },
      { zyx_id: 'c4', zyx_location: 'loc_monitor', zyx_title: '被手动关闭的监控', zyx_detail: '21:10—21:25 四楼走廊监控被手动关闭，操作账号是保安陈默；同一时间，副馆长办公室的视频会议软件显示"麦克风静音、摄像头关闭"。', zyx_scene: '监控屏幕的雪花不是故障。日志里那行"手动关闭"和隔壁办公室的静音记录，在时间轴上严丝合缝。', zyx_key: true },
      { zyx_id: 'c5', zyx_location: 'loc_office', zyx_title: '缺了一件书具', zyx_detail: '办公室书柜上有一套黄铜书具，共四件，现在只剩三件；底座有与古籍室书立相同的"馆办 2019"刻字。', zyx_scene: '副馆长办公室收拾得很整齐，唯独书柜上那套黄铜书具空了一个位置，像被人匆忙抽走。', zyx_key: true },
      { zyx_id: 'c6', zyx_location: 'loc_restore', zyx_title: '临摹到一半的残卷', zyx_detail: '林秋白的工作台上摊着一张临摹到一半的残卷，旁边是她的练习笔记；纸墨都是旧的，但笔迹很新。', zyx_scene: '修复室的台灯还亮着，临摹纸上的墨迹没干透。这个姑娘显然在复制什么，但复制不等于盗窃。', zyx_key: false },
      { zyx_id: 'c7', zyx_location: 'loc_reading', zyx_title: '被撕掉的借阅记录', zyx_detail: '四楼门禁记录显示苏晚晴 21:12 刷卡进入、21:18 离开；但纸质登记本上 21:12 那一行被撕掉了。', zyx_scene: '电子门禁不会说谎：苏晚晴确实回来过。纸质登记本上那个缺口，反而让她的隐瞒显得可疑。', zyx_key: false },
      { zyx_id: 'c8', zyx_location: 'loc_backdoor', zyx_title: '滴水的黑伞', zyx_detail: '后门伞架上有一把黑色长柄伞，伞柄刻着"顾"字；伞面还在滴水，说明主人刚回来不久。', zyx_scene: '后门伞架上那把黑伞还在滴水，伞柄上的"顾"字被雨水泡得发亮。有人从外面回来，而且回来得很急。', zyx_key: true }
    ],
    zyx_solution: {
      zyx_culpritId: 's_gu',
      zyx_motive: '周明远拿到了残卷被掉包的鉴定报告，准备第二天交到校长室；顾言三年前用高仿换走真品，一旦曝光，职位和学术声誉全毁。',
      zyx_method: '21:10 顾言让陈默关闭四楼监控，从后门制造外部入侵假象；21:15 在古籍室与周明远争执，用办公室的黄铜书立击中其后脑，取走真残卷，留下高仿和半页报告，再回办公室保持视频会议在线。',
      zyx_explanation: '黄铜书立与办公室缺失的书具是一套；监控关闭时段与视频会议静音时段重合；后门脚印是馆办皮鞋且从内向外撬；顾言的伞还在滴水；周明远手边的鉴定报告直接指向掉包案。林秋白的临摹和苏晚晴的借阅记录都是烟雾弹。',
      zyx_keyClueIds: ['c1', 'c2', 'c4', 'c5', 'c8']
    }
  };

  /** 提取侦探社公开档案：去掉真相、秘密与线索内容 */
  function zyx_publicDetectiveCase(zyx_case) {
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

  /** 侦探社演示：搜查地点，返回该地点下一条未发现的线索 */
  function zyx_detectiveSearch(zyx_body) {
    var zyx_found = Array.isArray(zyx_body.zyx_foundClueIds) ? zyx_body.zyx_foundClueIds : [];
    var zyx_locationId = String(zyx_body.zyx_locationId || '');
    var zyx_clue = null;
    zyx_DETECTIVE_CASE.zyx_clues.forEach(function zyx_findClue(zyx_item) {
      if (!zyx_clue && zyx_item.zyx_location === zyx_locationId && zyx_found.indexOf(zyx_item.zyx_id) === -1) {
        zyx_clue = zyx_item;
      }
    });
    if (!zyx_clue) {
      return zyx_ok('没有新的线索', {
        zyx_clue: null,
        zyx_narration: '你把这里又仔细看了一遍，没有发现新的东西。'
      });
    }
    return zyx_ok('发现新线索', {
      zyx_clue: {
        zyx_id: zyx_clue.zyx_id,
        zyx_title: zyx_clue.zyx_title,
        zyx_detail: zyx_clue.zyx_detail
      },
      zyx_narration: zyx_clue.zyx_scene
    });
  }

  /** 侦探社演示：审问嫌疑人，返回内置台词；出示关键证据会触发额外反应 */
  function zyx_detectiveInterrogate(zyx_body) {
    var zyx_suspectId = String(zyx_body.zyx_suspectId || '');
    var zyx_evidenceId = String(zyx_body.zyx_evidenceId || '');
    var zyx_replies = {
      s_gu: '顾言推了推眼镜，语气依旧平稳："21:00 到 21:30 我一直在办公室和供应商开视频会，监控可以作证。至于书具……馆里定制的东西长得像，很正常。"',
      s_lin: '林秋白低着头，手指绞在一起："我……我一直在修复室。那声闷响我以为是打雷。临摹纸是我的，我只是想练手，真的。"',
      s_chen: '陈默提高了音量："我在一楼巡逻！后门锁坏了，我去修锁。监控？那破线路三天两头出雪花，我怎么知道！"',
      s_su: '苏晚晴冷笑了一声："我 21:12 回来拿论文修改稿，刷了门禁。古籍室的门虚掩着，我没进去。信不信随你。"'
    };
    var zyx_reply = zyx_replies[zyx_suspectId] || '对方沉默地看着你，似乎在等你拿出更具体的证据。';
    if (zyx_evidenceId === 'c1' && zyx_suspectId === 's_gu') {
      zyx_reply = '顾言的目光在那枚黄铜书立上停了一瞬，随即移开："这种书立馆里多得是，刻字也说明不了什么。"';
    } else if (zyx_evidenceId === 'c5' && zyx_suspectId === 's_gu') {
      zyx_reply = '顾言下意识看向书柜空出的那个位置，很快又恢复镇定："少一件？我怎么会注意这种小事。"';
    } else if (zyx_evidenceId === 'c4' && zyx_suspectId === 's_chen') {
      zyx_reply = '陈默的脸色变了变，声音低了下去："手动关闭……可能是我不小心碰到的。我真的不记得了。"';
    } else if (zyx_evidenceId === 'c7' && zyx_suspectId === 's_su') {
      zyx_reply = '苏晚晴抿了抿嘴："登记本不是我撕的。我回来拿稿子，不想被周老师看见而已。"';
    }
    return zyx_ok('审问完成（演示版）', { zyx_reply: zyx_reply, zyx_model: '内置演示案件' });
  }

  /** 侦探社演示：根据已发现线索给一句不剧透的提示 */
  function zyx_detectiveHint(zyx_body) {
    var zyx_found = Array.isArray(zyx_body.zyx_foundClueIds) ? zyx_body.zyx_foundClueIds : [];
    var zyx_hint;
    if (zyx_found.indexOf('c1') === -1) {
      zyx_hint = '先搜查古籍室，死者身边通常留着最后一刻的线索。';
    } else if (zyx_found.indexOf('c5') === -1) {
      zyx_hint = '带着黄铜书立去副馆长办公室看看，馆办定制的书具也许不止一件。';
    } else if (zyx_found.indexOf('c4') === -1) {
      zyx_hint = '监控雪花出现在 21:10—21:25，去监控室查查那段时间是谁动的手脚。';
    } else {
      zyx_hint = '把所有带"馆办 2019"的东西和监控时间放在一起看，答案已经不远了。';
    }
    return zyx_ok('提示生成成功（演示版）', { zyx_hint: zyx_hint, zyx_model: '内置演示案件' });
  }

  /** 侦探社演示：指认、评分与结案陈词 */
  function zyx_detectiveAccuse(zyx_body) {
    var zyx_case = zyx_DETECTIVE_CASE;
    var zyx_solution = zyx_case.zyx_solution;
    var zyx_accusedId = String(zyx_body.zyx_accusedId || '');
    var zyx_found = Array.isArray(zyx_body.zyx_foundClueIds) ? zyx_body.zyx_foundClueIds : [];
    var zyx_correct = zyx_accusedId === zyx_solution.zyx_culpritId;
    var zyx_culprit = null;
    zyx_case.zyx_suspects.forEach(function zyx_findCulprit(zyx_suspect) {
      if (zyx_suspect.zyx_id === zyx_solution.zyx_culpritId) {
        zyx_culprit = zyx_suspect;
      }
    });
    var zyx_keyClues = zyx_case.zyx_clues.filter(function zyx_isKey(zyx_clue) {
      return zyx_solution.zyx_keyClueIds.indexOf(zyx_clue.zyx_id) !== -1;
    });
    var zyx_foundKey = zyx_keyClues.filter(function zyx_wasFound(zyx_clue) {
      return zyx_found.indexOf(zyx_clue.zyx_id) !== -1;
    }).length;
    var zyx_questionCount = Number(zyx_body.zyx_questionCount || 0);
    var zyx_hintCount = Number(zyx_body.zyx_hintCount || 0);
    var zyx_score = (zyx_correct ? 60 : 20) + zyx_foundKey * 8
      + Math.max(0, 20 - zyx_questionCount) + Math.max(0, 10 - zyx_hintCount * 3);
    if (zyx_score > 100) zyx_score = 100;
    var zyx_rank = zyx_score >= 90 ? 'S' : zyx_score >= 75 ? 'A' : zyx_score >= 60 ? 'B' : zyx_score >= 40 ? 'C' : 'D';
    return zyx_ok('指认完成（演示版）', {
      zyx_correct: zyx_correct,
      zyx_rank: zyx_rank,
      zyx_score: zyx_score,
      zyx_foundKeyCount: zyx_foundKey,
      zyx_totalKeyCount: zyx_keyClues.length,
      zyx_culpritName: zyx_culprit ? zyx_culprit.zyx_name : '',
      zyx_motive: zyx_solution.zyx_motive,
      zyx_method: zyx_solution.zyx_method,
      zyx_explanation: zyx_solution.zyx_explanation,
      zyx_report: zyx_correct
        ? '结案陈词（演示版）：黄铜书立、缺失的书具、被手动关闭的监控与滴水的黑伞，共同指向了那个最不该出现在现场的人。'
        : '结案陈词（演示版）：证据链还没有闭合，真凶仍在雾里。再搜查一次现场，或带着关键线索重新审问。',
      zyx_keyClues: zyx_keyClues.map(function zyx_clueBrief(zyx_clue) {
        return { zyx_title: zyx_clue.zyx_title, zyx_detail: zyx_clue.zyx_detail };
      }),
      zyx_model: '内置演示案件'
    });
  }

  var zyx_base = '';
  var zyx_baseTag = document.querySelector('base');
  if (zyx_baseTag && zyx_baseTag.getAttribute('href')) {
    zyx_base = zyx_baseTag.getAttribute('href');
    if (zyx_base.charAt(zyx_base.length - 1) !== '/') zyx_base += '/';
  } else {
    var zyx_script = document.currentScript;
    if (zyx_script && zyx_script.src) {
      zyx_base = zyx_script.src.replace(/\/js\/zyx_static_api\.js.*$/, '/');
    }
  }

  // 数据库读取类 → 静态 JSON 快照
  var zyx_snapshotMap = {
    '/api/zyx_news_list': 'data/zyx_news_list.json',
    '/api/zyx_image_list': 'data/zyx_image_list.json',
    '/api/zyx_gallery': 'data/zyx_image_list.json',
    '/api/knowledge_list': 'data/knowledge_list.json',
    '/api/zyx_db_defaults': 'data/zyx_db_defaults.json',
    '/api/zyx_db_connect': 'data/zyx_db_connect.json',
    '/api/029/news_list': 'data/zyx_news_list.json',
    '/api/029/gallery': 'data/zyx_image_list.json',
    '/api/029/knowledge_list': 'data/knowledge_list.json'
  };

  function zyx_ok(zyx_msg, zyx_data) {
    return { code: 0, msg: zyx_msg, data: zyx_data || {} };
  }

  /** AI 类接口的内置演示响应（按路径生成） */
  function zyx_demoResponse(zyx_path, zyx_body) {
    zyx_body = zyx_body || {};
    var zyx_model = 'doubao-seed-2-1-turbo-260628（演示版）';

    // 通用聊天：答疑助教 / 客服 / AI 对话 / 美食街
    if (/^\/api\/(chat|ark_chat|catering_chat|ai_chat|service|llm_chat|knowledge_chat)$/.test(zyx_path)) {
      var zyx_q = zyx_body.question || zyx_body.message || zyx_body.input || '你的问题';
      return zyx_ok('演示回答（线上静态版，完整版需本地后端）', {
        zyx_reply: '【在线回答】\n\n关于「' + zyx_q + '」：\n\n这是一条内置演示回答。本站已接入 Supabase Edge Function 云函数，配置好 Secrets 并部署 zyx-ai-proxy 后，这里会由豆包 / 硅基流动大模型在线生成真实回答，无需在本机输入任何命令。',
        zyx_model: zyx_model,
        zyx_sources: []
      });
    }

    // 旅行规划师
    if (/^\/api\/travel$/.test(zyx_path)) {
      return zyx_ok('演示旅行方案（线上静态版）', {
        zyx_reply: '【成都 3 天旅行方案 · 演示】\n\n第 1 天：抵达成都 → 宽窄巷子 → 锦里夜市\n第 2 天：大熊猫基地 → 武侯祠 → 春熙路\n第 3 天：杜甫草堂 → 人民公园喝茶 → 返程\n\n预算参考：约 1500 元/人。完整版会由豆包根据你的目的地、天数、预算实时生成。',
        zyx_model: zyx_model
      });
    }

    // 知识库问答（带来源）
    if (/^\/api\/029\/knowledge_chat$/.test(zyx_path)) {
      return zyx_ok('演示知识库回答（线上静态版）', {
        zyx_reply: '【演示】根据资料，在页面下拉框选择硅基流动或七牛即可切换大模型平台。',
        zyx_sources: [{ zyx_doc_name: 'LLM实践FAQ.pptx', zyx_chunk_index: 1, zyx_content: '如何切换大模型平台？在页面下拉框选择硅基流动或七牛即可。' }],
        zyx_model: zyx_model
      });
    }

    // 图像识别
    if (/^\/api\/image_recognize$/.test(zyx_path)) {
      return zyx_ok('图像识别成功（演示版）', {
        zyx_reply: '【演示识别结果】这是一张课程演示图片，画面清晰、色彩自然。完整版会调用硅基流动 Qwen/Qwen3-VL-32B-Instruct 视觉模型返回真实描述。',
        zyx_model: 'Qwen/Qwen3-VL-32B-Instruct（演示版）'
      });
    }

    // 语音识别
    if (/^\/api\/(?:029\/)?speech_recognize$/.test(zyx_path)) {
      return zyx_ok('语音识别成功（演示版）', { zyx_text: '这是一段语音识别的演示结果。' });
    }

    // 情感分类
    if (/^\/api\/(?:029\/)?sentiment$/.test(zyx_path)) {
      return zyx_ok('情感分析成功（演示版）', {
        zyx_sentiment: 'positive',
        zyx_score: 0.96,
        zyx_keywords: ['服务', '环境', '推荐'],
        zyx_summary: '演示：这条评论整体情感倾向为正面，对服务和环境评价较高。',
        zyx_confidence: 0.96,
        zyx_reply: '演示：这条评论情感倾向为正面。',
        zyx_model: zyx_model
      });
    }

    // 视频助教示例字幕
    if (/^\/api\/video\/demo$/.test(zyx_path)) {
      var zyx_seed = [
        [0, 10, '大家好，这节课我们来讲 TCP 三次握手。'],
        [18, 34, 'TCP 连接建立采用三次握手机制，客户端先发 SYN，服务端回 SYN+ACK。'],
        [48, 70, '为什么不能两次握手？因为两次握手服务器可能建立无效连接，浪费资源。'],
        [88, 110, 'SYN 攻击利用的正是握手过程，攻击者伪造大量 SYN 请求耗尽服务器资源。']
      ];
      var zyx_cues = zyx_seed.map(function zyx_mapOne(item) {
        return {
          start: item[0], end: item[1],
          startText: String(Math.floor(item[0] / 60)).padStart(2, '0') + ':' + String(item[0] % 60).padStart(2, '0'),
          endText: String(Math.floor(item[1] / 60)).padStart(2, '0') + ':' + String(item[1] % 60).padStart(2, '0'),
          text: item[2]
        };
      });
      return zyx_ok('示例字幕加载成功（演示版）', { zyx_cues: zyx_cues, zyx_count: zyx_cues.length, zyx_duration: 120, zyx_title: '计算机网络 · TCP 三次握手（演示）' });
    }

    // 视频字幕上传
    if (/^\/api\/video\/subtitle$/.test(zyx_path)) {
      return zyx_demoResponse('/api/video/demo', zyx_body);
    }

    // 上传视频自动生成字幕（线上演示版返回示例字幕）
    if (/^\/api\/video\/auto-subtitle$/.test(zyx_path)) {
      var zyx_auto = zyx_demoResponse('/api/video/demo', zyx_body);
      zyx_auto.data.zyx_slice = 10;
      zyx_auto.data.zyx_model = 'SenseVoiceSmall（演示版）';
      zyx_auto.data.zyx_title = '自动生成字幕（演示版）';
      return zyx_auto;
    }

    // 视频知识点 / 自测题提取
    if (/^\/api\/video\/extract$/.test(zyx_path)) {
      var zyx_isQuiz = zyx_body.task === 'quiz';
      var zyx_items = zyx_isQuiz
        ? [
            { time: '00:18', seconds: 18, type: 'quiz', content: '', question: 'TCP 建立连接采用几次握手？', options: ['一次', '两次', '三次', '四次'], answer: 'C', explain: '三次握手才能可靠建立连接' },
            { time: '00:48', seconds: 48, type: 'quiz', content: '', question: '为什么不能两次握手？', options: ['更快', '可能建立无效连接', '节省资源', '协议规定'], answer: 'B', explain: '防止服务器建立无效连接浪费资源' }
          ]
        : [
            { time: '00:18', seconds: 18, type: 'concept', content: 'TCP 连接建立采用三次握手（SYN、SYN+ACK、ACK）', question: '', options: [], answer: '', explain: '' },
            { time: '00:48', seconds: 48, type: 'warning', content: '易错点：两次握手会导致服务器建立无效连接', question: '', options: [], answer: '', explain: '' },
            { time: '01:28', seconds: 88, type: 'quiz', content: 'SYN 攻击利用握手过程耗尽服务器资源', question: '', options: [], answer: '', explain: '' }
          ];
      return zyx_ok('AI 提取完成（演示版）', { zyx_items: zyx_items, zyx_count: zyx_items.length, zyx_task: zyx_body.task || 'knowledge', zyx_model: zyx_model });
    }

    // 视频定点提问
    if (/^\/api\/video\/ask-at-point$/.test(zyx_path)) {
      return zyx_ok('定点回答成功（演示版）', {
        zyx_reply: '【演示定点回答】依据当前时间点前后的字幕：不能两次握手，因为两次握手服务器可能建立无效连接，浪费资源。完整版会由豆包依据真实字幕作答。',
        zyx_point: zyx_body.seconds || 0, zyx_pointText: '01:28', zyx_context: '[00:48] 为什么不能两次握手？', zyx_contextCount: 5, zyx_model: zyx_model
      });
    }

    // 视频字幕检索
    if (/^\/api\/video\/search$/.test(zyx_path)) {
      return zyx_ok('找到 2 条匹配字幕（演示版）', {
        zyx_hits: [{ start: 18, startText: '00:18', text: 'TCP 连接建立采用三次握手，客户端先发 SYN。' }, { start: 88, startText: '01:28', text: 'SYN 攻击利用的正是握手过程。' }],
        zyx_count: 2, zyx_keyword: zyx_body.keyword || ''
      });
    }

    // 自动剪辑
    if (/^\/api\/video\/highlights$/.test(zyx_path)) {
      return zyx_ok('AI 已圈出 3 个最佳片段（演示版）', {
        zyx_clips: [
          { title: 'TCP三次握手核心过程', start: '00:18', end: '00:48', seconds: 18, endSeconds: 48, reason: '核心知识点' },
          { title: '为什么不能两次握手', start: '00:48', end: '01:28', seconds: 48, endSeconds: 88, reason: '高频考点' },
          { title: 'SYN攻击陷阱', start: '01:28', end: '02:00', seconds: 88, endSeconds: 120, reason: '易错提醒' }
        ], zyx_count: 3, zyx_model: zyx_model
      });
    }

    // 定位画面
    if (/^\/api\/video\/locate$/.test(zyx_path)) {
      return zyx_ok('定位成功（演示版）', {
        zyx_found: true, zyx_question: zyx_body.question || '', zyx_title: zyx_body.question || '知识点',
        zyx_start: '00:48', zyx_end: '01:28', zyx_seconds: 48, zyx_endSeconds: 88,
        zyx_evidence: '两次握手服务器易建无效连接，浪费资源', zyx_model: zyx_model
      });
    }

    // 边看边考
    if (/^\/api\/video\/quiz-at-point$/.test(zyx_path)) {
      return zyx_ok('出题成功（演示版）', {
        zyx_question: '关于 TCP 三次握手，下列说法错误的是？',
        zyx_options: ['A. 客户端先发 SYN', 'B. 服务端回 SYN+ACK', 'C. 两次握手也能可靠建立连接', 'D. 第三次是 ACK'],
        zyx_answer: 'C', zyx_explain: '两次握手可能导致无效连接',
        zyx_seconds: zyx_body.seconds || 0, zyx_time: '01:35', zyx_contextCount: 5, zyx_model: zyx_model
      });
    }

    // 错题复盘
    if (/^\/api\/mistake$/.test(zyx_path)) {
      return zyx_ok('错题复盘完成（演示版）', {
        zyx_knowledge: '二次函数图像性质与闭区间最值求法',
        zyx_cause: '只代入区间端点，忽略了顶点可能在区间内',
        zyx_solution: '配方 f(x)=(x-1)²-1，对称轴 x=1 在区间内，最小值 f(1)=-1',
        zyx_reminder: '别默认端点是最值点，含参数需分类讨论',
        zyx_reply: '（演示版四块结果）', zyx_model: zyx_model
      });
    }

    // 视频错题分析
    if (/^\/api\/mistake\/video$/.test(zyx_path)) {
      var zyx_vr = zyx_demoResponse('/api/mistake', zyx_body);
      zyx_vr.data.zyx_question = '已知函数 f(x)=x²-2x，求 f(x) 在区间 [0,3] 上的最小值。';
      zyx_vr.data.zyx_time = '00:01';
      zyx_vr.data.zyx_seconds = 1;
      zyx_vr.data.zyx_cueCount = 5;
      return zyx_vr;
    }

    // 旅行视频示例字幕
    if (/^\/api\/travel-video\/demo$/.test(zyx_path)) {
      var zyx_tv = [
        [0, 10, '大家好，今天带大家逛杭州西湖，我们从断桥残雪开始。'],
        [22, 34, '沿着白堤往前走，左边就是西湖，夏天荷花盛开的时候特别漂亮。'],
        [48, 62, '现在我们来到的地方是雷峰塔，白蛇传里白娘子就被压在这座塔下。'],
        [76, 90, '接下来坐船去三潭印月，这是西湖十景之一，一元纸币背面就是这个。']
      ].map(function zyx_mapOne(item) {
        return { start: item[0], end: item[1], startText: String(Math.floor(item[0] / 60)).padStart(2, '0') + ':' + String(item[0] % 60).padStart(2, '0'), endText: String(Math.floor(item[1] / 60)).padStart(2, '0') + ':' + String(item[1] % 60).padStart(2, '0'), text: item[2] };
      });
      return zyx_ok('示例字幕加载成功（演示版）', { zyx_cues: zyx_tv, zyx_count: zyx_tv.length, zyx_duration: 120, zyx_title: '杭州西湖一日游 vlog（演示）' });
    }

    // 旅行视频笔记生成
    if (/^\/api\/travel-video\/analyze$/.test(zyx_path)) {
      return zyx_ok('旅行视频分析完成（演示版）', {
        zyx_items: [
          { time: '00:00', seconds: 0, spot: '西湖断桥残雪', culture: '西湖十景之一，许仙白娘子相遇之地', tips: '雪后晴天来最美', photo: '站白堤拍，带荷叶前景' },
          { time: '00:48', seconds: 48, spot: '雷峰塔', culture: '白蛇传地标', tips: '傍晚登塔看日落', photo: '塔下仰拍' }
        ], zyx_count: 2, zyx_cueCount: 4, zyx_scene: zyx_body.scene || '', zyx_model: zyx_model
      });
    }

    // 侦探社：示例案件与完整演示玩法
    if (/^\/api\/(?:029\/)?detective\/(demo|case)$/.test(zyx_path)) {
      return zyx_ok('内置案件加载成功（演示版）', {
        zyx_caseId: 'demo',
        zyx_case: zyx_publicDetectiveCase(zyx_DETECTIVE_CASE),
        zyx_model: '内置演示案件'
      });
    }
    if (/^\/api\/(?:029\/)?detective\/search$/.test(zyx_path)) {
      return zyx_detectiveSearch(zyx_body);
    }
    if (/^\/api\/(?:029\/)?detective\/interrogate$/.test(zyx_path)) {
      return zyx_detectiveInterrogate(zyx_body);
    }
    if (/^\/api\/(?:029\/)?detective\/hint$/.test(zyx_path)) {
      return zyx_detectiveHint(zyx_body);
    }
    if (/^\/api\/(?:029\/)?detective\/accuse$/.test(zyx_path)) {
      return zyx_detectiveAccuse(zyx_body);
    }

    // 生成式界面（只输出渲染器支持的 8 种区块）
    if (/^\/api\/genui\/generate$/.test(zyx_path)) {
      var zyx_blocks = [
        { zyx_type: 'hero', zyx_badge: '演示生成', zyx_title: '奶茶店在线点单', zyx_desc: '选择饮品、填写取餐信息并提交订单' },
        { zyx_type: 'stats', zyx_title: '今日门店数据', zyx_items: [
          { zyx_label: '订单', zyx_value: '128', zyx_hint: '较昨日 +12%' },
          { zyx_label: '客单价', zyx_value: '¥18', zyx_hint: '人气套餐带动' },
          { zyx_label: '好评率', zyx_value: '98%', zyx_hint: '近 7 天' }
        ] },
        { zyx_type: 'cards', zyx_title: '招牌饮品', zyx_items: [
          { zyx_tag: '热销', zyx_title: '茉莉奶绿', zyx_desc: '茉莉茶底 + 鲜奶', zyx_price: '18 元' },
          { zyx_tag: '新品', zyx_title: '黑糖珍珠奶茶', zyx_desc: '现煮黑糖珍珠', zyx_price: '20 元' }
        ] },
        { zyx_type: 'form', zyx_title: '在线点单', zyx_desc: '填写后提交，数据会输出到页面底部', zyx_submit: '提交订单', zyx_fields: [
          { zyx_label: '顾客姓名', zyx_name: 'customer_name', zyx_input: 'text', zyx_placeholder: '请输入姓名', zyx_options: [], zyx_required: true },
          { zyx_label: '饮品', zyx_name: 'drink', zyx_input: 'select', zyx_placeholder: '', zyx_options: ['茉莉奶绿', '黑糖珍珠奶茶'], zyx_required: true },
          { zyx_label: '甜度', zyx_name: 'sugar', zyx_input: 'radio', zyx_placeholder: '', zyx_options: ['少糖', '半糖', '全糖'], zyx_required: false }
        ] },
        { zyx_type: 'notice', zyx_title: '温馨提示', zyx_desc: '线上演示版使用内置页面协议，完整版会由大模型按你的描述实时生成。' },
        { zyx_type: 'cta', zyx_text: '立即下单', zyx_desc: '提交后 15 分钟内出杯' }
      ];
      return zyx_ok('界面生成成功（演示版）', {
        zyx_page_title: '奶茶店在线点单',
        zyx_page_desc: '这是线上演示版生成的界面',
        zyx_blocks: zyx_blocks,
        zyx_block_count: zyx_blocks.length,
        zyx_model: zyx_model
      });
    }

    // 大模型提供商列表
    if (/^\/api\/(?:029\/)?llm_providers$/.test(zyx_path)) {
      return zyx_ok('模型提供商列表（演示版）', { zyx_list: [
        { zyx_id: 'siliconflow', zyx_name: '硅基流动', zyx_model: 'deepseek-ai/DeepSeek-V4-Flash（演示版）' },
        { zyx_id: 'qiniu', zyx_name: '七牛', zyx_model: 'qwen/qwen3.8-flash-next（演示版）' },
        { zyx_id: 'ark', zyx_name: '火山方舟', zyx_model: 'doubao-seed-2-1-turbo-260628（演示版）' }
      ] });
    }

    // 接口信息
    if (/^\/api\/029\/info$/.test(zyx_path)) {
      var zyx_apiBase = window.location.origin + '/api/029';
      var zyx_interfaces = [
        { zyx_name: '接口信息', zyx_method: 'GET', zyx_path: '/api/029/info', zyx_url: zyx_apiBase + '/info' },
        { zyx_name: '模型提供方', zyx_method: 'GET', zyx_path: '/api/029/llm_providers', zyx_url: zyx_apiBase + '/llm_providers' },
        { zyx_name: 'AI 聊天', zyx_method: 'POST', zyx_path: '/api/029/chat', zyx_url: zyx_apiBase + '/chat' },
        { zyx_name: '科技新闻', zyx_method: 'GET', zyx_path: '/api/029/news_list', zyx_url: zyx_apiBase + '/news_list' },
        { zyx_name: '图文列表', zyx_method: 'GET', zyx_path: '/api/029/gallery', zyx_url: zyx_apiBase + '/gallery' },
        { zyx_name: '知识库文档', zyx_method: 'GET', zyx_path: '/api/029/knowledge_list', zyx_url: zyx_apiBase + '/knowledge_list' },
        { zyx_name: '知识库上传', zyx_method: 'POST', zyx_path: '/api/029/knowledge_upload', zyx_url: zyx_apiBase + '/knowledge_upload' },
        { zyx_name: '知识库问答', zyx_method: 'POST', zyx_path: '/api/029/knowledge_chat', zyx_url: zyx_apiBase + '/knowledge_chat' },
        { zyx_name: '知识库删除', zyx_method: 'POST', zyx_path: '/api/029/knowledge_delete', zyx_url: zyx_apiBase + '/knowledge_delete' },
        { zyx_name: 'AI 流式输出', zyx_method: 'POST', zyx_path: '/api/029/llm_stream', zyx_url: zyx_apiBase + '/llm_stream' },
        { zyx_name: '评论情感分类', zyx_method: 'POST', zyx_path: '/api/029/sentiment', zyx_url: zyx_apiBase + '/sentiment' },
        { zyx_name: '课程答疑助教', zyx_method: 'POST', zyx_path: '/api/029/ark_chat', zyx_url: zyx_apiBase + '/ark_chat' },
        { zyx_name: 'AI 侦探社·示例案件', zyx_method: 'GET', zyx_path: '/api/029/detective/demo', zyx_url: zyx_apiBase + '/detective/demo' }
      ];
      return zyx_ok('接口信息（演示版）', {
        zyx_student_tail: '029',
        zyx_student_id: '24001011029',
        zyx_name: '赵雨欣',
        zyx_api_base: zyx_apiBase,
        zyx_interfaces: zyx_interfaces
      });
    }

    // 知识库上传 / 删除（线上静态版不真正写库，只返回演示结果）
    if (/^\/api\/(?:029\/)?knowledge_upload$/.test(zyx_path)) {
      return zyx_ok('演示版已接收文档（线上不会真正写入数据库）', {
        zyx_doc_name: '演示文档.pdf',
        zyx_chunk_count: 3
      });
    }
    if (/^\/api\/(?:029\/)?knowledge_delete$/.test(zyx_path)) {
      return zyx_ok('演示版已模拟删除（线上不会真正修改数据库）', {
        zyx_doc_name: zyx_body.zyx_doc_name || ''
      });
    }

    // 兜底：其他 AI 接口返回通用演示响应
    return zyx_ok('演示响应（线上静态版，完整功能需本地后端）', {
      zyx_reply: '【在线演示】本站已接入 Supabase 云函数，无需本机命令即可在线调用真实大模型。',
      zyx_model: zyx_model
    });
  }

  /** 从请求里解析 body（用于演示响应生成） */
  function zyx_readBody(zyx_init) {
    if (!zyx_init || !zyx_init.body || typeof zyx_init.body !== 'string') return {};
    try { return JSON.parse(zyx_init.body); } catch (zyx_error) { return {}; }
  }

  /** 构造一个 Response 对象 */
  function zyx_jsonResponse(zyx_data) {
    return new Response(JSON.stringify(zyx_data), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  /** 构造一个错误 Response（用于线上静态版不支持的能力） */
  function zyx_errorResponse(zyx_msg, zyx_status) {
    return new Response(JSON.stringify({ code: 1, msg: zyx_msg, data: {} }), {
      status: zyx_status || 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  /** 构造内置 SSE 演示流，供聊天页的流式模式使用 */
  function zyx_demoStream(zyx_body) {
    var zyx_messages = zyx_body && Array.isArray(zyx_body.messages) ? zyx_body.messages : [];
    var zyx_lastText = '';
    for (var zyx_i = zyx_messages.length - 1; zyx_i >= 0; zyx_i -= 1) {
      if (zyx_messages[zyx_i] && zyx_messages[zyx_i].role === 'user') {
        zyx_lastText = String(zyx_messages[zyx_i].content || '');
        break;
      }
    }
    var zyx_text = '【在线演示】关于「' + (zyx_lastText || '你的问题')
      + '」，这是流式输出的演示回答。普通对话会通过 Supabase 云函数调用真实大模型；流式模式目前使用内置演示。';
    var zyx_lines = [];
    for (var zyx_pos = 0; zyx_pos < zyx_text.length; zyx_pos += 6) {
      zyx_lines.push('data: ' + JSON.stringify({ zyx_content: zyx_text.slice(zyx_pos, zyx_pos + 6) }) + '\n\n');
    }
    zyx_lines.push('data: [DONE]\n\n');
    return new Response(zyx_lines.join(''), {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' }
    });
  }

  /** 把 /api/xxx 路径与 body 映射成云函数 action / provider / messages */
  function zyx_buildEdgePayload(zyx_path, zyx_body) {
    zyx_body = zyx_body || {};
    var zyx_action = 'chat';
    var zyx_provider = 'ark';
    var zyx_messages = zyx_body.messages;
    var zyx_jsonMode = false;

    if (/catering_chat$/.test(zyx_path)) {
      zyx_action = 'catering'; zyx_provider = 'siliconflow';
    } else if (/service$/.test(zyx_path)) {
      zyx_action = 'service'; zyx_provider = 'qiniu';
    } else if (/^\/api\/(?:029\/)?(chat|ark_chat)$/.test(zyx_path)) {
      zyx_action = 'tutor'; zyx_provider = 'ark';
    } else if (/image_recognize$/.test(zyx_path)) {
      zyx_action = 'vision'; zyx_provider = 'siliconflow';
    } else if (/sentiment$/.test(zyx_path)) {
      zyx_action = 'sentiment'; zyx_provider = 'siliconflow';
    } else if (/travel$/.test(zyx_path)) {
      zyx_action = 'travel'; zyx_provider = 'ark';
    } else if (/llm_chat|ai_chat$/.test(zyx_path)) {
      zyx_provider = 'siliconflow';
    } else if (/knowledge_chat$/.test(zyx_path)) {
      zyx_action = 'chat'; zyx_provider = 'siliconflow';
    } else if (/video\/(extract|ask-at-point|highlights|locate|quiz-at-point|search)$/.test(zyx_path)) {
      zyx_provider = 'ark'; zyx_jsonMode = true;
    } else if (/mistake/.test(zyx_path)) {
      zyx_provider = 'ark'; zyx_jsonMode = true;
    } else if (/genui/.test(zyx_path)) {
      zyx_provider = 'qiniu'; zyx_jsonMode = true;
    }

    // 前端没传 messages 时，用问题文本拼一条 user 消息
    if (!Array.isArray(zyx_messages) || zyx_messages.length === 0) {
      var zyx_q = zyx_body.question || zyx_body.message || zyx_body.input || zyx_body.text || '';
      var zyx_prompt = zyx_body.prompt ? (zyx_body.prompt + '\n\n' + zyx_q) : zyx_q;
      // 图片识别：把 base64 拼进多模态 content
      if (zyx_action === 'vision' && (zyx_body.image_base64 || zyx_body.image)) {
        var zyx_img = zyx_body.image_base64 || zyx_body.image;
        zyx_messages = [{ role: 'user', content: [
          { type: 'text', text: zyx_prompt || '请描述这张图片' },
          { type: 'image_url', image_url: { url: zyx_img } }
        ] }];
      } else {
        zyx_messages = [{ role: 'user', content: zyx_prompt || '你好' }];
      }
    }
    return {
      action: zyx_action,
      provider: zyx_provider,
      messages: zyx_messages,
      jsonMode: zyx_jsonMode
    };
  }

  /** 调用 Supabase 云函数（真 AI），失败返回 null 以便回退演示数据 */
  function zyx_callEdge(zyx_path, zyx_body) {
    if (!zyx_useEdge) return Promise.resolve(null);
    var zyx_payload = zyx_buildEdgePayload(zyx_path, zyx_body);
    var zyx_controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var zyx_timer = null;
    if (zyx_controller) {
      zyx_timer = setTimeout(function () { zyx_controller.abort(); }, 30000);
    }
    var zyx_options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + zyx_SUPABASE_ANON_KEY,
        'apikey': zyx_SUPABASE_ANON_KEY
      },
      body: JSON.stringify(zyx_payload)
    };
    if (zyx_controller) zyx_options.signal = zyx_controller.signal;

    return zyx_originalFetch(zyx_EDGE_URL, zyx_options)
      .then(function zyx_check(zyx_resp) {
        if (zyx_timer) clearTimeout(zyx_timer);
        if (!zyx_resp.ok) throw new Error('云函数 HTTP ' + zyx_resp.status);
        return zyx_resp.json();
      })
      .then(function zyx_result(zyx_data) {
        console.log('[zyx][edge] 云函数响应：', zyx_data);
        if (zyx_data && zyx_data.code === 0) {
          // 云函数返回 { code, msg, data:{ zyx_reply, zyx_model, ... } }
          // 各页面直接消费统一格式，这里原样返回
          return zyx_jsonResponse(zyx_data);
        }
        return null;
      })
      .catch(function zyx_err(zyx_error) {
        if (zyx_timer) clearTimeout(zyx_timer);
        console.warn('[zyx][edge] 云函数不可用，回退演示数据：', zyx_error.message);
        return null;
      });
  }

  var zyx_originalFetch = window.fetch;
  window.fetch = function zyx_staticFetch(zyx_input, zyx_init) {
    var zyx_url = typeof zyx_input === 'string' ? zyx_input : (zyx_input && zyx_input.url) || '';
    var zyx_clean = zyx_url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var zyx_apiPath = zyx_clean.indexOf('/api/') === 0 ? zyx_clean : null;
    if (!zyx_apiPath) {
      return zyx_originalFetch.apply(window, arguments);
    }

    // 数据库读取类：读静态快照
    var zyx_file = zyx_snapshotMap[zyx_apiPath];
    if (zyx_file) {
      console.log('[zyx][static-api] 静态快照：' + zyx_apiPath + ' → ' + zyx_file);
      return zyx_originalFetch(zyx_base + zyx_file, zyx_init).then(function zyx_check(zyx_response) {
        if (!zyx_response.ok) throw new Error('静态数据快照加载失败：' + zyx_file);
        return zyx_response;
      });
    }

    // GET 类接口（如 /video/demo、/detective/demo、/llm_providers）无 body，直接返回内置演示数据
    var zyx_method = (zyx_init && zyx_init.method) || 'GET';
    if (zyx_method === 'GET') {
      console.log('[zyx][static-api] 内置数据：' + zyx_apiPath);
      return Promise.resolve(zyx_jsonResponse(zyx_demoResponse(zyx_apiPath, {})));
    }

    // POST AI 类接口：先判断是否需要走内置演示，其余再走 Supabase 云函数
    var zyx_body = zyx_readBody(zyx_init);

    // 流式聊天：返回内置 SSE 演示流（云函数当前是非流式 JSON）
    if (/^\/api\/(?:029\/)?llm_stream$/.test(zyx_apiPath)) {
      console.log('[zyx][static-api] 流式演示：' + zyx_apiPath);
      return Promise.resolve(zyx_demoStream(zyx_body));
    }

    // 视频剪辑导出依赖 ffmpeg，线上静态版明确提示
    if (zyx_apiPath === '/api/video/export-clips') {
      return Promise.resolve(zyx_errorResponse('线上演示版不支持真实视频导出，请在本地 8029 后端使用该功能', 400));
    }

    // 工具类接口依赖服务端状态/文件处理/特定 JSON 结构，直接走内置演示
    if (zyx_DEMO_ONLY.test(zyx_apiPath)) {
      console.log('[zyx][static-api] 内置演示：' + zyx_apiPath);
      return Promise.resolve(zyx_jsonResponse(zyx_demoResponse(zyx_apiPath, zyx_body)));
    }

    console.log('[zyx][static-api] AI 请求尝试云函数：' + zyx_apiPath);
    return zyx_callEdge(zyx_apiPath, zyx_body).then(function zyx_edgeResult(zyx_edgeResp) {
      if (zyx_edgeResp) {
        return zyx_edgeResp;
      }
      // 云函数未部署或调用失败 → 内置演示数据，保证页面永远有结果
      console.log('[zyx][static-api] 回退演示数据：' + zyx_apiPath);
      return zyx_jsonResponse(zyx_demoResponse(zyx_apiPath, zyx_body));
    });
  };

  // 页面上的接口链接文本在 Pages 下指向静态快照，方便查看
  document.addEventListener('DOMContentLoaded', function zyx_relabel() {
    document.querySelectorAll('a[href="/api/zyx_news_list"], a[href="/api/zyx_image_list"]').forEach(function zyx_fixOne(zyx_link) {
      var zyx_path = zyx_link.getAttribute('href');
      if (zyx_snapshotMap[zyx_path]) {
        zyx_link.href = zyx_base + zyx_snapshotMap[zyx_path];
        zyx_link.textContent = zyx_link.textContent.replace('/api/', '静态数据 ');
      }
    });
  });
})();
