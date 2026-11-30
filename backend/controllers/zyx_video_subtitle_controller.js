/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  「上传视频自动生成字幕」控制器，对应路由 POST /api/video/auto-subtitle。
  前端上传视频文件 → 后端用 ffmpeg 抽 16kHz 单声道 WAV → 按时间切片
  → 逐片调用已有 ASR（七牛 qwen3.8-omni-flash）转文字 → 拼成带时间戳的字幕数组。

【为什么这样设计】
  - 现在有了 @ffmpeg-installer/ffmpeg 自带的二进制，不再依赖系统安装 ffmpeg；
  - ASR 接口只接受 data:audio/...;base64，所以切片后读成 base64 再调用；
  - 切片（默认 10 秒）让每段字幕有明确时间锚点，前端点击字幕可跳回视频；
  - 这是"我给你视频，你就给我字幕"的完整闭环。

【答辩要点】
  - ffprobe 读时长 → ffmpeg 转 wav → 分段 → ASR → 组装 SRT 结构；
  - 复用已有 /api/speech_recognize 的 ASR 能力，不重复接第三方；
  - 临时文件用完即删，不污染项目目录。
*/
'use strict';

const zyx_fs = require('fs');
const zyx_path = require('path');
const zyx_os = require('os');
const zyx_response = require('../utils/zyx_response');
const zyx_ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
const zyx_ffmpeg = require('fluent-ffmpeg');
const zyx_multer = require('multer');
zyx_ffmpeg.setFfmpegPath(zyx_ffmpegPath);

// 视频文件上传中间件：内存存储，上限 100MB，字段名 video
const zyx_videoUpload = zyx_multer({
  storage: zyx_multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
}).single('video');

/**
 * 秒数 → MM:SS（或 HH:MM:SS）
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
 * 用 ffmpeg 把视频转成 16kHz 单声道 WAV
 */
function zyx_extractAudio(zyx_inputPath, zyx_outputPath) {
  return new Promise(function zyx_resolve(zyx_done) {
    zyx_ffmpeg(zyx_inputPath)
      .noVideo()
      .audioCodec('pcm_s16le')
      .audioChannels(1)
      .audioFrequency(16000)
      .format('wav')
      .on('end', function zyx_onEnd() { zyx_done({ ok: true }); })
      .on('error', function zyx_onError(zyx_error) { zyx_done({ ok: false, error: zyx_error.message }); })
      .save(zyx_outputPath);
  });
}

/**
 * 用 ffmpeg 从 WAV 中切出 [start, start+duration] 一段，输出 16kHz 单声道 WAV
 */
function zyx_cutAudio(zyx_wavPath, zyx_start, zyx_duration, zyx_outputPath) {
  return new Promise(function zyx_resolve(zyx_done) {
    zyx_ffmpeg(zyx_wavPath)
      .seekInput(zyx_start)
      .duration(zyx_duration)
      .audioCodec('pcm_s16le')
      .audioChannels(1)
      .audioFrequency(16000)
      .format('wav')
      .on('end', function zyx_onEnd() { zyx_done({ ok: true }); })
      .on('error', function zyx_onError(zyx_error) { zyx_done({ ok: false, error: zyx_error.message }); })
      .save(zyx_outputPath);
  });
}

/**
 * 读取视频时长：优先用 ffprobe，不可用则用 ffmpeg -i 输出解析 Duration
 */
function zyx_probeDuration(zyx_inputPath) {
  return new Promise(function zyx_resolve(zyx_done) {
    zyx_ffmpeg.ffprobe(zyx_inputPath, function zyx_onProbe(zyx_error, zyx_metadata) {
      if (!zyx_error && zyx_metadata && zyx_metadata.format) {
        zyx_done(Number(zyx_metadata.format.duration) || 0);
        return;
      }
      // 回退：用 ffmpeg -i 打印的元数据解析 Duration: HH:MM:SS.ss
      try {
        const zyx_cp = require('child_process');
        let zyx_out = '';
        try {
          zyx_out = zyx_cp.execFileSync(zyx_ffmpegPath, ['-i', zyx_inputPath], { encoding: 'utf8' });
        } catch (zyx_execErr) {
          // ffmpeg -i 无输出文件时会以非 0 退出，但 stderr 里带 Duration 信息
          zyx_out = (zyx_execErr.stderr && zyx_execErr.stderr.toString()) || '';
        }
        const zyx_match = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(zyx_out);
        if (zyx_match) {
          zyx_done(Number(zyx_match[1]) * 3600 + Number(zyx_match[2]) * 60 + Number(zyx_match[3]));
          return;
        }
      } catch (zyx_parseErr) {
        console.warn('[zyx][auto-subtitle] ffprobe 时长解析回退失败：', zyx_parseErr.message);
      }
      zyx_done(0);
    });
  });
}

/**
 * 把切片 WAV 读成 data:audio/wav;base64,...
 */
function zyx_wavToDataUrl(zyx_filePath) {
  const zyx_buf = zyx_fs.readFileSync(zyx_filePath);
  return `data:audio/wav;base64,${zyx_buf.toString('base64')}`;
}

/**
 * 调已有 ASR 能力把一段音频转成文字
 */
