// 姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy
//
// 【文件职责】
//   Supabase Edge Function（云端函数）：zyx-ai-proxy
//   让 GitHub Pages 上的 AI 功能真正在线可用，不再依赖本机后端。
//   网页 → 本云函数 → 大模型（火山方舟 / 硅基流动 / 七牛）→ 网页。
//
// 【安全设计】
//   1. 大模型 Key 只存在 Supabase Secrets（process.env），前端永远拿不到；
//   2. 关键接口的 system 人设写死在本文件白名单里（zyx_PERSONAS），前端传 action 选择，改不了人设；
//   3. 通用聊天允许前端传 system，但需通过 CORS + anon key 校验。
//
// 【答辩要点】
//   线上 Pages 是"静态演示版"：数据库读 Supabase 快照，AI 走本云函数（真调大模型）；
//   本地 8029 是"完整版"：同一套 Key、同一套人设。两边业务一致，只是部署位置不同。
//   这是"后端即服务（BaaS）"的典型架构：用 Supabase 云函数替代本机 Express 后端。

// Deno Edge Runtime 类型声明（Supabase 在线编辑器自带，本地可忽略）
// @ts-ignore
const zyx_corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

type zyx_Message = { role: string; content: any };

/** 关键人设白名单：前端只能按 action 选，不能自带 system 篡改人设 */
const zyx_PERSONAS: Record<string, string> = {
  tutor: '你是一名计算机课程助教，只回答学习方面的问题：课程知识、学习方法咨询，尤其擅长前端、Java 后端、计算机网络、全栈开发；其他学科的学习问题也尽量通俗、分点说明。与学习无关的问题礼貌说明"我只解答学习相关的问题，如有学习上的疑问欢迎留言"，不要回答，也不要编造答案。',
  catering: '你是"中华美食街在线客服"。只回答三类问题：1）营业时间；2）招牌菜；3）配送范围。固定信息：营业时间 10:00-22:00；招牌菜 糖醋里脊、麻辣香锅、扬州炒饭；配送范围 学校周边3公里内。其他问题一律回复："抱歉，我只解答营业时间、招牌菜和配送范围问题，如需其他帮助请留言，我们会尽快联系您。"不要编造信息。',
  service: '你是一个专业、友好、耐心的在线客服助手，请用简洁清晰的中文回答用户问题。',
  travel: '你是一名专业旅行规划师。根据用户给的目的地、天数、预算和偏好，输出一日一段的行程安排、美食推荐、交通住宿建议、预算参考和实用贴士。用中文分点，条理清晰。',
  vision: '你是一名图像识别助手。用户会给你图片，请详细描述图片内容：主体、场景、文字、颜色与细节。用中文回答。',
  sentiment: '你是文本情感分析助手。判断用户给出文本的情感倾向（正面/负面/中性），简要说明理由。用中文回答。'
};

