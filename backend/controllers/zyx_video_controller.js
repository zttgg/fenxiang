/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  「LLM 视频学习助教」后端控制器。核心不是"视频+聊天框"，
  而是把 AI 产出（知识点/易错/思考题/问答/自测题）全部锚定到视频时间戳。

【为什么这样设计】
  - 大多数 LLM 不能直接读视频流，成本和难度都高；本方案走"字幕文本 → LLM"路线，
    字幕每一条都带 start/end 秒数，AI 产出继承时间戳，前端点击即可跳转视频。
  - 当前环境没有 ffmpeg，无法从视频自动抽音轨做 ASR，因此字幕来源是：
    ① 前端上传 SRT/VTT（后端解析成带时间戳数组）；② 内置示例字幕（开箱演示）。
    这样核心亮点"时间轴绑定 AI"完整保留，ASR 自动生成可作为后续扩展。

【答辩要点】
  - 定点提问做"上下文切片"：只把当前时间前后 30 秒的字幕喂给 LLM，
    节省 token、回答贴合画面，这是本项目最大的工程亮点；
  - AI 输出强制 JSON 数组，后端做结构化校验，避免前端解析崩溃。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

/**
 * 把秒数格式化成 HH:MM:SS 或 MM:SS，统一时间格式（答辩排错表的"时间戳跳转不准"）
 */
function zyx_formatTime(zyx_seconds) {
  const zyx_total = Math.max(0, Math.floor(Number(zyx_seconds) || 0));
  const zyx_h = Math.floor(zyx_total / 3600);
  const zyx_m = Math.floor((zyx_total % 3600) / 60);
  const zyx_s = zyx_total % 60;
  const zyx_pad = function zyx_padOne(zyx_n) { return String(zyx_n).padStart(2, '0'); };
  return zyx_h > 0
    ? `${zyx_pad(zyx_h)}:${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)}`
    : `${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)}`;
}

/**
 * 把 "00:02:15,300" / "00:02:15.300" 解析成秒数，兼容 SRT 逗号和 VTT 点号
 */
function zyx_parseTimeToSeconds(zyx_text) {
  const zyx_match = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/.exec(String(zyx_text).trim())
    || /^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/.exec(String(zyx_text).trim());
  if (!zyx_match) {
    return 0;
  }
  const zyx_h = Number(zyx_match[1] || 0);
  const zyx_m = Number(zyx_match[2]);
  const zyx_s = Number(zyx_match[3]);
  const zyx_ms = Number((zyx_match[4] || '0').padEnd(3, '0'));
  return zyx_h * 3600 + zyx_m * 60 + zyx_s + zyx_ms / 1000;
}

/**
 * 解析 SRT / VTT 字幕文本，返回 [{ start, end, startText, endText, text }]
 * 这是"上传字幕 → 时间轴绑定"的入口。
 */
function zyx_parseSubtitle(zyx_raw) {
  const zyx_lines = String(zyx_raw || '').replace(/\r/g, '').split('\n');
  const zyx_cues = [];
  let zyx_index = 0;
  while (zyx_index < zyx_lines.length) {
    const zyx_line = zyx_lines[zyx_index].trim();
    // 找到包含 --> 的时间行
    if (zyx_line.includes('-->')) {
      const zyx_parts = zyx_line.split('-->').map(function zyx_trim(zyx_s) { return zyx_s.trim(); });
      const zyx_start = zyx_parseTimeToSeconds(zyx_parts[0]);
      const zyx_endRaw = zyx_parts[1].split(/\s+/)[0];
      const zyx_end = zyx_parseTimeToSeconds(zyx_endRaw);
      zyx_index += 1;
      const zyx_textLines = [];
      while (zyx_index < zyx_lines.length && zyx_lines[zyx_index].trim() !== '') {
        const zyx_textLine = zyx_lines[zyx_index].trim();
        // VTT 可能带 <c> 标签，简单剥掉
        const zyx_clean = zyx_textLine.replace(/<\/?c[^>]*>/g, '');
        if (zyx_clean && !/^WEBVTT/.test(zyx_clean) && !/^\d+$/.test(zyx_clean)) {
          zyx_textLines.push(zyx_clean);
        }
        zyx_index += 1;
      }
      if (zyx_textLines.length > 0) {
        zyx_cues.push({
          start: zyx_start,
          end: zyx_end,
          startText: zyx_formatTime(zyx_start),
          endText: zyx_formatTime(zyx_end),
          text: zyx_textLines.join(' ')
        });
      }
    } else {
      zyx_index += 1;
    }
  }
  return zyx_cues;
}

