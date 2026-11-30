/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  「AI 错题整理复盘助手」后端控制器，对应路由 POST /api/mistake。
  学生粘贴一道错题的「题干 + 自己的错解」，AI 输出四块固定结构：
  对应知识点 / 错因分析 / 正确解题思路 / 同类考点提醒。

【为什么用 JSON 结构化输出】
  普通对话返回一大段文字，学生还要自己找重点；这里强制模型返回 JSON 对象，
  后端解析成四个字段，前端按字段渲染成四张卡片——一眼就能看出结构化产出，
  这正是本项目"学生场景强、结果分块清晰"的亮点。

【答辩要点】
  - 复用同一套"Key 只在后端 + system 人设 + messages 多轮"架构；
  - 用 response_format=json_object 约束输出（注意 messages 中必须出现 json 字样）；
  - 后端做 JSON 解析与字段兜底，模型跑偏时前端也不会白屏。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');
// 复用视频助教的字幕解析能力：视频错题分析走"字幕文本"路线，不重复造轮子
const zyx_videoController = require('./zyx_video_controller');

/**
 * 【错题复盘助手人设】
 * 四块结构固定，字段名与前端卡片一一对应。
 * system 中写明 JSON（方舟要求 messages 出现 json 才能用 json_object 模式）。
 */
const zyx_systemPrompt = '你是一名耐心的 AI 错题整理复盘助手，面向初高中和大学学生。' +
  '用户会给你一道错题的题干和自己的错误解答。请只基于这道题分析，不要编造题目中没有的信息。' +
  '回答一律用中文，并且必须输出严格的 JSON 对象，只包含下面四个字段，不要有任何额外文字：' +
  '{"knowledge":"对应知识点：这道题考查的核心概念、公式或方法，简明列出",' +
  '"cause":"错因分析：指出学生错解中具体错在哪一步、为什么错，是概念不清、审题失误还是计算错误，语气鼓励不要指责",' +
  '"solution":"正确解题思路：给出完整的正确解法步骤，分步说明，让学生能照着重做一遍",' +
  '"reminder":"同类考点提醒：总结这类题的常见陷阱、易混点和举一反三的提示"}。' +
  '每个字段值不超过 300 字，可分点但不要用 Markdown 标题。' +
  '如果用户没有给出题目内容，字段值统一填"请补充题目内容"。';

/**
 * 把首轮表单参数拼成一条结构化 user 消息；已有 messages 时不重复拼接。
 */
function zyx_buildFirstMessage(zyx_body) {
  const zyx_subject = String(zyx_body.subject || '').trim();
  const zyx_question = String(zyx_body.question || zyx_body.stem || '').trim();
  const zyx_wrong = String(zyx_body.wrongAnswer || zyx_body.wrong || '').trim();

  let zyx_text = zyx_subject ? `【科目】${zyx_subject}\n` : '';
  zyx_text += `【题目题干】\n${zyx_question || '（未填写）'}\n\n`;
  zyx_text += `【我的错误解答】\n${zyx_wrong || '（未填写）'}\n\n`;
  zyx_text += '请按 JSON 四块结构帮我复盘这道题。';
  return zyx_text;
}

/**
 * 上游错误翻译成中文友好提示
 */
function zyx_formatAiError(zyx_message) {
  const zyx_text = String(zyx_message || '');
  if (/invalid|unauthor|token|key|401|403/i.test(zyx_text)) {
    return 'Key 无效，请检查 backend/.env 中的 ARK_API_KEY';
  }
  return `AI 服务请求失败：${zyx_text}`;
}

/**
 * 从模型回复里解析 JSON 对象；失败时返回兜底四块，保证前端不白屏。
 */
function zyx_parseResult(zyx_reply, zyx_question) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\{[\s\S]*\})/);
  try {
    const zyx_parsed = JSON.parse(zyx_match ? zyx_match[1] : zyx_text);
    if (zyx_parsed && typeof zyx_parsed === 'object') {
      return {
        zyx_knowledge: String(zyx_parsed.knowledge || '暂无'),
        zyx_cause: String(zyx_parsed.cause || '暂无'),
        zyx_solution: String(zyx_parsed.solution || '暂无'),
        zyx_reminder: String(zyx_parsed.reminder || '暂无')
      };
    }
  } catch (zyx_error) {
    // 落到下面的兜底
  }
  return {
    zyx_knowledge: 'AI 未能按结构返回，请查看下方原文',
    zyx_cause: zyx_question ? '请确认题目是否完整' : '请补充题目内容',
    zyx_solution: zyx_text.slice(0, 500) || '暂无',
    zyx_reminder: '可尝试重新提交'
  };
}

