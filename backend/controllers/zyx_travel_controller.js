/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  「AI 旅行规划师」后端控制器，对应路由 POST /api/travel。
  与课程答疑助教完全无关的新主题：输入目的地、天数、预算、偏好，
  由火山方舟豆包生成逐日行程、美食推荐、交通住宿建议与预算参考。

【答辩要点】
  - 复用同一套"Key 只在后端 + system 人设 + messages 多轮"架构，换主题只改人设；
  - 前端表单的首轮参数由后端拼成一条结构化的 user 消息，后续追问走完整 messages；
  - thinking 关闭、统一响应格式，与 /api/chat 保持一致。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

/**
 * 【旅行规划师人设】
 * 输出结构固定为 5 块：每日行程 / 美食 / 交通住宿 / 预算 / 贴士。
 * 明确拒答非旅行话题，保证这个"新主题"边界清晰、演示时不会跑偏。
 */
const zyx_systemPrompt = '你是一名专业又贴心的旅行规划师。请根据用户给出的目的地、天数、预算和偏好，规划一份详细、可执行的旅行方案。回答一律用中文，分点说明，并按以下结构组织：' +
  '【每日行程】按天列出上午/下午/晚上的安排；' +
  '【美食推荐】列出当地特色菜和小吃；' +
  '【交通住宿】说明城市内交通方式与住宿区域建议；' +
  '【预算参考】按交通/住宿/餐饮/门票分项估算；' +
  '【实用贴士】天气、预约、避坑等提醒。' +
  '用户 subsequent 追问时，基于上文行程修改，而不是重新写一份。' +
  '与旅行无关的问题（学习、编程、闲聊等），礼貌回复"我只做旅行规划，告诉我目的地和天数我来帮你安排"，不要编造。';

/**
 * 把首轮表单参数拼成一条结构化消息；如果前端已经传了 messages，就不重复拼接。
 */
function zyx_buildFirstMessage(zyx_body) {
  const zyx_destination = String(zyx_body.destination || '').trim();
  const zyx_days = String(zyx_body.days || '').trim();
  const zyx_budget = String(zyx_body.budget || '').trim();
  const zyx_preferences = String(zyx_body.preferences || '').trim();

  let zyx_text = `请帮我规划一次旅行：目的地是${zyx_destination || '（未指定）'}`;
  if (zyx_days) {
    zyx_text += `，共 ${zyx_days} 天`;
  }
  if (zyx_budget) {
    zyx_text += `，预算 ${zyx_budget}`;
  }
  if (zyx_preferences) {
    zyx_text += `。我的偏好是：${zyx_preferences}`;
  }
  zyx_text += '。请按你熟悉的五块结构给出完整方案。';
  return zyx_text;
}

/**
 * 上游错误翻译成中文友好提示（沿用 /api/chat 的思路）
 */
function zyx_formatAiError(zyx_message) {
  const zyx_text = String(zyx_message || '');
  if (/invalid|unauthor|token|key|401|403/i.test(zyx_text)) {
    return 'Key 无效，请检查 backend/.env 中的 ARK_API_KEY';
  }
  return `AI 服务请求失败：${zyx_text}`;
}

/**
 * 核心处理函数
 */
async function zyx_plan(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  let zyx_messages = Array.isArray(zyx_body.messages) ? zyx_body.messages.slice() : [];

  // 首轮：前端传了表单参数且没有对话历史 → 后端拼一条结构化 user 消息
  if (zyx_messages.length === 0 && (zyx_body.destination || zyx_body.days || zyx_body.budget || zyx_body.preferences)) {
    zyx_messages.push({ role: 'user', content: zyx_buildFirstMessage(zyx_body) });
  }

  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '请至少填写目的地，或输入旅行问题', 400);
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

  console.log('[zyx][travel] ===== 发送给方舟的数据 START =====');
  console.log(JSON.stringify({ zyx_model: zyx_model, zyx_messages: zyx_messages }, null, 2));
  console.log('[zyx][travel] ===== 发送给方舟的数据 END =====');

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
        stream: false
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message
        ? zyx_data.error.message
        : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][travel] 方舟接口错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_errorMsg), 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;

    console.log('[zyx][travel] ===== 接收自方舟的数据 START =====');
    console.log(JSON.stringify({ zyx_reply: zyx_reply, zyx_raw: zyx_data }, null, 2));
    console.log('[zyx][travel] ===== 接收自方舟的数据 END =====');

    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_reply || '',
      zyx_model: zyx_data.model || zyx_model,
      zyx_usage: zyx_data.usage || {},
      zyx_raw: zyx_data
    }, '行程规划成功');
  } catch (zyx_error) {
    console.error('[zyx][travel] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

module.exports = { zyx_plan };