/**
 * 内置示例字幕：计算机网络"TCP 三次握手"公开课片段，开箱即可演示全部功能。
 */
function zyx_getDemoSubtitles() {
  const zyx_seed = [
    [0, 8, '大家好，这节课我们来讲计算机网络里非常重要的一个知识点：TCP 三次握手。'],
    [8, 18, 'TCP 是面向连接的可靠传输协议，在正式传数据之前，客户端和服务器必须先建立连接。'],
    [18, 28, '建立连接的过程需要来回确认三次，所以叫三次握手，英文是 three-way handshake。'],
    [28, 40, '第一次握手：客户端发送一个 SYN 报文段，也就是同步请求，告诉服务器我想和你建立连接。'],
    [40, 52, '这时候报文里的 SYN 标志位等于 1，同时客户端会随机生成一个序列号 seq，假设是 x。'],
    [52, 64, '第二次握手：服务器收到 SYN 以后，要回一个 SYN 加 ACK 的报文，表示我同意并且我也准备好了。'],
    [64, 76, '注意这里服务器也随机生成自己的序列号 seq 等于 y，同时确认号 ack 等于 x 加 1。'],
    [76, 88, '第三次握手：客户端再发一个纯 ACK 报文，确认号 ack 等于 y 加 1，至此连接正式建立。'],
    [88, 98, '为什么不能是两次握手？这是考试最容易考的一道简答题，大家一定要理解清楚。'],
    [98, 112, '两次握手的话，服务器发出响应就认为连接建立了，但如果这个响应在网络中丢失，客户端并不知道。'],
    [112, 126, '更严重的是，如果客户端早就失效的 SYN 请求迟到了，服务器会错误地建立一条无效连接，浪费资源。'],
    [126, 138, '三次握手的本质，是让双方都确认：自己的发送能力正常，对方的接收能力也正常。'],
    [138, 150, '四次挥手用来断开连接，因为 TCP 是全双工的，双方都要分别确认关闭，所以比握手多一次。'],
    [150, 162, 'TIME_WAIT 状态持续 2MSL，确保最后一个 ACK 能到达对方，也让迟到的报文在网络中消失。'],
    [162, 174, '常见易错点：SYN 攻击就是利用半连接队列，攻击者发大量 SYN 却不回 ACK，把服务器资源耗尽。'],
    [174, 186, '课后思考题：如果第三次握手的 ACK 丢失了，客户端和服务器分别会怎么处理？'],
    [186, 198, '提示：客户端会重传 ACK 吗？服务器会不会超时重发 SYN+ACK？请大家结合重传机制思考。'],
    [198, 210, '好，这节课就到这里，下节课我们讲 TCP 的拥塞控制和滑动窗口机制，同学们再见。']
  ];
  return zyx_seed.map(function zyx_mapOne(zyx_item) {
    return {
      start: zyx_item[0],
      end: zyx_item[1],
      startText: zyx_formatTime(zyx_item[0]),
      endText: zyx_formatTime(zyx_item[1]),
      text: zyx_item[2]
    };
  });
}

/**
 * 把字幕数组转成 LLM 可读的文本（每行带时间戳，模型才能输出带 time 的结果）
 */
function zyx_cuesToText(zyx_cues) {
  return zyx_cues.map(function zyx_mapOne(zyx_cue) {
    return `[${zyx_cue.startText}] ${zyx_cue.text}`;
  }).join('\n');
}

