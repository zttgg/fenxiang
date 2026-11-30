/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  「AI 旅行视频分析师」后端控制器，对应路由 POST /api/travel-video/analyze。
  输入：带时间戳的旅游视频字幕 + 从视频画面识别出的景象描述；
  输出：结构化旅行笔记（景点 / 文化背景 / 游览建议 / 打卡机位），每条绑定视频时间点。

【为什么这样做】
  - 景象识别走已有的 /api/image_recognize（前端 canvas 抽帧 → 视觉模型），
    本接口不直接读视频流，而是消费"字幕文本 + 景象文字"，与视频助教同一思路；
  - 这样本机不需要 ffmpeg 也能演示"视频识别 + 字幕 + 景象"的完整链路；
  - 输出强制 JSON 数组，每条带 time/seconds，前端点击即可跳回视频对应画面。

【答辩要点】
  - 两条 AI 能力串联：视觉模型看画面（识别景象）→ 语言模型读字幕（生成笔记）；
  - 时间戳从字幕继承，保证"笔记跟着视频走"；
  - Key 只在后端，人设写在 system，统一响应格式。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');
const zyx_videoController = require('./zyx_video_controller');

/**
 * 把 MM:SS 或 HH:MM:SS 转成秒数
 */
function zyx_timeToSeconds(zyx_time) {
  const zyx_parts = String(zyx_time || '00:00').split(':').map(Number);
  if (zyx_parts.length === 3) {
    return zyx_parts[0] * 3600 + zyx_parts[1] * 60 + zyx_parts[2];
  }
  if (zyx_parts.length === 2) {
    return zyx_parts[0] * 60 + zyx_parts[1];
  }
  return Number.isFinite(zyx_parts[0]) ? zyx_parts[0] : 0;
}

/**
 * 【旅行视频分析师人设】
 * 输入是旅游视频字幕 + 画面识别出的景象，输出五字段 JSON 数组。
 * system 中出现 json 字样，满足方舟 json_object 模式要求。
 */
const zyx_systemPrompt = '你是一名 AI 旅行视频分析师。用户会给你一段旅游视频的字幕（每行带 [MM:SS] 时间戳），' +
  '以及从视频画面中识别出的景象描述。请结合字幕和景象，生成一份旅行笔记，输出严格的 JSON 对象：' +
  '{"items":[{"time":"MM:SS","seconds":0,"spot":"景点或景象名称","culture":"文化背景小知识，20-60字","tips":"游览建议，实用具体","photo":"打卡机位或拍摄建议"}]}。' +
  '要求：1）每条笔记的 time 和 seconds 必须来自字幕中出现过的时间点，不要编造时间；' +
  '2）只依据字幕和景象描述，不要编造视频里没出现的信息；' +
  '3）每条不超过 80 字，中文回答，语气像给朋友做旅行攻略；' +
  '4）最多 8 条；5）不要输出 JSON 之外的任何文字。';

/**
 * 解析模型返回的 JSON 数组，做字段兜底
 */
function zyx_parseItems(zyx_reply, zyx_cues) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\{[\s\S]*\})/);
  let zyx_parsed = null;
  try {
    zyx_parsed = JSON.parse(zyx_match ? zyx_match[1] : zyx_text);
  } catch (zyx_error) {
    return null;
  }
  let zyx_items = zyx_parsed && (zyx_parsed.items || zyx_parsed.data || zyx_parsed.notes);
  if (!Array.isArray(zyx_items)) {
    return null;
  }
  return zyx_items.slice(0, 8).map(function zyx_mapOne(zyx_item) {
    const zyx_seconds = Number.isFinite(Number(zyx_item.seconds))
      ? Number(zyx_item.seconds)
      : zyx_timeToSeconds(zyx_item.time);
    return {
      time: zyx_item.time || '00:00',
      seconds: zyx_seconds,
      spot: zyx_item.spot || zyx_item.title || '景点',
      culture: zyx_item.culture || '',
      tips: zyx_item.tips || '',
      photo: zyx_item.photo || ''
    };
  });
}

/**
 * 兜底：模型没给 JSON 时，用字幕条目造基础笔记，保证前端不白屏
 */
function zyx_fallbackItems(zyx_cues) {
  return zyx_cues.slice(0, 5).map(function zyx_mapOne(zyx_cue) {
    return {
      time: zyx_cue.startText,
      seconds: zyx_cue.start,
      spot: '精彩片段',
      culture: '结合画面与字幕，这里记录了一段旅行见闻。',
      tips: '回放视频查看当时的画面细节。',
      photo: '可在视频时间点暂停截图留念。'
    };
  });
}

/**
 * 核心处理：字幕 + 景象 → 结构化旅行笔记
 * POST /api/travel-video/analyze
 */
