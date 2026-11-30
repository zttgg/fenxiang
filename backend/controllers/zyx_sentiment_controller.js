/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

const zyx_baseUrl = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, '');
const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;

const zyx_systemPrompt = '你是商业评论情感分析助手。请只输出一个 JSON 对象，不要输出任何解释、Markdown 代码块或额外文字。JSON 必须包含以下字段：' +
  'zyx_sentiment（情感倾向，只能是 "positive"、"neutral"、"negative" 三者之一）、' +
  'zyx_score（0 到 1 之间的置信度数字）、' +
  'zyx_keywords（情感关键词数组，最多 5 个）、' +
  'zyx_summary（用一句中文总结评论观点）。';

function zyx_parseStructured(zyx_reply) {
  if (!zyx_reply || typeof zyx_reply !== 'string') {
    return null;
  }
  try {
    return JSON.parse(zyx_reply);
  } catch (zyx_ignore) { /* 尝试剥离 Markdown 代码块 */ }
  const zyx_match = zyx_reply.match(/\{[\s\S]*\}/);
  if (zyx_match) {
    try {
      return JSON.parse(zyx_match[0]);
    } catch (zyx_ignore) { /* 仍然解析失败 */ }
  }
  return null;
}

async function zyx_analyze(zyx_req, zyx_res) {
  const zyx_review = zyx_req.body && (zyx_req.body.review || zyx_req.body.zyx_review);
  if (!zyx_review || typeof zyx_review !== 'string' || !zyx_review.trim()) {
    zyx_response.zyx_fail(zyx_res, '请输入要分析的评论内容', 400);
    return;
  }

  const zyx_apiKey = process.env.SILICONFLOW_API_KEY;
  if (!zyx_apiKey) {
    console.error('[zyx] 未配置 SILICONFLOW_API_KEY');
    zyx_response.zyx_fail(zyx_res, '服务端未配置 AI 密钥，请联系管理员', 500);
    return;
  }

  const zyx_messages = [
    { role: 'system', content: zyx_systemPrompt },
    { role: 'user', content: `请分析下面这条商业评论的情感：\n${zyx_review.trim()}` }
  ];

  try {
    console.log('[zyx][情感分析] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify({ zyx_review: zyx_review.trim(), zyx_messages: zyx_messages }, null, 2));
    console.log('[zyx][情感分析] ===== 发送给大模型的数据 END =====');

    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V4-Flash',
        messages: zyx_messages,
        temperature: 0.1,
        max_tokens: 512,
        stream: false,
        response_format: { type: 'json_object' }
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][情感分析] 接口返回错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, `AI 服务请求失败：${zyx_errorMsg}`, 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;

    console.log('[zyx][情感分析] ===== 接收自大模型的数据 START =====');
    console.log(JSON.stringify({ zyx_reply: zyx_reply, zyx_raw: zyx_data }, null, 2));
    console.log('[zyx][情感分析] ===== 接收自大模型的数据 END =====');

    const zyx_structured = zyx_parseStructured(zyx_reply);
    if (!zyx_structured) {
      zyx_response.zyx_success(zyx_res, {
        zyx_structured: false,
        zyx_raw_reply: zyx_reply,
        zyx_raw: zyx_data
      }, '模型未返回标准 JSON，已返回原始文本');
      return;
    }

    const zyx_sentiment = zyx_structured.zyx_sentiment || zyx_structured.sentiment || 'neutral';
    const zyx_scoreRaw = zyx_structured.zyx_score !== undefined ? zyx_structured.zyx_score : zyx_structured.score;
    const zyx_score = Number.isFinite(Number(zyx_scoreRaw)) ? Number(zyx_scoreRaw) : 0;
    const zyx_keywords = Array.isArray(zyx_structured.zyx_keywords)
      ? zyx_structured.zyx_keywords
      : (Array.isArray(zyx_structured.keywords) ? zyx_structured.keywords : []);
    const zyx_summary = zyx_structured.zyx_summary || zyx_structured.summary || '';

    zyx_response.zyx_success(zyx_res, {
      zyx_structured: true,
      zyx_sentiment: zyx_sentiment,
      zyx_score: zyx_score,
      zyx_keywords: zyx_keywords,
      zyx_summary: zyx_summary,
      zyx_raw_reply: zyx_reply,
      zyx_raw: zyx_data
    }, '评论情感分析成功');
  } catch (zyx_error) {
    console.error('[zyx][情感分析] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `AI 服务异常：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_analyze };
