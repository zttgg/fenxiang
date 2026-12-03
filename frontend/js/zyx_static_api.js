/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

【文件职责】
  GitHub Pages 静态托管适配层。Pages 只提供静态文件、没有 Node 后端，
  本脚本在 github.io 域名下拦截原生 fetch：
  - 数据库读取类接口 → 读 frontend/data/ 下从 Supabase 导出的静态 JSON 快照；
  - AI 类接口 → 用内置演示数据生成统一响应，让"点击就能看到结果"，无需后端、无需 Key。

【为什么不直接前端连 Supabase / 调大模型】
  - 项目规则禁止第三方库和 CDN，不能用 @supabase/supabase-js；
  - 大模型 Key 只在后端 .env，前端绝不能拿到；
  - 演示数据 + 静态快照零依赖、零密钥，适合课程作业在线展示。

【答辩说法】
  线上 Pages 是"静态演示版"（读 Supabase 快照 + 内置演示响应）；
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
    '/api/zyx_db_connect': 'data/zyx_db_connect.json'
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
        zyx_reply: '【在线演示回答】\n\n关于「' + zyx_q + '」：\n\n1. 这是一个课程作业演示回答，线上 Pages 版本不调用真实大模型。\n2. 完整版会调用火山方舟豆包 / 硅基流动大模型，请本地启动后端访问 http://localhost:8029 体验真实 AI。\n3. 本页所有界面与交互均为真实前端代码，仅 AI 结果为内置演示数据。',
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
    if (/^\/api\/speech_recognize$/.test(zyx_path)) {
      return zyx_ok('语音识别成功（演示版）', { zyx_text: '这是一段语音识别的演示结果。' });
    }

    // 情感分类
    if (/^\/api\/sentiment$/.test(zyx_path)) {
      return zyx_ok('情感分析成功（演示版）', { zyx_sentiment: '正面', zyx_confidence: 0.96, zyx_reply: '演示：这条评论情感倾向为正面。', zyx_model: zyx_model });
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

    // 侦探社示例案件
    if (/^\/api\/detective\/demo$/.test(zyx_path)) {
      return zyx_ok('内置案件加载成功（演示版）', {
        zyx_caseId: 'demo',
        zyx_case: { zyx_title: '湖畔古宅失窃案（演示）', zyx_desc: '雨夜，古宅珍藏的玉佩不翼而飞。', zyx_suspects: [], zyx_locations: [] },
        zyx_model: zyx_model
      });
    }

    // 生成式界面
    if (/^\/api\/genui\/generate$/.test(zyx_path)) {
      return zyx_ok('界面生成成功（演示版）', {
        zyx_page_title: '演示生成页面',
        zyx_page_desc: '这是线上演示版生成的界面',
        zyx_blocks: [{ zyx_type: 'heading', zyx_text: 'AI 生成式界面工坊' }, { zyx_type: 'text', zyx_text: '完整版由大模型根据你的描述生成可交互页面。' }],
        zyx_block_count: 2, zyx_model: zyx_model
      });
    }

    // 大模型提供商列表
    if (/^\/api\/llm_providers$/.test(zyx_path)) {
      return zyx_ok('模型提供商列表（演示版）', { zyx_list: [
        { zyx_id: 'siliconflow', zyx_name: '硅基流动' },
        { zyx_id: 'qiniu', zyx_name: '七牛云' }
      ] });
    }

    // 接口信息
    if (/^\/api\/029\/info$/.test(zyx_path)) {
      return zyx_ok('接口信息（演示版）', { zyx_name: 'AI 全栈课程项目', zyx_note: '线上静态演示版' });
    }

    // 兜底：其他 AI 接口返回通用演示响应
    return zyx_ok('演示响应（线上静态版，完整功能需本地后端）', {
      zyx_reply: '【演示】线上 Pages 版本不调用真实后端，本地启动后端即可体验完整功能。',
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

  /** 把 /api/xxx 路径与 body 映射成云函数 action / provider / messages */
  function zyx_buildEdgePayload(zyx_path, zyx_body) {
    zyx_body = zyx_body || {};
    var zyx_action = 'chat';
    var zyx_provider = 'ark';
    var zyx_messages = zyx_body.messages;
    var zyx_jsonMode = false;

    if (/catering_chat|service$/.test(zyx_path)) {
      zyx_action = 'catering'; zyx_provider = 'siliconflow';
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

    // POST AI 类接口：先走 Supabase 云函数（真 AI），失败回退内置演示数据
    var zyx_body = zyx_readBody(zyx_init);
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