/**
 * 校验并规范化字幕数组输入
 */
function zyx_normalizeCues(zyx_cues) {
  if (!Array.isArray(zyx_cues) || zyx_cues.length === 0) {
    return null;
  }
  return zyx_cues
    .filter(function zyx_filterOne(zyx_cue) {
      return zyx_cue && typeof zyx_cue.text === 'string' && zyx_cue.text.trim()
        && Number.isFinite(Number(zyx_cue.start));
    })
    .slice(0, 500)
    .map(function zyx_mapOne(zyx_cue) {
      const zyx_start = Number(zyx_cue.start);
      const zyx_end = Number.isFinite(Number(zyx_cue.end)) ? Number(zyx_cue.end) : zyx_start + 5;
      return {
        start: zyx_start,
        end: zyx_end,
        startText: zyx_cue.startText || zyx_formatTime(zyx_start),
        endText: zyx_cue.endText || zyx_formatTime(zyx_end),
        text: zyx_cue.text.trim()
      };
    });
}

/**
 * 从 LLM 回复里抽取 JSON（兼容 ```json 代码块和前后废话）
 */
function zyx_parseJsonArray(zyx_reply) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\[[\s\S]*\])/);
  const zyx_candidate = zyx_match ? zyx_match[1] : zyx_text;
  try {
    const zyx_parsed = JSON.parse(zyx_candidate);
    return Array.isArray(zyx_parsed) ? zyx_parsed : null;
  } catch (zyx_error) {
    return null;
  }
}

/**
 * 1. 上传 SRT/VTT 字幕 → 解析成带时间戳数组
 */
function zyx_uploadSubtitle(zyx_req, zyx_res) {
  const zyx_raw = zyx_req.body && (zyx_req.body.subtitle || zyx_req.body.zyx_subtitle);
  if (typeof zyx_raw !== 'string' || !zyx_raw.trim()) {
    zyx_response.zyx_fail(zyx_res, '字幕内容不能为空', 400);
    return;
  }
  const zyx_cues = zyx_parseSubtitle(zyx_raw);
  if (zyx_cues.length === 0) {
    zyx_response.zyx_fail(zyx_res, '没有解析到有效字幕，请检查 SRT/VTT 格式', 400);
    return;
  }
  zyx_response.zyx_success(zyx_res, {
    zyx_cues: zyx_cues,
    zyx_count: zyx_cues.length,
    zyx_duration: Math.round(zyx_cues[zyx_cues.length - 1].end)
  }, `字幕解析成功，共 ${zyx_cues.length} 条`);
}

/**
 * 2. 获取内置示例字幕（开箱演示）
 */
function zyx_demoSubtitles(zyx_req, zyx_res) {
  const zyx_cues = zyx_getDemoSubtitles();
  zyx_response.zyx_success(zyx_res, {
    zyx_cues: zyx_cues,
    zyx_count: zyx_cues.length,
    zyx_duration: Math.round(zyx_cues[zyx_cues.length - 1].end),
    zyx_title: '计算机网络 · TCP 三次握手（示例公开课片段）'
  }, '示例字幕加载成功');
}

/**
 * 调用方舟 LLM 的通用封装
 */
async function zyx_callLlm(zyx_messages, zyx_jsonMode = true) {
  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) {
    throw new Error('服务端未配置方舟密钥，请检查 backend/.env');
  }
  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';
  const zyx_payload = {
    model: zyx_model,
    messages: zyx_messages,
    thinking: { type: 'disabled' },
    temperature: 0.2,
    stream: false
  };
  // 只有要 JSON 结果时才开启 json_object；方舟要求此时 messages 里必须出现 json 字样，
  // 定点提问是自然语言回答，传 false 关掉，否则接口会报 "must contain the word 'json'" 错误
  if (zyx_jsonMode) {
    zyx_payload.response_format = { type: 'json_object' };
  }
  const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${zyx_apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(zyx_payload)
  });
  const zyx_data = await zyx_upstream.json();
  if (!zyx_upstream.ok) {
    const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
    throw new Error(zyx_errorMsg);
  }
  const zyx_choice = zyx_data.choices && zyx_data.choices[0];
  return {
    zyx_reply: (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '',
    zyx_model: zyx_data.model || zyx_model,
    zyx_usage: zyx_data.usage || {}
  };
}

