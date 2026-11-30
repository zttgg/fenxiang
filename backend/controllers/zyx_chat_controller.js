/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

const zyx_baseUrl = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, '');
const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;

function zyx_formatAiError(zyx_message) {
  const zyx_text = String(zyx_message || '');
  if (/invalid|unauthor|token|key|401|403/i.test(zyx_text)) {
    return 'Key 无效，请检查 backend/.env 中的密钥配置';
  }
  return `AI 服务请求失败：${zyx_text}`;
}

async function zyx_chatProxy(zyx_req, zyx_res) {
  const zyx_inputMessages = zyx_req.body && zyx_req.body.messages;
  if (!Array.isArray(zyx_inputMessages) || zyx_inputMessages.length === 0) {
    zyx_response.zyx_fail(zyx_res, 'messages 数组不能为空', 400);
    return;
  }

  const zyx_apiKey = process.env.SILICONFLOW_API_KEY;
  if (!zyx_apiKey) {
    console.error('[zyx] 未配置 SILICONFLOW_API_KEY');
    zyx_response.zyx_fail(zyx_res, '服务端未配置 AI 密钥，请联系管理员', 500);
    return;
  }

  const zyx_messages = zyx_inputMessages
    .filter(function zyx_filterMessage(zyx_message) {
      return zyx_message && ['system', 'user', 'assistant'].includes(zyx_message.role) && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapMessage(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '没有有效的聊天消息', 400);
    return;
  }

  if (!zyx_messages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_messages.unshift({
      role: 'system',
      content: '你是“中华美食街在线客服”。只回答三类问题：1）营业时间；2）招牌菜；3）配送范围。固定信息：营业时间 10:00-22:00；招牌菜 糖醋里脊、麻辣香锅、扬州炒饭；配送范围 学校周边3公里内。对三类问题用简洁中文回答；其他任何问题一律回复：“抱歉，我只解答营业时间、招牌菜和配送范围问题，如需其他帮助请留言，我们会尽快联系您。”不要编造未给出的信息，不要回答三类以外的内容。'
    });
  }

  const zyx_temperature = Number.isFinite(Number(zyx_req.body.temperature))
    ? Math.min(2, Math.max(0, Number(zyx_req.body.temperature)))
    : 0.2;
  const zyx_maxTokens = Number.isFinite(Number(zyx_req.body.max_tokens))
    ? Math.min(4096, Math.max(64, Number(zyx_req.body.max_tokens)))
    : 1024;

  try {
    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V4-Flash',
        messages: zyx_messages,
        temperature: zyx_temperature,
        max_tokens: zyx_maxTokens,
        stream: false
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx] 硅基流动接口返回错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_errorMsg), 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_reply || '',
      zyx_raw: zyx_data
    }, '回复成功');
  } catch (zyx_error) {
    console.error('[zyx] 硅基流动请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

module.exports = { zyx_chatProxy };
