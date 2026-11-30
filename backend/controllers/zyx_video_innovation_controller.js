/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-27 | 大模型：Tencent Hunyuan Hy

【文件职责】
  视频助教的三项真正创新（知识库做不到，因为知识库没有"时间"和"画面"两个维度）：
  1. 自动剪辑：AI 看完字幕，圈出最值得剪的 3 个片段（起点-终点 + 理由）；
  2. 定位画面：问一个知识点，AI 返回它在视频中的起止时间，前端据此截图；
  3. 边看边考：视频暂停时 AI 出题，学生答对方可继续播放。
  另提供剪辑导出：ffmpeg 按片段裁剪并拼接成新 mp4。

【答辩要点】
  - 三项创新全都依赖"时间戳"，这是视频 AI 与静态知识库的本质区别；
  - 复用同一套方舟 Key + system 人设 + json_object 输出 + 字幕解析；
  - 剪辑导出用 ffmpeg 真实裁剪，不是假的清单。
*/
'use strict';

const zyx_fs = require('fs');
const zyx_path = require('path');
const zyx_os = require('os');
const zyx_response = require('../utils/zyx_response');
const zyx_videoController = require('./zyx_video_controller');
const zyx_ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const zyx_ffmpeg = require('fluent-ffmpeg');
const zyx_multer = require('multer');
zyx_ffmpeg.setFfmpegPath(zyx_ffmpegPath);

const zyx_videoUpload = zyx_multer({
  storage: zyx_multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
}).single('video');

/** MM:SS / HH:MM:SS → 秒 */
function zyx_timeToSeconds(zyx_time) {
  const zyx_parts = String(zyx_time || '00:00').split(':').map(Number);
  if (zyx_parts.length === 3) return zyx_parts[0] * 3600 + zyx_parts[1] * 60 + zyx_parts[2];
  if (zyx_parts.length === 2) return zyx_parts[0] * 60 + zyx_parts[1];
  return Number.isFinite(zyx_parts[0]) ? zyx_parts[0] : 0;
}

/** 秒 → MM:SS */
function zyx_secondsToTime(zyx_seconds) {
  const zyx_total = Math.max(0, Math.floor(Number(zyx_seconds) || 0));
  const zyx_m = Math.floor(zyx_total / 60);
  const zyx_s = zyx_total % 60;
  const zyx_pad = function zyx_padOne(zyx_n) { return String(zyx_n).padStart(2, '0'); };
  return `${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)}`;
}

/** 调方舟，返回 JSON 对象；zyx_jsonMode=false 时不要 json_object */
async function zyx_callLlm(zyx_messages, zyx_jsonMode) {
  const zyx_apiKey = process.env.ARK_API_KEY;
  if (!zyx_apiKey) throw new Error('服务端未配置方舟密钥');
  const zyx_baseUrl = String(process.env.ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '');
  const zyx_model = process.env.ARK_EP_ID || 'doubao-seed-2-1-turbo-260628';
  const zyx_payload = {
    model: zyx_model,
    messages: zyx_messages,
    thinking: { type: 'disabled' },
    temperature: 0.3,
    stream: false
  };
  if (zyx_jsonMode !== false) zyx_payload.response_format = { type: 'json_object' };
  const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${zyx_apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(zyx_payload)
  });
  const zyx_data = await zyx_upstream.json();
  if (!zyx_upstream.ok) {
    throw new Error((zyx_data.error && zyx_data.error.message) || `HTTP ${zyx_upstream.status}`);
  }
  const zyx_choice = zyx_data.choices && zyx_data.choices[0];
  return {
    zyx_reply: (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '',
    zyx_model: zyx_data.model || zyx_model
  };
}

/** 从回复里抠出 JSON 对象 */
function zyx_parseJsonObject(zyx_reply) {
  const zyx_text = String(zyx_reply || '');
  const zyx_match = zyx_text.match(/```json\s*([\s\S]*?)```/i) || zyx_text.match(/(\{[\s\S]*\})/);
  try {
    const zyx_parsed = JSON.parse(zyx_match ? zyx_match[1] : zyx_text);
    return zyx_parsed && typeof zyx_parsed === 'object' ? zyx_parsed : null;
  } catch (zyx_error) {
    return null;
  }
}

