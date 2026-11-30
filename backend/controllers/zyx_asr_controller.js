/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-24 | 大模型：deepseek-flash
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

// 解析 data:audio/<subtype>;base64,xxxx，返回 Buffer、扩展名、MIME 与七牛要求的 format。
// 前端会把录音统一转成 16kHz 单声道 WAV，这里仍兼容 mp3/m4a/ogg/webm 等格式。
function zyx_parseAudioDataUrl(zyx_dataUrl) {
  const zyx_match = /^data:audio\/([a-z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/i.exec(zyx_dataUrl);
  if (!zyx_match) {
    return null;
  }
  const zyx_subtype = zyx_match[1].toLowerCase();
  const zyx_extMap = {
    'wav': 'wav', 'wave': 'wav', 'x-wav': 'wav',
    'mpeg': 'mp3', 'mp3': 'mp3', 'x-mpeg': 'mp3',
    'mp4': 'm4a', 'x-m4a': 'm4a', 'm4a': 'm4a', 'aac': 'aac',
    'flac': 'flac', 'x-flac': 'flac',
    'ogg': 'ogg', 'oga': 'ogg',
    'webm': 'webm', 'weba': 'webm',
    'opus': 'ogg'
  };
  // 七牛 input_audio.format 字段使用的格式名
  const zyx_formatMap = {
    'wav': 'wav', 'mp3': 'mp3', 'm4a': 'mp4', 'aac': 'aac',
    'flac': 'flac', 'ogg': 'ogg', 'webm': 'webm'
  };
  const zyx_ext = zyx_extMap[zyx_subtype] || 'wav';
  const zyx_buffer = Buffer.from(zyx_match[2], 'base64');
  return {
    zyx_buffer,
    zyx_ext,
    zyx_format: zyx_formatMap[zyx_ext] || 'wav',
    zyx_subtype
  };
}

async function zyx_speechToText(zyx_req, zyx_res) {
  const zyx_audio = zyx_req.body && (zyx_req.body.audio_base64 || zyx_req.body.zyx_audio_base64);
  if (typeof zyx_audio !== 'string' || !zyx_audio.startsWith('data:audio/')) {
    zyx_response.zyx_fail(zyx_res, '请上传有效音频（data:audio/...;base64,...）', 400);
    return;
  }

  const zyx_parsed = zyx_parseAudioDataUrl(zyx_audio);
  if (!zyx_parsed || !zyx_parsed.zyx_buffer || zyx_parsed.zyx_buffer.length === 0) {
    zyx_response.zyx_fail(zyx_res, '音频内容为空或 base64 解码失败', 400);
    return;
  }

  const zyx_key = process.env.QINIU_API_KEY;
  if (!zyx_key) {
    zyx_response.zyx_fail(zyx_res, '七牛密钥未配置，请检查 backend/.env', 500);
    return;
  }

  const zyx_base = (process.env.QINIU_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/+$/, '');
  const zyx_model = process.env.QINIU_ASR_MODEL || 'qwen/qwen3.8-omni-flash';

  // 调试：把最近一次收到的音频落盘，便于人工核验录音里是否真的有声音
  try {
    const zyx_fs = require('fs');
    const zyx_path = require('path');
    const zyx_debugDir = zyx_path.join(__dirname, '..', 'debug_audio');
    if (!zyx_fs.existsSync(zyx_debugDir)) { zyx_fs.mkdirSync(zyx_debugDir, { recursive: true }); }
    const zyx_debugFile = zyx_path.join(zyx_debugDir, `latest.${zyx_parsed.zyx_ext}`);
    zyx_fs.writeFileSync(zyx_debugFile, zyx_parsed.zyx_buffer);
    console.log(`[zyx][ASR][DEBUG] saved ${zyx_parsed.zyx_buffer.length} bytes to debug_audio/latest.${zyx_parsed.zyx_ext}`);
  } catch (zyx_dbgErr) {
    console.warn('[zyx][ASR][DEBUG] 保存调试音频失败：', zyx_dbgErr.message);
  }

  // 七牛走 OpenAI 兼容的 chat/completions，消息 content 里用 input_audio 传音频，
  // 再用一段文字提示要求模型只输出逐字转写结果。
  const zyx_body = {
    model: zyx_model,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'input_audio',
            input_audio: {
              data: zyx_audio,
              format: zyx_parsed.zyx_format
            }
          },
          {
            type: 'text',
            text: '请逐字转写这段音频中的语音，只输出转写文字，不要解释、不要补充。'
          }
        ]
      }
    ],
    stream: false,
    temperature: 0.1
  };

  console.log('[zyx][ASR] ===== 发送给七牛的数据 START =====');
  console.log(JSON.stringify({
    zyx_url: `${zyx_base}/chat/completions`,
    zyx_model: zyx_model,
    zyx_format: zyx_parsed.zyx_format,
    zyx_bytes: zyx_parsed.zyx_buffer.length
  }, null, 2));
  console.log('[zyx][ASR] ===== 发送给七牛的数据 END =====');

  try {
    const zyx_upstream = await fetch(`${zyx_base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(zyx_body)
    });

    const zyx_rawText = await zyx_upstream.text();
    let zyx_data;
    try {
      zyx_data = JSON.parse(zyx_rawText);
    } catch (zyx_parseErr) {
      console.error('[zyx][ASR] 上游返回非 JSON 内容（前 500 字）：', zyx_rawText.slice(0, 500));
      throw new Error(`上游返回非 JSON（HTTP ${zyx_upstream.status}）：${zyx_rawText.slice(0, 200)}`);
    }
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message
        ? zyx_data.error.message
        : (zyx_data.message || `HTTP ${zyx_upstream.status}`);
      throw new Error(zyx_errorMsg);
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_rawContent = zyx_choice && zyx_choice.message ? (zyx_choice.message.content || '') : '';
    // 去掉模型偶尔加上的成对引号与“转写结果：”前缀
    const zyx_text = String(zyx_rawContent)
      .replace(/^\s*转写结果\s*[:：]\s*/, '')
      .replace(/^[“"']/, '')
      .replace(/[”"']$/, '')
      .trim();

    console.log('[zyx][ASR] ===== 接收自七牛的数据 START =====');
    console.log(JSON.stringify({
      zyx_model: zyx_model,
      zyx_text: zyx_text,
      zyx_raw: zyx_data
    }, null, 2));
    console.log('[zyx][ASR] ===== 接收自七牛的数据 END =====');

    zyx_response.zyx_success(zyx_res, {
      zyx_text: zyx_text,
      zyx_model: zyx_model,
      zyx_format: zyx_parsed.zyx_format,
      zyx_raw: zyx_data
    }, '语音识别成功');
  } catch (zyx_error) {
    console.error('[zyx] 语音识别失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `语音识别失败：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_speechToText };