/**
 * 3. 提取知识点 / 生成自测题：AI 产出全部带 time，前端据此在时间轴打点
 */
async function zyx_extract(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_cues = zyx_normalizeCues(zyx_body.cues || zyx_body.subtitles);
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  const zyx_task = zyx_body.task === 'quiz' ? 'quiz' : 'knowledge';
  const zyx_subtitleText = zyx_cuesToText(zyx_cues);

  const zyx_system = zyx_task === 'knowledge'
    ? '你是视频学习助教。输入是一段带时间戳的课程字幕。请提取知识点，每条知识点绑定对应的视频时间。' +
      '输出严格 JSON 对象：{"items":[{"time":"MM:SS","seconds":0,"type":"concept|warning|question","content":"内容"}]}。' +
      'type 三选一：concept 核心概念、warning 易错提醒、question 思考题。' +
      '要求：精简，每条不超过 60 字，只基于字幕内容，不要编造视频没有出现的内容，不要额外闲聊。time 必须来自字幕中出现过的时间。'
    : '你是视频学习助教。输入是一段带时间戳的课程字幕。请生成自测题，每题绑定对应的视频时间。' +
      '输出严格 JSON 对象：{"items":[{"time":"MM:SS","seconds":0,"type":"choice|short","question":"题目","options":["A...","B..."],"answer":"答案","explain":"解析"}]}。' +
      'choice 选择题必须给 4 个 options；short 简答题 options 为空数组。' +
      '要求：只基于字幕内容，不要编造，不要额外闲聊，题量不超过 6 题。';

  console.log(`[zyx][video] extract 任务=${zyx_task} 字幕条数=${zyx_cues.length}`);
  try {
    const zyx_result = await zyx_callLlm([
      { role: 'system', content: zyx_system },
      { role: 'user', content: zyx_subtitleText }
    ]);
    const zyx_parsed = zyx_parseJsonArray(zyx_result.zyx_reply);
    let zyx_items = zyx_parsed ? (zyx_parsed.items || zyx_parsed) : null;
    if (!Array.isArray(zyx_items)) {
      // 兜底：模型没给 JSON 时，把原文作为一条 concept 返回，前端不至于白屏
      zyx_items = [{ time: zyx_cues[0].startText, seconds: zyx_cues[0].start, type: 'concept', content: zyx_result.zyx_reply.slice(0, 200) }];
    }
    // 后端结构化校验：保证每条都有 time 和 seconds，前端点击可跳转
    zyx_items = zyx_items.slice(0, 30).map(function zyx_mapOne(zyx_item) {
      const zyx_seconds = Number.isFinite(Number(zyx_item.seconds))
        ? Number(zyx_item.seconds)
        : zyx_parseTimeToSeconds(zyx_item.time || '00:00');
      return {
        time: zyx_item.time || zyx_formatTime(zyx_seconds),
        seconds: zyx_seconds,
        type: zyx_item.type || 'concept',
        content: zyx_item.content || zyx_item.question || '',
        question: zyx_item.question || zyx_item.content || '',
        options: Array.isArray(zyx_item.options) ? zyx_item.options : [],
        answer: zyx_item.answer || '',
        explain: zyx_item.explain || ''
      };
    });
    zyx_response.zyx_success(zyx_res, {
      zyx_items: zyx_items,
      zyx_count: zyx_items.length,
      zyx_task: zyx_task,
      zyx_model: zyx_result.zyx_model,
      zyx_usage: zyx_result.zyx_usage,
      zyx_raw_reply: zyx_result.zyx_reply
    }, 'AI 提取完成');
  } catch (zyx_error) {
    console.error('[zyx][video] extract 失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `AI 提取失败：${zyx_error.message}`, 1);
  }
}

/**
 * 4. 定点提问（王牌功能）：只取当前时间前后 30 秒字幕作为上下文
 */
async function zyx_askAtPoint(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_cues = zyx_normalizeCues(zyx_body.cues || zyx_body.subtitles);
  const zyx_question = String(zyx_body.question || '').trim();
  const zyx_point = Number(zyx_body.seconds !== undefined ? zyx_body.seconds : zyx_body.time);
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  if (!zyx_question) {
    zyx_response.zyx_fail(zyx_res, '请输入问题', 400);
    return;
  }
  if (!Number.isFinite(zyx_point)) {
    zyx_response.zyx_fail(zyx_res, '缺少视频时间点 seconds', 400);
    return;
  }

  // 【核心工程点】上下文切片：前后各 30 秒，不把整部视频字幕丢给 LLM
  const zyx_window = 30;
  const zyx_slice = zyx_cues.filter(function zyx_inWindow(zyx_cue) {
    return zyx_cue.end >= zyx_point - zyx_window && zyx_cue.start <= zyx_point + zyx_window;
  });
  const zyx_context = zyx_slice.length > 0
    ? zyx_cuesToText(zyx_slice)
    : zyx_cuesToText(zyx_cues.slice(0, 5));

  console.log(`[zyx][video] 定点提问 时间点=${zyx_point}s 切片字幕=${zyx_slice.length}/${zyx_cues.length} 条`);

  const zyx_system = '你是视频学习助教。下面是一段从某个时间点前后各 30 秒切出来的课程字幕，每条带时间戳。' +
    '请只根据这段字幕回答用户问题，不要引用字幕之外的内容，也不要编造。' +
    '回答用中文、简洁分点，并在结尾注明依据的字幕时间。';
  try {
    const zyx_result = await zyx_callLlm([
      { role: 'system', content: zyx_system },
      { role: 'user', content: `【视频时间点】${zyx_formatTime(zyx_point)}\n【局部字幕】\n${zyx_context}\n\n【问题】${zyx_question}` }
    ], false);
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_result.zyx_reply,
      zyx_point: zyx_point,
      zyx_pointText: zyx_formatTime(zyx_point),
      zyx_context: zyx_context,
      zyx_contextCount: zyx_slice.length,
      zyx_model: zyx_result.zyx_model,
      zyx_usage: zyx_result.zyx_usage
    }, '定点回答成功');
  } catch (zyx_error) {
    console.error('[zyx][video] 定点提问失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `定点回答失败：${zyx_error.message}`, 1);
  }
}

/**
 * 5. 字幕关键词检索（加分彩蛋）
 */
function zyx_searchSubtitle(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_cues = zyx_normalizeCues(zyx_body.cues || zyx_body.subtitles);
  const zyx_keyword = String(zyx_body.keyword || '').trim();
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  if (!zyx_keyword) {
    zyx_response.zyx_fail(zyx_res, '请输入关键词', 400);
    return;
  }
  const zyx_hits = zyx_cues.filter(function zyx_matchOne(zyx_cue) {
    return zyx_cue.text.includes(zyx_keyword);
  }).slice(0, 50);
  zyx_response.zyx_success(zyx_res, {
    zyx_hits: zyx_hits,
    zyx_count: zyx_hits.length,
    zyx_keyword: zyx_keyword
  }, `找到 ${zyx_hits.length} 条匹配字幕`);
}

module.exports = {
  zyx_uploadSubtitle,
  zyx_demoSubtitles,
  zyx_extract,
  zyx_askAtPoint,
  zyx_searchSubtitle,
  // 导出给错题助手复用：同一套字幕解析能力，"视频分析"不用重复造轮子
  zyx_parseSubtitle,
  zyx_cuesToText
};