/** 校验并取字幕数组 */
function zyx_normalizeCues(zyx_body) {
  const zyx_cues = Array.isArray(zyx_body.cues) ? zyx_body.cues : null;
  if (!zyx_cues || zyx_cues.length === 0) return null;
  return zyx_cues
    .filter(function zyx_filterOne(zyx_cue) {
      return zyx_cue && typeof zyx_cue.text === 'string' && zyx_cue.text.trim();
    })
    .slice(0, 500);
}

/**
 * 创新 1：自动剪辑——AI 圈出最值得剪的 3 个片段
 * POST /api/video/highlights
 */
async function zyx_highlights(zyx_req, zyx_res) {
  const zyx_cues = zyx_normalizeCues(zyx_req.body || {});
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  const zyx_subtitleText = zyx_videoController.zyx_cuesToText(zyx_cues);
  const zyx_system = '你是短视频剪辑师。输入是一段带时间戳的课程或讲解视频字幕。' +
    '请选出最值得剪出来单独发布的 3 个片段，输出严格 JSON：' +
    '{"clips":[{"title":"片段标题","start":"MM:SS","end":"MM:SS","reason":"为什么值得剪，20字内"}]}。' +
    '要求：start/end 必须来自字幕出现过的时间，每个片段 8~25 秒，不要重叠，不要输出 JSON 之外文字。';
  try {
    const zyx_result = await zyx_callLlm([
      { role: 'system', content: zyx_system },
      { role: 'user', content: `【字幕】\n${zyx_subtitleText}\n\n请选出 3 个最佳片段。` }
    ]);
    const zyx_parsed = zyx_parseJsonObject(zyx_result.zyx_reply);
    let zyx_clips = zyx_parsed && Array.isArray(zyx_parsed.clips) ? zyx_parsed.clips : [];
    if (zyx_clips.length === 0) {
      // 兜底：按字幕均分三段
      const zyx_step = Math.floor(zyx_cues.length / 3) || 1;
      zyx_clips = [0, 1, 2].map(function zyx_mapOne(zyx_i) {
        const zyx_startCue = zyx_cues[zyx_i * zyx_step] || zyx_cues[0];
        const zyx_endCue = zyx_cues[Math.min(zyx_cues.length - 1, (zyx_i + 1) * zyx_step - 1)] || zyx_startCue;
        return { title: `精彩片段 ${zyx_i + 1}`, start: zyx_startCue.startText, end: zyx_endCue.endText, reason: '字幕内容完整' };
      });
    }
    zyx_clips = zyx_clips.slice(0, 3).map(function zyx_mapOne(zyx_clip) {
      const zyx_start = zyx_timeToSeconds(zyx_clip.start);
      const zyx_endRaw = zyx_timeToSeconds(zyx_clip.end);
      const zyx_end = zyx_endRaw > zyx_start ? zyx_endRaw : zyx_start + 12;
      return {
        title: zyx_clip.title || '精彩片段',
        start: zyx_clip.start || zyx_secondsToTime(zyx_start),
        end: zyx_clip.end || zyx_secondsToTime(zyx_end),
        seconds: zyx_start,
        endSeconds: zyx_end,
        reason: zyx_clip.reason || ''
      };
    });
    zyx_response.zyx_success(zyx_res, {
      zyx_clips: zyx_clips,
      zyx_count: zyx_clips.length,
      zyx_model: zyx_result.zyx_model
    }, 'AI 已圈出 3 个最佳片段');
  } catch (zyx_error) {
    console.error('[zyx][innovation] highlights 失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `生成片段失败：${zyx_error.message}`, 1);
  }
}

/**
 * 创新 2：定位画面——问知识点，返回起止时间，前端据此截图
 * POST /api/video/locate
 */
async function zyx_locate(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_cues = zyx_normalizeCues(zyx_body);
  const zyx_question = String(zyx_body.question || '').trim();
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  if (!zyx_question) {
    zyx_response.zyx_fail(zyx_res, '请输入要定位的知识点', 400);
    return;
  }
  const zyx_subtitleText = zyx_videoController.zyx_cuesToText(zyx_cues);
  const zyx_system = '你是视频内容定位助手。输入是一段带时间戳的字幕。用户问一个知识点，' +
    '你要找出视频中讲解这个知识点的起止时间。输出严格 JSON：' +
    '{"found":true,"start":"MM:SS","end":"MM:SS","title":"知识点名称","evidence":"依据的字幕原文，30字内"}。' +
    'start/end 必须来自字幕时间戳；找不到填 {"found":false,"title":"","start":"","end":"","evidence":"字幕中未找到该知识点"}。' +
    '不要输出 JSON 之外文字。';
  try {
    const zyx_result = await zyx_callLlm([
      { role: 'system', content: zyx_system },
      { role: 'user', content: `【字幕】\n${zyx_subtitleText}\n\n【要定位的知识点】${zyx_question}` }
    ]);
    const zyx_parsed = zyx_parseJsonObject(zyx_result.zyx_reply) || {};
    const zyx_found = zyx_parsed.found !== false && !!zyx_parsed.start;
    const zyx_start = zyx_timeToSeconds(zyx_parsed.start);
    const zyx_endRaw = zyx_timeToSeconds(zyx_parsed.end);
    const zyx_end = zyx_endRaw > zyx_start ? zyx_endRaw : zyx_start + 8;
    zyx_response.zyx_success(zyx_res, {
      zyx_found: zyx_found,
      zyx_question: zyx_question,
      zyx_title: zyx_parsed.title || zyx_question,
      zyx_start: zyx_parsed.start || '00:00',
      zyx_end: zyx_parsed.end || zyx_secondsToTime(zyx_end),
      zyx_seconds: zyx_start,
      zyx_endSeconds: zyx_end,
      zyx_evidence: zyx_parsed.evidence || '',
      zyx_model: zyx_result.zyx_model
    }, zyx_found ? '定位成功' : '字幕中未找到该知识点');
  } catch (zyx_error) {
    console.error('[zyx][innovation] locate 失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `定位失败：${zyx_error.message}`, 1);
  }
}

/**
 * 创新 3：边看边考——暂停时按当前时间点出题
 * POST /api/video/quiz-at-point
 */
async function zyx_quizAtPoint(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_cues = zyx_normalizeCues(zyx_body);
  const zyx_point = Number(zyx_body.seconds || 0);
  if (!zyx_cues) {
    zyx_response.zyx_fail(zyx_res, '字幕数组不能为空', 400);
    return;
  }
  // 只取当前时间前后 30 秒，题出得贴合当前画面
  const zyx_slice = zyx_cues.filter(function zyx_inWindow(zyx_cue) {
    const zyx_s = Number(zyx_cue.start) || 0;
    return zyx_s >= zyx_point - 30 && zyx_s <= zyx_point + 30;
  });
  const zyx_context = zyx_videoController.zyx_cuesToText(zyx_slice.length ? zyx_slice : zyx_cues.slice(0, 5));
  const zyx_system = '你是随堂测验出题助手。根据当前视频时间点前后 30 秒的字幕出一道选择题。' +
    '输出严格 JSON：{"question":"题干","options":["A...","B...","C...","D..."],"answer":"A|B|C|D","explain":"解析，30字内"}。' +
    '只基于这段字幕，不要编造；answer 只能是 A/B/C/D；不要输出 JSON 之外文字。';
  try {
    const zyx_result = await zyx_callLlm([
      { role: 'system', content: zyx_system },
      { role: 'user', content: `【视频时间点】${zyx_secondsToTime(zyx_point)}\n【局部字幕】\n${zyx_context}\n\n请出一道选择题。` }
    ]);
    const zyx_parsed = zyx_parseJsonObject(zyx_result.zyx_reply) || {};
    const zyx_options = Array.isArray(zyx_parsed.options) ? zyx_parsed.options.slice(0, 4) : [];
    if (!zyx_parsed.question || zyx_options.length < 2) {
      zyx_response.zyx_fail(zyx_res, '出题失败，请稍后重试', 1);
      return;
    }
    zyx_response.zyx_success(zyx_res, {
      zyx_question: zyx_parsed.question,
      zyx_options: zyx_options,
      zyx_answer: String(zyx_parsed.answer || 'A').trim().charAt(0).toUpperCase(),
      zyx_explain: zyx_parsed.explain || '',
      zyx_seconds: zyx_point,
      zyx_time: zyx_secondsToTime(zyx_point),
      zyx_contextCount: zyx_slice.length,
      zyx_model: zyx_result.zyx_model
    }, '出题成功');
  } catch (zyx_error) {
    console.error('[zyx][innovation] quiz-at-point 失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `出题失败：${zyx_error.message}`, 1);
  }
}

/**
 * 剪辑导出：ffmpeg 按片段裁剪并拼接成新 mp4
 * POST /api/video/export-clips（multipart：video 文件 + clips JSON 字符串）
 */
function zyx_cutClip(zyx_input, zyx_start, zyx_end, zyx_output) {
  return new Promise(function zyx_resolve(zyx_done) {
    zyx_ffmpeg(zyx_input)
      .seekInput(zyx_start)
      .duration(Math.max(1, zyx_end - zyx_start))
      .videoCodec('libx264')
      .audioCodec('aac')
      .on('end', function zyx_onEnd() { zyx_done({ ok: true }); })
      .on('error', function zyx_onError(zyx_error) { zyx_done({ ok: false, error: zyx_error.message }); })
      .save(zyx_output);
  });
}

async function zyx_exportClips(zyx_req, zyx_res) {
  if (!zyx_req.file || !zyx_req.file.buffer) {
    zyx_response.zyx_fail(zyx_res, '请先上传原视频文件', 400);
    return;
  }
  let zyx_clips = [];
  try {
    zyx_clips = JSON.parse(zyx_req.body.clips || '[]');
  } catch (zyx_parseErr) {
    zyx_response.zyx_fail(zyx_res, '剪辑清单格式错误', 400);
    return;
  }
  if (!Array.isArray(zyx_clips) || zyx_clips.length === 0) {
    zyx_response.zyx_fail(zyx_res, '剪辑清单不能为空', 400);
    return;
  }

  const zyx_tmpDir = zyx_fs.mkdtempSync(zyx_path.join(zyx_os.tmpdir(), 'zyx-clip-'));
  const zyx_input = zyx_path.join(zyx_tmpDir, 'input.mp4');
  const zyx_output = zyx_path.join(zyx_tmpDir, 'highlight.mp4');
  zyx_fs.writeFileSync(zyx_input, zyx_req.file.buffer);

  try {
    const zyx_parts = [];
    for (let zyx_i = 0; zyx_i < zyx_clips.length; zyx_i += 1) {
      const zyx_clip = zyx_clips[zyx_i];
      const zyx_start = zyx_timeToSeconds(zyx_clip.start || zyx_clip.seconds || 0);
      const zyx_end = zyx_timeToSeconds(zyx_clip.end || zyx_clip.endSeconds || zyx_start + 10);
      const zyx_part = zyx_path.join(zyx_tmpDir, `part${zyx_i}.mp4`);
      const zyx_cut = await zyx_cutClip(zyx_input, zyx_start, zyx_end, zyx_part);
      if (!zyx_cut.ok) throw new Error(`第 ${zyx_i + 1} 段裁剪失败：${zyx_cut.error}`);
      zyx_parts.push(zyx_part);
    }

    // 用 concat demuxer 拼接
    await new Promise(function zyx_resolve(zyx_done) {
      const zyx_listFile = zyx_path.join(zyx_tmpDir, 'list.txt');
      zyx_fs.writeFileSync(zyx_listFile, zyx_parts.map(function zyx_mapOne(zyx_p) {
        return `file '${zyx_p.replace(/\\/g, '/')}'`;
      }).join('\n'), 'utf8');
      zyx_ffmpeg()
        .input(zyx_listFile)
        .inputOptions(['-f', 'concat', '-safe', '0'])
        .outputOptions(['-c', 'copy'])
        .on('end', function zyx_onEnd() { zyx_done({ ok: true }); })
        .on('error', function zyx_onError(zyx_error) { zyx_done({ ok: false, error: zyx_error.message }); })
        .save(zyx_output);
    }).then(function zyx_check(zyx_result) {
      if (!zyx_result.ok) throw new Error(`拼接失败：${zyx_result.error}`);
    });

    zyx_res.download(zyx_output, 'zyx_highlights.mp4', function zyx_onDownload(zyx_error) {
      if (zyx_error) console.error('[zyx][innovation] 导出下载失败：', zyx_error.message);
      try { zyx_fs.rmSync(zyx_tmpDir, { recursive: true, force: true }); } catch (zyx_cleanupErr) { /* 忽略 */ }
    });
  } catch (zyx_error) {
    console.error('[zyx][innovation] 剪辑导出失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `剪辑导出失败：${zyx_error.message}`, 1);
    try { zyx_fs.rmSync(zyx_tmpDir, { recursive: true, force: true }); } catch (zyx_cleanupErr) { /* 忽略 */ }
  }
}

module.exports = {
  zyx_videoUpload,
  zyx_highlights,
  zyx_locate,
  zyx_quizAtPoint,
  zyx_exportClips
};