/**
 * 核心处理函数
 */
async function zyx_review(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  let zyx_messages = Array.isArray(zyx_body.messages) ? zyx_body.messages.slice() : [];

  // 首轮：带题目参数且无历史 → 后端拼一条结构化 user 消息
  if (zyx_messages.length === 0 && (zyx_body.question || zyx_body.stem || zyx_body.wrongAnswer || zyx_body.wrong)) {
    zyx_messages.push({ role: 'user', content: zyx_buildFirstMessage(zyx_body) });
  }

  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '请粘贴题干和错误解答，或输入追问内容', 400);
    return;
  }

  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) {
    zyx_response.zyx_fail(zyx_res, '服务端未配置方舟密钥，请联系管理员', 500);
    return;
  }

  // 清洗 + 限长：只保留合法 role，最多 20 条，防止 token 爆炸
  zyx_messages = zyx_messages
    .filter(function zyx_filterOne(zyx_message) {
      return zyx_message
        && ['system', 'user', 'assistant'].includes(zyx_message.role)
        && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapOne(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  // 人设由后端注入，前端改不了
  if (!zyx_messages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_messages.unshift({ role: 'system', content: zyx_systemPrompt });
  }

  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';

  console.log('[zyx][mistake] ===== 发送给方舟的数据 START =====');
  console.log(JSON.stringify({ zyx_model: zyx_model, zyx_messages: zyx_messages }, null, 2));
  console.log('[zyx][mistake] ===== 发送给方舟的数据 END =====');

  try {
    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: zyx_model,
        messages: zyx_messages,
        thinking: { type: 'disabled' },
        response_format: { type: 'json_object' },
        temperature: 0.2,
        stream: false
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message
        ? zyx_data.error.message
        : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][mistake] 方舟接口错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_errorMsg), 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '';

    console.log('[zyx][mistake] ===== 接收自方舟的数据 START =====');
    console.log(JSON.stringify({ zyx_reply: zyx_reply, zyx_raw: zyx_data }, null, 2));
    console.log('[zyx][mistake] ===== 接收自方舟的数据 END =====');

    const zyx_parsed = zyx_parseResult(zyx_reply, zyx_body.question || zyx_body.stem);
    zyx_response.zyx_success(zyx_res, {
      zyx_knowledge: zyx_parsed.zyx_knowledge,
      zyx_cause: zyx_parsed.zyx_cause,
      zyx_solution: zyx_parsed.zyx_solution,
      zyx_reminder: zyx_parsed.zyx_reminder,
      zyx_reply: zyx_reply,
      zyx_model: zyx_data.model || zyx_model,
      zyx_usage: zyx_data.usage || {}
    }, '错题复盘完成');
  } catch (zyx_error) {
    console.error('[zyx][mistake] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

/**
 * 【视频错题分析人设】
 * 输入是一段错题讲解视频的字幕（每行带时间戳）。AI 要从字幕里识别出
 * "这道题考什么、学生哪里错、正确做法、同类提醒"，并给出题目出现的时间点，
 * 前端点击时间点即可跳回视频对应画面——这就是"视频分析 + 错题复盘"的结合点。
 */
const zyx_videoSystemPrompt = '你是一名 AI 错题视频分析助手。用户会给你一段错题讲解视频的字幕，每行带 [MM:SS] 时间戳。' +
  '请从字幕中还原出这道题，并输出严格的 JSON 对象，只包含下面五个字段，不要任何额外文字：' +
  '{"question":"还原出的题目题干，简洁完整",' +
  '"knowledge":"对应知识点：这道题考查的核心概念或方法",' +
  '"cause":"错因分析： students 常错在哪里、为什么错，语气鼓励",' +
  '"solution":"正确解题思路：分步给出正确做法",' +
  '"reminder":"同类考点提醒：易混点与举一反三提示",' +
  '"time":"这道题在视频中出现的时间点，必须从字幕时间戳中选，格式 MM:SS"}。' +
  '每个字段不超过 250 字。只依据字幕内容，不要编造字幕里没有的信息。';

/**
 * 解析视频分析返回（比普通复盘多 question 和 time 两个字段）
 */
function zyx_parseVideoResult(zyx_reply) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\{[\s\S]*\})/);
  try {
    const zyx_parsed = JSON.parse(zyx_match ? zyx_match[1] : zyx_text);
    if (zyx_parsed && typeof zyx_parsed === 'object') {
      return {
        zyx_question: String(zyx_parsed.question || '（字幕中未明确题目）'),
        zyx_knowledge: String(zyx_parsed.knowledge || '暂无'),
        zyx_cause: String(zyx_parsed.cause || '暂无'),
        zyx_solution: String(zyx_parsed.solution || '暂无'),
        zyx_reminder: String(zyx_parsed.reminder || '暂无'),
        zyx_time: String(zyx_parsed.time || '00:00')
      };
    }
  } catch (zyx_error) {
    // 落到兜底
  }
  return {
    zyx_question: '（解析失败）',
    zyx_knowledge: 'AI 未能按结构返回，请查看下方原文',
    zyx_cause: '请确认字幕内容是否清晰',
    zyx_solution: zyx_text.slice(0, 500) || '暂无',
    zyx_reminder: '可尝试重新提交',
    zyx_time: '00:00'
  };
}

