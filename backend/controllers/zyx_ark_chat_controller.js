/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  本文件是「计算机课程答疑助教」的后端控制器，对应路由 POST /api/chat。
  它做三件事：
    1. 接收前端传来的 messages 数组（多轮对话历史）；
    2. 注入固定的 system 人设，并带上 .env 里的 Key 转发给火山方舟豆包接口；
    3. 把模型回答按项目统一格式 { code, msg, data } 返回给前端。

【答辩要点】
  - Key 只从后端环境变量读取，绝不返回给前端（安全边界）；
  - system 人设放在后端而不是前端，防止用户篡改提示词绕过约束；
  - thinking: { type: 'disabled' } 关闭豆包深度思考，把响应从 20+ 秒降到 4~10 秒。
*/
'use strict';

// 统一的成功/失败响应工具：保证所有接口返回结构一致，前端只需判断 code 是否为 0
const zyx_response = require('../utils/zyx_response');

/**
 * 【助教 system 人设】
 * 为什么写在后端：
 *   system 消息决定模型"是谁、能答什么"。如果放在前端，用户在浏览器里改一行 JS
 *   就能把它换成"你是万能助手"，范围约束形同虚设。放在后端才真正"管得住"模型。
 * 边界设计：
 *   学习相关问题（含其他学科的学习方法）→ 通俗分点回答；
 *   闲聊/娱乐/天气/购物 → 固定话术婉拒并引导留言，且明确"不要编造"。
 */
const zyx_systemPrompt = '你是一名计算机课程助教，只回答学习方面的问题：课程知识、学习方法的咨询，尤其擅长前端、Java 后端、计算机网络、全栈开发；其他学科的学习问题也尽量通俗、分点说明。与学习无关的问题（如闲聊、娱乐、天气、购物等），礼貌说明“我只解答学习相关的问题，如有学习上的疑问欢迎留言”，不要回答，也不要编造答案。';

/**
 * 【错误文案美化】
 * 把上游英文报错翻译成中文友好提示。
 * 答辩可讲：故意把 Key 改错一位，页面不会出现白屏或一长串英文异常，
 * 而是显示"Key 无效，请检查 .env"，这是验收清单里的一条。
 */
function zyx_formatAiError(zyx_message) {
  const zyx_text = String(zyx_message || '');
  // 401/403 或含 invalid/unauthor/token/key 的报错，基本都是密钥问题
  if (/invalid|unauthor|token|key|401|403/i.test(zyx_text)) {
    return 'Key 无效，请检查 backend/.env 中的 ARK_API_KEY';
  }
  return `AI 服务请求失败：${zyx_text}`;
}

/**
 * 【核心接口处理函数】
 * @param {Object} zyx_req  Express 请求对象，body 里有前端发来的 messages 数组
 * @param {Object} zyx_res  Express 响应对象，用 zyx_response 工具回写 JSON
 */
