/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

const zyx_baseUrl = (process.env.QINIU_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/$/, '');
const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;

async function zyx_serviceReply(zyx_req, zyx_res) {
  const zyx_inputMessages = zyx_req.body && zyx_req.body.messages;
  if (!Array.isArray(zyx_inputMessages) || zyx_inputMessages.length === 0) {
    zyx_response.zyx_fail(zyx_res, 'messages 数组不能为空', 400);
    return;
  }

  const zyx_apiKey = process.env.QINIU_API_KEY;
  if (!zyx_apiKey) {
    console.error('[zyx] 未配置 QINIU_API_KEY');
    zyx_response.zyx_fail(zyx_res, '服务端未配置客服模型密钥，请联系管理员', 500);
    return;
  }

  let zyx_messages = zyx_inputMessages
    .filter(function zyx_filterMessage(zyx_message) {
      return zyx_message && ['system', 'user', 'assistant'].includes(zyx_message.role) && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapMessage(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '没有有效的客服消息', 400);
    return;
  }

  if (!zyx_messages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_messages.unshift({
      role: 'system',
      content: '你是一个专业、友好、耐心的在线客服助手，请用简洁清晰的中文回答用户问题。'
    });
  }

  try {
    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.QINIU_MODEL || 'qiniu/conatus-free',
        messages: zyx_messages,
        temperature: 0.7,
        max_tokens: 1024,
        stream: false
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx] 七牛客服接口返回错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, `客服服务请求失败：${zyx_errorMsg}`, 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_reply || '',
      zyx_raw: zyx_data
    }, '客服回复成功');
  } catch (zyx_error) {
    console.error('[zyx] 七牛客服请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `客服服务异常：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_serviceReply };