/**
 * 视频错题分析：字幕原文 → 解析成带时间戳数组 → AI 还原错题并四块复盘
 * 对应路由 POST /api/mistake/video
 */
async function zyx_reviewVideo(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_raw = typeof zyx_body.subtitle === 'string' ? zyx_body.subtitle.trim() : '';
  if (!zyx_raw) {
    zyx_response.zyx_fail(zyx_res, '请先上传字幕（SRT / VTT）或粘贴字幕文本', 400);
    return;
  }

  // 复用视频助教的字幕解析函数（同一套解析逻辑）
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

  console.log(`[zyx][mistake-video] 字幕条数=${zyx_cues.length}，开始视频错题分析`);
  try {
    const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${zyx_apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: zyx_model,
        messages: [
          { role: 'system', content: zyx_videoSystemPrompt },
          { role: 'user', content: `【错题讲解视频字幕】\n${zyx_subtitleText}\n\n请按 JSON 五块结构还原并复盘这道题。` }
        ],
        thinking: { type: 'disabled' },
        response_format: { type: 'json_object' },
        temperature: 0.2,
        stream: false
      })
    });
    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][mistake-video] 方舟接口错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_errorMsg), 1);
      return;
    }
    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '';
    const zyx_parsed = zyx_parseVideoResult(zyx_reply);

    // 把 AI 给出的 MM:SS 时间点换算成秒，供前端跳转变频
    const zyx_timeParts = zyx_parsed.zyx_time.split(':').map(Number);
    const zyx_seconds = zyx_timeParts.length === 3
      ? zyx_timeParts[0] * 3600 + zyx_timeParts[1] * 60 + zyx_timeParts[2]
      : zyx_timeParts.length === 2 ? zyx_timeParts[0] * 60 + zyx_timeParts[1] : 0;

    zyx_response.zyx_success(zyx_res, {
      zyx_question: zyx_parsed.zyx_question,
      zyx_knowledge: zyx_parsed.zyx_knowledge,
      zyx_cause: zyx_parsed.zyx_cause,
      zyx_solution: zyx_parsed.zyx_solution,
      zyx_reminder: zyx_parsed.zyx_reminder,
      zyx_time: zyx_parsed.zyx_time,
      zyx_seconds: Number.isFinite(zyx_seconds) ? zyx_seconds : 0,
      zyx_cueCount: zyx_cues.length,
      zyx_reply: zyx_reply,
      zyx_model: zyx_data.model || zyx_model,
      zyx_usage: zyx_data.usage || {}
    }, '视频错题分析完成');
  } catch (zyx_error) {
    console.error('[zyx][mistake-video] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

module.exports = { zyx_review, zyx_reviewVideo };