async function zyx_asrText(zyx_dataUrl) {
  const zyx_key = process.env.QINIU_API_KEY;
  if (!zyx_key) {
    throw new Error('服务端未配置七牛密钥（QINIU_API_KEY）');
  }
  const zyx_base = (process.env.QINIU_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/+$/, '');
  const zyx_model = process.env.QINIU_ASR_MODEL || 'qwen/qwen3.8-omni-flash';
  const zyx_upstream = await fetch(`${zyx_base}/chat/completions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${zyx_key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: zyx_model,
      messages: [{
        role: 'user',
        content: [
          { type: 'input_audio', input_audio: { data: zyx_dataUrl, format: 'wav' } },
          { type: 'text', text: '请逐字转写这段中文语音，只输出转写文字，不要解释、不要补充。' }
        ]
      }],
      stream: false,
      temperature: 0.1
    })
  });
  const zyx_raw = await zyx_upstream.text();
  let zyx_data;
  try {
    zyx_data = JSON.parse(zyx_raw);
  } catch (zyx_parseErr) {
    throw new Error(`ASR 上游返回非 JSON：${zyx_raw.slice(0, 120)}`);
  }
  if (!zyx_upstream.ok) {
    throw new Error((zyx_data.error && zyx_data.error.message) || `HTTP ${zyx_upstream.status}`);
  }
  const zyx_choice = zyx_data.choices && zyx_data.choices[0];
  return String((zyx_choice && zyx_choice.message && zyx_choice.message.content) || '')
    .replace(/^\s*转写结果\s*[:：]\s*/, '')
    .replace(/^[“"']/, '')
    .replace(/[”"']$/, '')
    .trim();
}

/**
 * 核心处理：视频文件 → 自动字幕
 * POST /api/video/auto-subtitle（multipart/form-data，字段名 video）
 */
async function zyx_autoSubtitle(zyx_req, zyx_res) {
  if (!zyx_req.file || !zyx_req.file.buffer) {
    zyx_response.zyx_fail(zyx_res, '请先上传视频文件（字段名 video）', 400);
    return;
  }

  const zyx_tmpDir = zyx_fs.mkdtempSync(zyx_path.join(zyx_os.tmpdir(), 'zyx-vsub-'));
  const zyx_videoPath = zyx_path.join(zyx_tmpDir, `input${zyx_path.extname(zyx_req.file.originalname || '') || '.mp4'}`);
  const zyx_wavPath = zyx_path.join(zyx_tmpDir, 'audio.wav');

  try {
    zyx_fs.writeFileSync(zyx_videoPath, zyx_req.file.buffer);
    console.log(`[zyx][auto-subtitle] 视频已落盘 ${zyx_req.file.buffer.length} 字节，开始抽音轨`);

    const zyx_audioResult = await zyx_extractAudio(zyx_videoPath, zyx_wavPath);
    if (!zyx_audioResult.ok) {
      throw new Error(`抽音轨失败：${zyx_audioResult.error}`);
    }

    const zyx_duration = await zyx_probeDuration(zyx_videoPath);
    const zyx_sliceSec = Math.min(30, Math.max(6, Number(zyx_req.body && zyx_req.body.slice) || 10));
    const zyx_total = zyx_duration > 0 ? Math.ceil(zyx_duration / zyx_sliceSec) : 1;
    const zyx_cues = [];

    for (let zyx_i = 0; zyx_i < zyx_total; zyx_i += 1) {
      const zyx_start = zyx_i * zyx_sliceSec;
      const zyx_segDur = Math.min(zyx_sliceSec, zyx_duration > 0 ? zyx_duration - zyx_start : zyx_sliceSec);
      if (zyx_segDur <= 0.5) {
        break;
      }
      const zyx_segPath = zyx_path.join(zyx_tmpDir, `seg${zyx_i}.wav`);
      const zyx_cut = await zyx_cutAudio(zyx_wavPath, zyx_start, zyx_segDur, zyx_segPath);
      if (!zyx_cut.ok) {
        console.warn(`[zyx][auto-subtitle] 第 ${zyx_i + 1} 段切片失败：${zyx_cut.error}`);
        continue;
      }
      try {
        const zyx_text = await zyx_asrText(zyx_wavToDataUrl(zyx_segPath));
        if (zyx_text) {
          zyx_cues.push({
            start: zyx_start,
            end: Math.min(zyx_duration || zyx_start + zyx_segDur, zyx_start + zyx_segDur),
            startText: zyx_formatTime(zyx_start),
            endText: zyx_formatTime(zyx_start + zyx_segDur),
            text: zyx_text
          });
        }
      } catch (zyx_asrError) {
        console.warn(`[zyx][auto-subtitle] 第 ${zyx_i + 1} 段转写失败：${zyx_asrError.message}`);
      }
    }

    if (zyx_cues.length === 0) {
      zyx_response.zyx_fail(zyx_res, '没有识别到语音，请确认视频里有人声且清晰', 1);
      return;
    }

    console.log(`[zyx][auto-subtitle] 完成，共 ${zyx_cues.length} 条字幕`);
    zyx_response.zyx_success(zyx_res, {
      zyx_cues: zyx_cues,
      zyx_count: zyx_cues.length,
      zyx_duration: zyx_duration,
      zyx_slice: zyx_sliceSec,
      zyx_model: process.env.QINIU_ASR_MODEL || 'qwen/qwen3.8-omni-flash',
      zyx_title: zyx_req.file.originalname || '上传的视频'
    }, `自动生成 ${zyx_cues.length} 条字幕`);
  } catch (zyx_error) {
    console.error('[zyx][auto-subtitle] 处理失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `视频转字幕失败：${zyx_error.message}`, 1);
  } finally {
    // 临时文件用完即删
    try {
      zyx_fs.rmSync(zyx_tmpDir, { recursive: true, force: true });
    } catch (zyx_cleanupErr) {
      console.warn('[zyx][auto-subtitle] 临时文件清理失败：', zyx_cleanupErr.message);
    }
  }
}

module.exports = { zyx_videoUpload, zyx_autoSubtitle };