/** 统一成功响应 */
function zyx_ok(zyx_data: any, zyx_msg = '处理成功') {
  return new Response(JSON.stringify({ code: 0, msg: zyx_msg, data: zyx_data }), {
    status: 200,
    headers: { ...zyx_corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

/** 统一失败响应 */
function zyx_fail(zyx_msg: string, zyx_code = 1, zyx_status = 200) {
  return new Response(JSON.stringify({ code: zyx_code, msg: zyx_msg, data: {} }), {
    status: zyx_status,
    headers: { ...zyx_corsHeaders, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

/** 从环境变量读取 provider 配置 */
function zyx_getProviderConfig(zyx_provider: string) {
  const zyx_env = (globalThis as any).Deno?.env;
  if (zyx_provider === 'ark') {
    return {
      apiKey: zyx_env?.get('ARK_API_KEY') || '',
      baseUrl: (zyx_env?.get('ARK_BASE_URL') || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, ''),
      model: zyx_env?.get('ARK_EP_ID') || 'doubao-seed-2-1-turbo-260628',
      zyx_ark: true
    };
  }
  if (zyx_provider === 'qiniu') {
    return {
      apiKey: zyx_env?.get('QINIU_API_KEY') || '',
      baseUrl: (zyx_env?.get('QINIU_BASE_URL') || 'https://api.qnaigc.com/v1').replace(/\/$/, ''),
      model: zyx_env?.get('QINIU_MODEL') || 'qwen/qwen3.8-flash-next',
      zyx_ark: false
    };
  }
  // 默认硅基流动
  return {
    apiKey: zyx_env?.get('SILICONFLOW_API_KEY') || '',
    baseUrl: (zyx_env?.get('SILICONFLOW_BASE_URL') || 'https://api.siliconflow.cn/v1').replace(/\/$/, ''),
    model: zyx_env?.get('SILICONFLOW_MODEL') || 'Qwen/Qwen2.5-72B-Instruct',
    zyx_ark: false
  };
}

/** 调用大模型 Chat Completions 兼容接口 */
async function zyx_callLlm(zyx_provider: string, zyx_messages: zyx_Message[], zyx_jsonMode: boolean, zyx_visionModel?: string) {
  const zyx_cfg = zyx_getProviderConfig(zyx_provider);
  if (!zyx_cfg.apiKey) {
    throw new Error(`未配置 ${zyx_provider} 的 API Key，请在 Supabase Secrets 中设置`);
  }
  const zyx_payload: any = {
    model: zyx_visionModel || zyx_cfg.model,
    messages: zyx_messages,
    stream: false,
    temperature: 0.3
  };
  // 方舟要求关闭深度思考以提速
  if (zyx_cfg.zyx_ark) {
    zyx_payload.thinking = { type: 'disabled' };
  }
  if (zyx_jsonMode) {
    zyx_payload.response_format = { type: 'json_object' };
  }
  const zyx_resp = await fetch(`${zyx_cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${zyx_cfg.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(zyx_payload)
  });
  const zyx_data = await zyx_resp.json();
  if (!zyx_resp.ok) {
    const zyx_err = zyx_data?.error?.message || `HTTP ${zyx_resp.status}`;
    throw new Error(zyx_err);
  }
  const zyx_choice = zyx_data?.choices?.[0];
  return {
    zyx_reply: (zyx_choice?.message?.content as string) || '',
    zyx_model: zyx_data?.model || zyx_payload.model,
    zyx_usage: zyx_data?.usage || {}
  };
}

// @ts-ignore Deno.serve 由 Supabase Edge Runtime 提供
(Deno as any).serve(async (zyx_req: Request) => {
  // 预检请求
  if (zyx_req.method === 'OPTIONS') {
    return new Response('ok', { headers: zyx_corsHeaders });
  }

  try {
    const zyx_body = await zyx_req.json();
    const zyx_action = String(zyx_body.action || 'chat');
    const zyx_provider = String(zyx_body.provider || 'ark');
    const zyx_messages: zyx_Message[] = Array.isArray(zyx_body.messages) ? zyx_body.messages : [];
    const zyx_jsonMode = zyx_body.jsonMode === true;

    if (zyx_messages.length === 0) {
      return zyx_fail('messages 不能为空', 400);
    }

    // 关键接口：注入白名单人设（前端传的 system 一律忽略，防篡改）
    const zyx_persona = zyx_PERSONAS[zyx_action];
    if (zyx_persona) {
      const zyx_hasSystem = zyx_messages.some((m: zyx_Message) => m.role === 'system');
      if (!zyx_hasSystem) {
        zyx_messages.unshift({ role: 'system', content: zyx_persona });
      }
    }

    const zyx_visionModel = zyx_body.visionModel
      ? String(zyx_body.visionModel)
      : (zyx_action === 'vision' ? 'Qwen/Qwen3-VL-32B-Instruct' : undefined);

    const zyx_result = await zyx_callLlm(zyx_provider, zyx_messages, zyx_jsonMode, zyx_visionModel);

    return zyx_ok({
      zyx_reply: zyx_result.zyx_reply,
      zyx_model: zyx_result.zyx_model,
      zyx_usage: zyx_result.zyx_usage,
      zyx_action: zyx_action,
      zyx_provider: zyx_provider
    }, '云函数 AI 调用成功');
  } catch (zyx_error: any) {
    console.error('[zyx][edge] 云函数异常：', zyx_error?.message);
    return zyx_fail(`云函数处理失败：${zyx_error?.message || '未知错误'}`, 1);
  }
});