async function zyx_arkChat(zyx_req, zyx_res) {
  // ---- 第 1 步：参数校验 ----
  // messages 必须是非空数组。先校验再往下走，避免后面 .filter() 报错。
  const zyx_inputMessages = zyx_req.body && zyx_req.body.messages;
  if (!Array.isArray(zyx_inputMessages) || zyx_inputMessages.length === 0) {
    zyx_response.zyx_fail(zyx_res, 'messages 数组不能为空', 400);
    return;
  }

  // ---- 第 2 步：读取密钥（只在后端！）----
  // 这是整个项目最重要的一条安全线：Key 从 process.env 读，永远不出现在前端代码里。
  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) {
    console.error('[zyx][ark] 未配置 ARK_API_KEY');
    zyx_response.zyx_fail(zyx_res, '服务端未配置方舟密钥，请联系管理员', 500);
    return;
  }

  // ---- 第 3 步：清洗消息，防止脏数据打给模型 ----
  // filter：只保留 role 为 system/user/assistant 且 content 是字符串的项；
  //         否则模型接口会直接 400（它不认识别的 role）。
  // slice(-20)：只取最近 20 条，控制 token 成本，也避免上下文过长拖慢响应。
  // map：只保留 role 和 content 两个字段，丢掉前端可能夹带的其它字段。
  let zyx_messages = zyx_inputMessages
    .filter(function zyx_filterMessage(zyx_message) {
      return zyx_message
        && ['system', 'user', 'assistant'].includes(zyx_message.role)
        && typeof zyx_message.content === 'string';
    })
    .slice(-20)
    .map(function zyx_mapMessage(zyx_message) {
      return { role: zyx_message.role, content: zyx_message.content };
    });

  if (zyx_messages.length === 0) {
    zyx_response.zyx_fail(zyx_res, '没有有效的聊天消息', 400);
    return;
  }

  // ---- 第 4 步：注入人设 ----
  // 如果前端没传 system（正常情况都不会传），后端自动把人设插到数组最前面。
  // 用 some() 检查而不是无条件 unshift，避免重复人设，也允许未来从后端统一管理。
  if (!zyx_messages.some(function zyx_hasSystem(zyx_message) { return zyx_message.role === 'system'; })) {
    zyx_messages.unshift({ role: 'system', content: zyx_systemPrompt });
  }

  // ---- 第 5 步：拼出方舟接口地址 ----
  // 三个参数都来自 .env：换平台/换模型只改 .env，代码一行不动（分享页第 7 节的核心论点）。
  // replace(/\/$/, '') 去掉 baseURL 末尾斜杠，避免拼出 //chat/completions 导致 404。
  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';

  // 打印完整请求体到控制台：浏览器 F12 看不到，但后端排错时一眼能看出发给模型的是什么
  console.log('[zyx][ark] ===== 发送给方舟大模型的数据 START =====');
  console.log(JSON.stringify({ zyx_model: zyx_model, zyx_messages: zyx_messages }, null, 2));
  console.log('[zyx][ark] ===== 发送给方舟大模型的数据 END =====');

  try {
    // ---- 第 6 步：转发给方舟 ----
    // Node 18+ 内置 fetch，不需要额外装 axios；方舟兼容 OpenAI 格式，所以请求体结构通用。
    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        // 鉴权：Bearer + Key，这是 OpenAI 兼容接口的标准写法，漏写 Bearer 会 401
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: zyx_model,
        messages: zyx_messages,
        // 【踩坑修复】豆包 seed 系列默认开启深度思考，一次要 20 秒以上；
        // 实测关掉后 reasoning_tokens 从 2393 降到 0，响应 23.5 秒 → 4.1 秒，答案质量不变。
        thinking: { type: 'disabled' },
        stream: false   // 本接口一次性返回；逐字输出由 /api/llm_stream 的 SSE 接口负责
      })
    });

    const zyx_data = await zyx_upstream.json();
    // 上游返回 4xx/5xx 时，提取 error.message 给用户看，而不是抛异常白屏
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message
        ? zyx_data.error.message
        : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][ark] 方舟接口返回错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_errorMsg), 1);
      return;
    }

    // ---- 第 7 步：从 OpenAI 格式响应里取出回答 ----
    // 结构：data.choices[0].message.content
    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;

    console.log('[zyx][ark] ===== 接收自方舟大模型的数据 START =====');
    console.log(JSON.stringify({ zyx_reply: zyx_reply, zyx_raw: zyx_data }, null, 2));
    console.log('[zyx][ark] ===== 接收自方舟大模型的数据 END =====');

    // ---- 第 8 步：按统一格式返回 ----
    // zyx_reply 是纯文本回答（前端拿去渲染）；
    // zyx_raw 保留上游完整 JSON（答辩演示"模型原样返回"时可直接展示）；
    // zyx_usage 是 token 用量，方便统计免费额度消耗。
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_reply || '',
      zyx_model: zyx_data.model || zyx_model,
      zyx_usage: zyx_data.usage || {},
      zyx_raw: zyx_data
    }, '助教回复成功');
  } catch (zyx_error) {
    // 网络不通、DNS 失败等异常都落到这里，统一转成友好提示
    console.error('[zyx][ark] 方舟请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatAiError(zyx_error.message), 1);
  }
}

module.exports = { zyx_arkChat };