async function zyx_analyze(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_raw = typeof zyx_body.subtitle === 'string' ? zyx_body.subtitle.trim() : '';
  // 景象描述：来自 /api/image_recognize 的识别结果，或用户手动填写
  const zyx_scene = String(zyx_body.scene || '').trim();

  if (!zyx_raw) {
    zyx_response.zyx_fail(zyx_res, '请先上传字幕（SRT / VTT）或粘贴字幕文本', 400);
    return;
  }

  // 复用视频助教的字幕解析能力
  const zyx_cues = zyx_videoController.zyx_parseSubtitle(zyx_raw);
  if (zyx_cues.length === 0) {
    zyx_response.zyx_fail(zyx_res, '没有解析到有效字幕，请检查格式', 400);
    return;
  }
  const zyx_subtitleText = zyx_videoController.zyx_cuesToText(zyx_cues);

  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) {
    zyx_response.zyx_fail(zyx_res, '服务端未配置方舟密钥，请联系管理员', 500);
    return;
  }
  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';

  console.log(`[zyx][travel-video] 字幕条数=${zyx_cues.length}，景象描述长度=${zyx_scene.length}`);
  try {
    const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${zyx_apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: zyx_model,
        messages: [
          { role: 'system', content: zyx_systemPrompt },
          {
            role: 'user',
            content: `【视频字幕（带时间戳）】\n${zyx_subtitleText}\n\n【画面识别出的景象】\n${zyx_scene || '（未提供画面识别结果，请主要依据字幕）'}\n\n请按 JSON 结构生成旅行笔记。`
          }
        ],
        thinking: { type: 'disabled' },
        response_format: { type: 'json_object' },
        temperature: 0.3,
        stream: false
      })
    });
    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][travel-video] 方舟接口错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, `AI 分析失败：${zyx_errorMsg}`, 1);
      return;
    }
    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '';

    const zyx_items = zyx_parseItems(zyx_reply, zyx_cues) || zyx_fallbackItems(zyx_cues);
    zyx_response.zyx_success(zyx_res, {
      zyx_items: zyx_items,
      zyx_count: zyx_items.length,
      zyx_cueCount: zyx_cues.length,
      zyx_scene: zyx_scene,
      zyx_reply: zyx_reply,
      zyx_model: zyx_data.model || zyx_model,
      zyx_usage: zyx_data.usage || {}
    }, '旅行视频分析完成');
  } catch (zyx_error) {
    console.error('[zyx][travel-video] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `分析异常：${zyx_error.message}`, 1);
  }
}

/**
 * 内置旅游示例字幕（杭州西湖 vlog），开箱即可演示
 */
function zyx_demoSubtitles(zyx_req, zyx_res) {
  const zyx_seed = [
    [0, 10, '大家好，今天带大家逛杭州西湖，我们从断桥残雪开始。'],
    [10, 22, '断桥是白堤的起点，也是许仙和白娘子相传相遇的地方，冬天雪后最美。'],
    [22, 34, '沿着白堤往前走，左边就是西湖，夏天荷花盛开的时候特别漂亮。'],
    [34, 48, '前面是平湖秋月，是观赏西湖秋夜月色的最佳地点之一。'],
    [48, 62, '现在我们来到的地方是雷峰塔，白蛇传里白娘子就被压在这座塔下。'],
    [62, 76, '雷峰塔可以登塔远眺整个西湖，建议傍晚来，能看到很美的日落。'],
    [76, 90, '接下来坐船去三潭印月，这是西湖十景之一，一元纸币背面就是这个。'],
    [90, 105, '三潭印月的最佳打卡时间是傍晚，三个石塔在湖里，月亮映在水面上。'],
    [105, 120, '今天的西湖就逛到这里，希望大家喜欢这份攻略，我们下期再见。']
  ];
  const zyx_cues = zyx_seed.map(function zyx_mapOne(zyx_item) {
    return {
      start: zyx_item[0],
      end: zyx_item[1],
      startText: String(Math.floor(zyx_item[0] / 60)).padStart(2, '0') + ':' + String(zyx_item[0] % 60).padStart(2, '0'),
      endText: String(Math.floor(zyx_item[1] / 60)).padStart(2, '0') + ':' + String(zyx_item[1] % 60).padStart(2, '0'),
      text: zyx_item[2]
    };
  });
  zyx_response.zyx_success(zyx_res, {
    zyx_cues: zyx_cues,
    zyx_count: zyx_cues.length,
    zyx_duration: 120,
    zyx_title: '杭州西湖一日游 vlog（示例）'
  }, '示例字幕加载成功');
}

module.exports = { zyx_analyze, zyx_demoSubtitles };
