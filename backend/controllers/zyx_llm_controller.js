/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

function zyx_providerName(zyx_provider) {
  if (zyx_provider === 'qiniu') {
    return '七牛';
  }
  if (zyx_provider === 'ark') {
    return '火山方舟';
  }
  return '硅基流动';
}

function zyx_getConfig(zyx_provider) {
  if (zyx_provider === 'qiniu') {
    return {
      key: process.env.QINIU_API_KEY,
      base: process.env.QINIU_BASE_URL || 'https://api.qnaigc.com/v1',
      model: process.env.QINIU_MODEL || 'qiniu/conatus-free',
      system: '你是一个专业、友好、耐心的在线客服助手，请用简洁清晰的中文回答用户问题。'
    };
  }
  if (zyx_provider === 'ark') {
    return {
      key: process.env.ARK_API_KEY,
      base: process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3',
      model: process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628',
      system: '你是豆包助手，请用简洁清晰的中文回答用户问题。'
    };
  }
  return {
    key: process.env.SILICONFLOW_API_KEY,
    base: process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1',
    model: process.env.SILICONFLOW_MODEL || 'deepseek-ai/DeepSeek-V4-Flash',
    system: '你是一个有用的助手。'
  };
}

async function zyx_callLlm(zyx_provider, zyx_messages, zyx_options = {}) {
  const zyx_config = zyx_getConfig(zyx_provider);
  if (!zyx_config.key) {
    throw new Error(`${zyx_providerName(zyx_provider)}密钥未配置`);
  }

  let zyx_cleanMessages = (zyx_messages || [])
    .filter(function zyx_filterOne(zyx_message) {
      return zyx_message && ['system', 'user', 'assistant'].includes(zyx_message.role) && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapOne(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  if (zyx_cleanMessages.length === 0) {
    throw new Error('聊天消息不能为空');
  }
  if (!zyx_cleanMessages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_cleanMessages.unshift({ role: 'system', content: zyx_config.system });
  }

  const zyx_url = `${zyx_config.base.replace(/\/$/, '')}/chat/completions`;
  const zyx_upstream = await fetch(zyx_url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${zyx_config.key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: zyx_config.model,
      messages: zyx_cleanMessages,
      temperature: zyx_options.temperature === undefined ? 0.7 : zyx_options.temperature,
      max_tokens: zyx_options.max_tokens === undefined ? 1024 : zyx_options.max_tokens,
      stream: false
    })
  });

  const zyx_data = await zyx_upstream.json();
  if (!zyx_upstream.ok) {
    const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
    throw new Error(zyx_errorMsg);
  }

  const zyx_choice = zyx_data.choices && zyx_data.choices[0];
  return {
    zyx_reply: (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '',
    zyx_raw: zyx_data,
    zyx_provider: zyx_provider,
    zyx_model: zyx_config.model
  };
}

function zyx_getProviders(zyx_req, zyx_res) {
  zyx_response.zyx_success(zyx_res, {
    zyx_list: [
      { zyx_id: 'siliconflow', zyx_name: '硅基流动', zyx_model: zyx_getConfig('siliconflow').model },
      { zyx_id: 'qiniu', zyx_name: '七牛', zyx_model: zyx_getConfig('qiniu').model },
      { zyx_id: 'ark', zyx_name: '火山方舟', zyx_model: zyx_getConfig('ark').model }
    ]
  }, '模型提供方加载成功');
}

async function zyx_chat(zyx_req, zyx_res) {
  const zyx_provider = (zyx_req.body && (zyx_req.body.provider || zyx_req.body.zyx_provider)) || 'siliconflow';
  const zyx_messages = zyx_req.body && (zyx_req.body.messages || zyx_req.body.zyx_messages);
  try {
    const zyx_result = await zyx_callLlm(zyx_provider, zyx_messages, {
      temperature: zyx_req.body.temperature,
      max_tokens: zyx_req.body.max_tokens
    });
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_result.zyx_reply,
      zyx_provider: zyx_result.zyx_provider,
      zyx_model: zyx_result.zyx_model,
      zyx_raw: zyx_result.zyx_raw
    }, '回复成功');
  } catch (zyx_error) {
    console.error('[zyx] LLM 调用失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `AI 服务调用失败：${zyx_error.message}`, 1);
  }
}

async function zyx_streamChat(zyx_req, zyx_res) {
  const zyx_provider = (zyx_req.body && (zyx_req.body.provider || zyx_req.body.zyx_provider)) || 'siliconflow';
  const zyx_messages = zyx_req.body && (zyx_req.body.messages || zyx_req.body.zyx_messages);

  const zyx_config = zyx_getConfig(zyx_provider);
  if (!zyx_config.key) {
    zyx_response.zyx_fail(zyx_res, `${zyx_providerName(zyx_provider)}密钥未配置`, 500);
    return;
  }

  let zyx_cleanMessages = (zyx_messages || [])
    .filter(function zyx_filterOne(zyx_message) {
      return zyx_message && ['system', 'user', 'assistant'].includes(zyx_message.role) && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapOne(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  if (zyx_cleanMessages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '聊天消息不能为空', 400);
    return;
  }
  if (!zyx_cleanMessages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_cleanMessages.unshift({ role: 'system', content: zyx_config.system });
  }

  const zyx_temperature = zyx_req.body && Number.isFinite(Number(zyx_req.body.temperature))
    ? Math.min(2, Math.max(0, Number(zyx_req.body.temperature)))
    : 0.7;
  const zyx_maxTokens = zyx_req.body && Number.isFinite(Number(zyx_req.body.max_tokens))
    ? Math.min(4096, Math.max(64, Number(zyx_req.body.max_tokens)))
    : 1024;

  // 以 SSE（Server-Sent Events）方式向浏览器逐段推送
  zyx_res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const zyx_url = `${zyx_config.base.replace(/\/$/, '')}/chat/completions`;
  function zyx_writeData(zyx_payload) {
    zyx_res.write(`data: ${JSON.stringify(zyx_payload)}\n\n`);
  }

  try {
    console.log(`[zyx][stream] 开始流式调用：provider=${zyx_provider} model=${zyx_config.model}`);
    const zyx_upstream = await fetch(zyx_url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_config.key}`,
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream'
      },
      body: JSON.stringify({
        model: zyx_config.model,
        messages: zyx_cleanMessages,
        temperature: zyx_temperature,
        max_tokens: zyx_maxTokens,
        stream: true
      })
    });

    if (!zyx_upstream.ok) {
      let zyx_errText = '';
      try { zyx_errText = await zyx_upstream.text(); } catch (zyx_ignore) { /* 忽略读取失败 */ }
      let zyx_errMsg = zyx_errText;
      try {
        const zyx_errJson = JSON.parse(zyx_errText);
        zyx_errMsg = (zyx_errJson.error && zyx_errJson.error.message) || zyx_errText;
      } catch (zyx_ignore) { /* 保留原始文本 */ }
      console.error('[zyx][stream] 上游接口返回错误：', zyx_errMsg);
      zyx_writeData({ zyx_error: zyx_errMsg });
      zyx_writeData({ zyx_done: true });
      zyx_res.end();
      return;
    }

    const zyx_reader = zyx_upstream.body.getReader();
    const zyx_decoder = new TextDecoder('utf-8');
    let zyx_buffer = '';

    function zyx_handleLine(zyx_line) {
      const zyx_trimmed = zyx_line.trim();
      if (!zyx_trimmed.startsWith('data:')) {
        return false;
      }
      const zyx_payload = zyx_trimmed.slice(5).trim();
      if (zyx_payload === '[DONE]') {
        return true;
      }
      try {
        const zyx_json = JSON.parse(zyx_payload);
        const zyx_delta = zyx_json.choices && zyx_json.choices[0] && zyx_json.choices[0].delta && zyx_json.choices[0].delta.content;
        if (zyx_delta) {
          zyx_writeData({ zyx_content: zyx_delta });
        }
      } catch (zyx_ignore) {
        // 忽略无法解析的片段
      }
      return false;
    }

    let zyx_finished = false;
    while (true) {
      const zyx_chunk = await zyx_reader.read();
      if (zyx_chunk.done) {
        break;
      }
      zyx_buffer += zyx_decoder.decode(zyx_chunk.value, { stream: true });
      const zyx_lines = zyx_buffer.split('\n');
      zyx_buffer = zyx_lines.pop() || '';
      for (const zyx_line of zyx_lines) {
        if (zyx_handleLine(zyx_line)) {
          zyx_finished = true;
          break;
        }
      }
      if (zyx_finished) {
        break;
      }
    }

    if (!zyx_finished && zyx_buffer.trim()) {
      zyx_finished = zyx_handleLine(zyx_buffer);
    }

    zyx_writeData({ zyx_done: true });
    zyx_res.end();
  } catch (zyx_error) {
    console.error('[zyx][stream] 流式调用异常：', zyx_error.message);
    try {
      zyx_writeData({ zyx_error: zyx_error.message });
      zyx_writeData({ zyx_done: true });
    } catch (zyx_ignore) { /* 响应可能已关闭 */ }
    zyx_res.end();
  }
}

module.exports = { zyx_getProviders, zyx_callLlm, zyx_chat, zyx_streamChat };
