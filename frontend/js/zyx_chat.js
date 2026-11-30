/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Kimi-K3.1-Pro
*/
'use strict';

(function zyx_initChatPage() {
  const zyx_providerSelect = document.getElementById('zyx_chat_provider');
  const zyx_modelLabel = document.getElementById('zyx_chat_model');
  const zyx_statusLabel = document.getElementById('zyx_chat_status');
  const zyx_serviceLabel = document.getElementById('zyx_chat_service');
  const zyx_messagesBox = document.getElementById('zyx_chat_messages');
  const zyx_tip = document.getElementById('zyx_chat_tip');
  const zyx_input = document.getElementById('zyx_chat_input');
  const zyx_count = document.getElementById('zyx_chat_count');
  const zyx_form = document.getElementById('zyx_chat_form');
  const zyx_sendBtn = document.getElementById('zyx_chat_send');
  const zyx_kbBtn = document.getElementById('zyx_chat_kb_mode');
  const zyx_serviceBtn = document.getElementById('zyx_chat_service_btn');
  const zyx_streamBtn = document.getElementById('zyx_chat_stream');
  const zyx_clearBtn = document.getElementById('zyx_chat_clear');
  const zyx_quickButtons = document.querySelectorAll('.zyx_chat_quick_item');
  const zyx_speechBtn = document.getElementById('zyx_chat_speech');
  const zyx_audioFile = document.getElementById('zyx_chat_audio_file');
  const zyx_speechLocalBtn = document.getElementById('zyx_chat_speech_local');
  const zyx_micSelect = document.getElementById('zyx_chat_mic');

  if (!zyx_providerSelect || !zyx_messagesBox || !zyx_form) {
    return;
  }

  let zyx_providers = [];
  let zyx_messages = [];
  let zyx_kbMode = false;
  let zyx_streamMode = true;
  let zyx_loading = false;
  let zyx_mediaRecorder = null;
  let zyx_audioChunks = [];
  let zyx_recording = false;
  let zyx_localRecognition = null;
  let zyx_localListening = false;
  const zyx_micKey = 'zyx_chat_mic';

  function zyx_getTime() {
    return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }

  function zyx_setTip(zyx_text, zyx_type) {
    zyx_tip.textContent = zyx_text;
    zyx_tip.className = `zyx_chat_tip zyx_chat_tip--${zyx_type || 'info'}`;
  }

  function zyx_addMessage(zyx_role, zyx_content) {
    const zyx_row = document.createElement('div');
    zyx_row.className = `zyx_chat_message zyx_chat_message--${zyx_role}`;

    const zyx_label = document.createElement('div');
    zyx_label.className = 'zyx_chat_label';
    zyx_label.textContent = zyx_role === 'user' ? '我' : zyx_role === 'system' ? '系' : 'AI';

    const zyx_wrap = document.createElement('div');
    zyx_wrap.className = 'zyx_chat_bubble_wrap';

    const zyx_name = document.createElement('span');
    zyx_name.className = 'zyx_chat_msg_name';
    zyx_name.textContent = zyx_role === 'user' ? '你' : zyx_role === 'system' ? '系统提示' : 'AI 助手';

    const zyx_time = document.createElement('span');
    zyx_time.className = 'zyx_chat_msg_time';
    zyx_time.textContent = zyx_getTime();

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_chat_msg_meta';
    zyx_meta.append(zyx_name, zyx_time);

    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    zyx_bubble.textContent = zyx_content;

    zyx_wrap.append(zyx_meta, zyx_bubble);
    zyx_row.append(zyx_label, zyx_wrap);
    zyx_messagesBox.appendChild(zyx_row);
    zyx_messagesBox.scrollTop = zyx_messagesBox.scrollHeight;
    return zyx_bubble;
  }

  function zyx_currentName() {
    const zyx_value = zyx_providerSelect.value;
    if (zyx_value === 'qiniu') {
      return '七牛';
    }
    if (zyx_value === 'ark') {
      return '火山方舟';
    }
    return '硅基流动';
  }

  function zyx_currentModel() {
    const zyx_found = zyx_providers.find(function zyx_match(zyx_provider) {
      return zyx_provider.zyx_id === zyx_providerSelect.value;
    });
    return zyx_found ? zyx_found.zyx_model : '加载中...';
  }

  function zyx_resetChat() {
    zyx_messages = [];
    zyx_messagesBox.replaceChildren();
    const zyx_name = zyx_currentName();
    const zyx_model = zyx_currentModel();
    zyx_addMessage('assistant', `你好！当前使用的是${zyx_name}（${zyx_model}）。有什么我可以帮你的吗？`);
    zyx_statusLabel.textContent = `已连接${zyx_name}，对话已开启`;
    zyx_serviceLabel.textContent = `服务侧：${zyx_name}`;
    zyx_setTip('', 'info');
  }

  async function zyx_loadProviders() {
    try {
      const zyx_response = await fetch('/api/llm_providers');
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 提供方响应：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_providers = zyx_result.data.zyx_list;
        zyx_modelLabel.textContent = zyx_currentModel();
        zyx_resetChat();
      } else {
        throw new Error(zyx_result.msg);
      }
    } catch (zyx_error) {
      console.error('[zyx] 提供方加载失败：', zyx_error);
      zyx_modelLabel.textContent = '模型加载失败';
      zyx_statusLabel.textContent = '连接失败，请检查后端服务';
      zyx_addMessage('system', '模型列表加载失败，请确认后端服务已启动后刷新页面。');
    }
  }

  function zyx_updateCount() {
    zyx_count.textContent = `${zyx_input.value.length} / 2000`;
  }

  function zyx_toggleKbMode() {
    zyx_kbMode = !zyx_kbMode;
    zyx_kbBtn.classList.toggle('zyx_chat_mode_btn--active', zyx_kbMode);
    zyx_input.placeholder = zyx_kbMode ? '输入知识库问题（依据已上传文档回答）...' : '输入你的问题...';
    zyx_setTip(zyx_kbMode ? '知识库问答模式已开启' : '普通对话模式已开启', 'success');
    zyx_addMessage('system', zyx_kbMode
      ? '已切换到知识库问答模式，回答将依据已上传的文档片段。'
      : '已切换到普通对话模式，继续多轮对话。');
  }

  function zyx_sendMessage(zyx_event) {
    if (zyx_event) {
      zyx_event.preventDefault();
    }
    const zyx_text = zyx_input.value.trim();
    if (!zyx_text || zyx_loading) {
      return;
    }

    zyx_input.value = '';
    zyx_updateCount();
    zyx_addMessage('user', zyx_text);
    zyx_loading = true;
    zyx_sendBtn.disabled = true;
    zyx_statusLabel.textContent = '正在思考…';
    zyx_setTip('正在思考…', 'info');

    if (zyx_kbMode) {
      zyx_sendKnowledge(zyx_text);
      return;
    }

    zyx_messages.push({ role: 'user', content: zyx_text });
    if (zyx_streamMode) {
      zyx_sendStream();
    } else {
      zyx_sendNormal();
    }
  }

  async function zyx_sendKnowledge(zyx_text) {
    const zyx_body = { question: zyx_text, provider: zyx_providerSelect.value };
    console.log('[zyx] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify(zyx_body, null, 2));
    console.log('[zyx] ===== 发送给大模型的数据 END =====');
    try {
      const zyx_response = await fetch('/api/knowledge_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx] ===== 接收自大模型的数据 END =====');
      if (zyx_result.code === 0) {
        zyx_addMessage('assistant', zyx_result.data.zyx_reply || '');
        zyx_statusLabel.textContent = `已连接${zyx_currentName()}，对话已开启`;
        zyx_setTip('', 'info');
      } else {
        zyx_addMessage('system', `请求失败：${zyx_result.msg}`);
        zyx_statusLabel.textContent = '请求失败，请检查服务配置';
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 请求异常：', zyx_error);
      zyx_addMessage('system', '请求失败：无法连接后端服务');
      zyx_statusLabel.textContent = '连接失败';
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
    }
  }

  async function zyx_sendNormal() {
    const zyx_body = { provider: zyx_providerSelect.value, messages: zyx_messages };
    console.log('[zyx] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify(zyx_body, null, 2));
    console.log('[zyx] ===== 发送给大模型的数据 END =====');
    try {
      const zyx_response = await fetch('/api/llm_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx] ===== 接收自大模型的数据 END =====');
      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addMessage('assistant', zyx_reply);
        zyx_messages.push({ role: 'assistant', content: zyx_reply });
        zyx_statusLabel.textContent = `已连接${zyx_currentName()}，对话已开启`;
        zyx_setTip('', 'info');
      } else {
        zyx_addMessage('system', `请求失败：${zyx_result.msg}`);
        zyx_statusLabel.textContent = '请求失败，请检查服务配置';
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 请求异常：', zyx_error);
      zyx_addMessage('system', '请求失败：无法连接后端服务');
      zyx_statusLabel.textContent = '连接失败';
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
    }
  }

  async function zyx_sendStream() {
    const zyx_body = { provider: zyx_providerSelect.value, messages: zyx_messages };
    console.log('[zyx] ===== 发送给大模型的数据（流式）START =====');
    console.log(JSON.stringify(zyx_body, null, 2));
    console.log('[zyx] ===== 发送给大模型的数据（流式）END =====');

    const zyx_bubble = zyx_addMessage('assistant', '');
    let zyx_fullText = '';

    try {
      const zyx_response = await fetch('/api/llm_stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });

      if (!zyx_response.ok) {
        throw new Error(`HTTP ${zyx_response.status}`);
      }

      const zyx_reader = zyx_response.body.getReader();
      const zyx_decoder = new TextDecoder('utf-8');
      let zyx_buffer = '';

      while (true) {
        const zyx_part = await zyx_reader.read();
        if (zyx_part.done) {
          break;
        }
        zyx_buffer += zyx_decoder.decode(zyx_part.value, { stream: true });

        const zyx_lines = zyx_buffer.split('\n');
        zyx_buffer = zyx_lines.pop() || '';

        for (const zyx_line of zyx_lines) {
          const zyx_trimmed = zyx_line.trim();
          if (!zyx_trimmed.startsWith('data:')) {
            continue;
          }
          const zyx_payload = zyx_trimmed.slice(5).trim();
          if (zyx_payload === '[DONE]') {
            continue;
          }
          let zyx_json;
          try {
            zyx_json = JSON.parse(zyx_payload);
          } catch (zyx_parseErr) {
            continue;
          }
          if (zyx_json.zyx_error) {
            throw new Error(zyx_json.zyx_error);
          }
          if (zyx_json.zyx_content) {
            zyx_fullText += zyx_json.zyx_content;
            zyx_bubble.textContent = zyx_fullText;
            zyx_messagesBox.scrollTop = zyx_messagesBox.scrollHeight;
          }
        }
      }

      if (!zyx_fullText) {
        zyx_bubble.textContent = '（未收到内容）';
      }
      console.log('[zyx] ===== 接收自大模型的数据（流式）END =====');
      console.log(JSON.stringify({ zyx_full_reply: zyx_fullText }, null, 2));

      zyx_messages.push({ role: 'assistant', content: zyx_fullText });
      zyx_statusLabel.textContent = `已连接${zyx_currentName()}，对话已开启`;
      zyx_setTip('', 'info');
    } catch (zyx_error) {
      console.error('[zyx] 流式请求异常：', zyx_error);
      if (!zyx_fullText) {
        zyx_bubble.textContent = `请求失败：${zyx_error.message || '无法连接后端服务'}`;
      }
      zyx_statusLabel.textContent = '连接失败';
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
    }
  }

  function zyx_blobToDataUrl(zyx_blob) {
    return new Promise(function zyx_resolve(zyx_done) {
      const zyx_reader = new FileReader();
      zyx_reader.onload = function zyx_onLoad() { zyx_done(String(zyx_reader.result)); };
      zyx_reader.readAsDataURL(zyx_blob);
    });
  }

  // 将 AudioBuffer 编码为标准 16-bit PCM WAV（单声道、16kHz），
  // 这样无论是 Chrome 的 webm/opus、Firefox 的 ogg 还是 Safari 的 mp4，
  // 都能转成七牛语音识别稳定支持的 wav 格式。
  function zyx_encodeWavFromBuffer(zyx_audioBuffer) {
    const zyx_targetRate = 16000;
    const zyx_srcRate = zyx_audioBuffer.sampleRate;
    const zyx_channels = zyx_audioBuffer.numberOfChannels;
    const zyx_srcLength = zyx_audioBuffer.length;
    // 重采样到 16kHz（线性插值即可满足 ASR 场景）
    const zyx_outLength = Math.round(zyx_srcLength * zyx_targetRate / zyx_srcRate);
    const zyx_pcm = new Int16Array(zyx_outLength);
    const zyx_channelData = [];
    for (let zyx_c = 0; zyx_c < zyx_channels; zyx_c += 1) {
      zyx_channelData.push(zyx_audioBuffer.getChannelData(zyx_c));
    }
    for (let zyx_i = 0; zyx_i < zyx_outLength; zyx_i += 1) {
      const zyx_pos = zyx_i * zyx_srcRate / zyx_targetRate;
      const zyx_idx = Math.floor(zyx_pos);
      const zyx_frac = zyx_pos - zyx_idx;
      let zyx_sum = 0;
      for (let zyx_c = 0; zyx_c < zyx_channels; zyx_c += 1) {
        const zyx_data = zyx_channelData[zyx_c];
        const zyx_a = zyx_data[zyx_idx] || 0;
        const zyx_b = zyx_data[Math.min(zyx_idx + 1, zyx_srcLength - 1)] || 0;
        zyx_sum += zyx_a + (zyx_b - zyx_a) * zyx_frac;
      }
      const zyx_sample = Math.max(-1, Math.min(1, zyx_sum / zyx_channels));
      zyx_pcm[zyx_i] = zyx_sample < 0 ? zyx_sample * 0x8000 : zyx_sample * 0x7FFF;
    }
    // 拼装 WAV 文件头（RIFF + fmt + data）
    const zyx_dataBytes = zyx_pcm.length * 2;
    const zyx_buffer = new ArrayBuffer(44 + zyx_dataBytes);
    const zyx_view = new DataView(zyx_buffer);
    function zyx_writeStr(zyx_offset, zyx_str) {
      for (let zyx_i = 0; zyx_i < zyx_str.length; zyx_i += 1) {
        zyx_view.setUint8(zyx_offset + zyx_i, zyx_str.charCodeAt(zyx_i));
      }
    }
    zyx_writeStr(0, 'RIFF');
    zyx_view.setUint32(4, 36 + zyx_dataBytes, true);
    zyx_writeStr(8, 'WAVE');
    zyx_writeStr(12, 'fmt ');
    zyx_view.setUint32(16, 16, true);          // fmt 块大小
    zyx_view.setUint16(20, 1, true);           // PCM
    zyx_view.setUint16(22, 1, true);           // 单声道
    zyx_view.setUint32(24, zyx_targetRate, true);
    zyx_view.setUint32(28, zyx_targetRate * 2, true); // byteRate = 采样率 * 声道 * 字节/样本
    zyx_view.setUint16(32, 2, true);           // blockAlign
    zyx_view.setUint16(34, 16, true);          // bitsPerSample
    zyx_writeStr(36, 'data');
    zyx_view.setUint32(40, zyx_dataBytes, true);
    for (let zyx_i = 0; zyx_i < zyx_pcm.length; zyx_i += 1) {
      zyx_view.setInt16(44 + zyx_i * 2, zyx_pcm[zyx_i], true);
    }
    return new Blob([zyx_buffer], { type: 'audio/wav' });
  }

  // 用 AudioContext 解码任意浏览器支持的音频，再统一编码成 WAV data URL。
  // 解码失败时退回原始 data URL，避免 onstop 抛错导致界面一直停在录音状态。
  async function zyx_convertToWavDataUrl(zyx_blob) {
    const zyx_Ctx = window.AudioContext || window.webkitAudioContext;
    if (!zyx_Ctx) {
      // 极老浏览器退化：直接以原始 data URL 上送，由后端 format 推断兜底
      return zyx_blobToDataUrl(zyx_blob);
    }
    const zyx_ctx = new zyx_Ctx();
    try {
      const zyx_arrayBuffer = await zyx_blob.arrayBuffer();
      const zyx_decoded = await zyx_ctx.decodeAudioData(zyx_arrayBuffer);
      const zyx_wavBlob = zyx_encodeWavFromBuffer(zyx_decoded);
      return await zyx_blobToDataUrl(zyx_wavBlob);
    } catch (zyx_error) {
      console.warn('[zyx][ASR] WAV 转码失败，改用原始音频上送：', zyx_error);
      return zyx_blobToDataUrl(zyx_blob);
    } finally {
      if (zyx_ctx.close) { zyx_ctx.close().catch(function zyx_ignore() {}); }
    }
  }

  async function zyx_callAsr(zyx_dataUrl) {
    zyx_statusLabel.textContent = '正在识别语音…';
    zyx_setTip('正在调用七牛 Qwen-Omni 识别语音…', 'info');

    console.log('[zyx][ASR] ===== 发送给七牛的数据 START =====');
    console.log(JSON.stringify({
      zyx_model: 'qwen/qwen3.8-omni-flash',
      zyx_audio: `${zyx_dataUrl.slice(0, 60)}...（已省略）`
    }, null, 2));
    console.log('[zyx][ASR] ===== 发送给七牛的数据 END =====');

    try {
      const zyx_response = await fetch('/api/speech_recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_base64: zyx_dataUrl })
      });
      const zyx_result = await zyx_response.json();

      console.log('[zyx][ASR] ===== 接收自七牛的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx][ASR] ===== 接收自七牛的数据 END =====');

      if (zyx_result.code === 0) {
        const zyx_text = zyx_result.data.zyx_text || '';
        zyx_input.value = zyx_text;
        zyx_updateCount();
        zyx_addMessage('system', `语音识别结果：${zyx_text || '（未识别到文字）'}`);
        zyx_statusLabel.textContent = `已连接${zyx_currentName()}，对话已开启`;
        zyx_setTip('识别完成，文字已填入输入框', 'success');
      } else {
        const zyx_shortMsg = zyx_result.msg.length > 60 ? `${zyx_result.msg.slice(0, 60)}…` : zyx_result.msg;
        zyx_statusLabel.textContent = '语音识别失败，自动切换本地识别';
        zyx_setTip('七牛语音识别服务暂不可用，已自动切换本地识别，请重新说话', 'info');
        zyx_startLocalFallback();
      }
    } catch (zyx_error) {
      console.error('[zyx][ASR] 请求异常：', zyx_error);
      zyx_setTip('无法连接后端服务', 'error');
      zyx_statusLabel.textContent = '连接失败';
    }
  }

  // 功能名称及简介：zyx_refreshMics —— 枚举系统录音设备并填充麦克风下拉框。
  // 首次授权前设备名称为空（显示「麦克风 1/2」），授权后自动补齐真实名称；
  // 优先恢复 localStorage 中上次选择的设备，避免每次刷新都回到默认设备。
  async function zyx_refreshMics() {
    if (!zyx_micSelect || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return;
    }
    try {
      const zyx_devices = await navigator.mediaDevices.enumerateDevices();
      const zyx_mics = zyx_devices.filter(function zyx_isMic(zyx_device) {
        return zyx_device.kind === 'audioinput';
      });
      const zyx_savedRaw = localStorage.getItem(zyx_micKey);
      const zyx_saved = zyx_savedRaw || '';
      zyx_micSelect.replaceChildren();
      const zyx_defaultOption = document.createElement('option');
      zyx_defaultOption.value = '';
      zyx_defaultOption.textContent = '默认麦克风';
      zyx_micSelect.appendChild(zyx_defaultOption);
      zyx_mics.forEach(function zyx_addMic(zyx_device, zyx_index) {
        const zyx_option = document.createElement('option');
        zyx_option.value = zyx_device.deviceId;
        zyx_option.textContent = zyx_device.label || `麦克风 ${zyx_index + 1}`;
        zyx_micSelect.appendChild(zyx_option);
      });
      const zyx_hasSaved = zyx_mics.some(function zyx_match(zyx_device) {
        return zyx_device.deviceId === zyx_saved;
      });
      if (zyx_saved && zyx_hasSaved) {
        zyx_micSelect.value = zyx_saved;
      } else if (zyx_savedRaw === null) {
        // 用户从未手动选择过：自动避开虚拟声卡，优先选真实麦克风
        const zyx_virtualRe = /virtual|todesk|nvidia|nahimic|stereo mix|立体声混音|line in|wave out|vb-audio/i;
        const zyx_realMic = zyx_mics.find(function zyx_findReal(zyx_device) {
          return zyx_device.label
            && !zyx_virtualRe.test(zyx_device.label)
            && /麦克风|microphone|realtek|headset|array|mic/i.test(zyx_device.label);
        });
        if (zyx_realMic) {
          zyx_micSelect.value = zyx_realMic.deviceId;
        }
      }
    } catch (zyx_error) {
      console.warn('[zyx][ASR] 枚举麦克风失败：', zyx_error);
    }
  }

  async function zyx_toggleSpeech() {
    if (zyx_recording && zyx_mediaRecorder) {
      zyx_mediaRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      zyx_setTip('当前浏览器不支持录音，请使用“上传音频”按钮', 'error');
      return;
    }
    try {
      // 优先使用下拉框选中的麦克风。虚拟声卡（ToDesk / NVIDIA / Nahimic 等）
      // 往往录不到人声，会让 ASR 把环境噪声识别成 “Yeah” 之类的无关文字。
      const zyx_micId = zyx_micSelect ? zyx_micSelect.value : '';
      const zyx_constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      };
      if (zyx_micId) {
        zyx_constraints.audio.deviceId = { exact: zyx_micId };
      }
      let zyx_stream;
      try {
        zyx_stream = await navigator.mediaDevices.getUserMedia(zyx_constraints);
      } catch (zyx_pickError) {
        if (!zyx_micId) {
          throw zyx_pickError;
        }
        console.warn('[zyx][ASR] 指定麦克风不可用，回退默认设备：', zyx_pickError);
        zyx_stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      // 授权后设备名称才可见：刷新下拉框；如果自动选中了更合适的真实麦克风，
      // 停掉当前流并按新设备重新获取，保证本次录音就用对麦克风。
      await zyx_refreshMics();
      const zyx_bestId = zyx_micSelect ? zyx_micSelect.value : '';
      const zyx_firstTrack = zyx_stream.getAudioTracks()[0];
      const zyx_currentId = zyx_firstTrack && zyx_firstTrack.getSettings
        ? (zyx_firstTrack.getSettings().deviceId || '')
        : '';
      if (zyx_bestId && zyx_currentId && zyx_bestId !== zyx_currentId) {
        zyx_stream.getTracks().forEach(function zyx_stopOld(zyx_track) { zyx_track.stop(); });
        zyx_stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: zyx_bestId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      }
      const zyx_track = zyx_stream.getAudioTracks()[0];
      const zyx_micLabel = zyx_track ? zyx_track.label : '';
      const zyx_isVirtualMic = /virtual|todesk|nvidia|nahimic|stereo mix|立体声混音|line in|wave out|vb-audio/i.test(zyx_micLabel);
      console.log('[zyx][ASR] 当前麦克风：', zyx_micLabel, zyx_isVirtualMic ? '(虚拟设备)' : '');
      zyx_audioChunks = [];
      zyx_mediaRecorder = new MediaRecorder(zyx_stream);
      zyx_mediaRecorder.ondataavailable = function zyx_onData(zyx_event) {
        if (zyx_event.data.size > 0) {
          zyx_audioChunks.push(zyx_event.data);
        }
      };
      zyx_mediaRecorder.onstop = async function zyx_onStop() {
        const zyx_blob = new Blob(zyx_audioChunks, { type: zyx_mediaRecorder.mimeType || 'audio/webm' });
        zyx_stream.getTracks().forEach(function zyx_stopTrack(zyx_track) { zyx_track.stop(); });
        zyx_recording = false;
        zyx_speechBtn.textContent = '语音识别';
        // 统一转成 16kHz 单声道 16-bit WAV 再上送：
        // 实测 ASR 直接吃浏览器 webm/opus 会返回空文本（识别结果错误），
        // 转成 WAV 后同一段录音可正确识别。
        zyx_statusLabel.textContent = '正在转换音频…';
        zyx_setTip('正在把录音转换为 WAV…', 'info');
        const zyx_dataUrl = await zyx_convertToWavDataUrl(zyx_blob);
        await zyx_callAsr(zyx_dataUrl);
      };
      zyx_mediaRecorder.start();
      zyx_recording = true;
      zyx_speechBtn.textContent = '停止识别';
      zyx_statusLabel.textContent = `正在录音（${zyx_micLabel || '默认麦克风'}），请说话…`;
      zyx_setTip(zyx_isVirtualMic
        ? `当前麦克风是「${zyx_micLabel}」，可能录不到人声，请在下拉框换成真实麦克风`
        : '正在录音，再次点击“停止识别”开始转文字',
        zyx_isVirtualMic ? 'error' : 'info');
    } catch (zyx_error) {
      console.error('[zyx][ASR] 录音失败：', zyx_error);
      zyx_setTip(`无法访问麦克风：${zyx_error.message}`, 'error');
    }
  }

  function zyx_uploadAudio() {
    const zyx_file = zyx_audioFile.files[0];
    if (!zyx_file) {
      return;
    }
    // 上传的音频同样先转 WAV，避免 webm/opus 等格式被上游识别成空文本或错字
    zyx_statusLabel.textContent = '正在转换音频…';
    zyx_setTip('正在把音频转换为 WAV…', 'info');
    zyx_convertToWavDataUrl(zyx_file).then(zyx_callAsr);
  }

  function zyx_initLocalSpeech() {
    const zyx_SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!zyx_SpeechRecognition) {
      zyx_speechLocalBtn.disabled = true;
      zyx_speechLocalBtn.textContent = '本地识别不支持';
      return;
    }
    zyx_localRecognition = new zyx_SpeechRecognition();
    zyx_localRecognition.lang = 'zh-CN';
    zyx_localRecognition.interimResults = false;

    zyx_localRecognition.onstart = function zyx_onStart() {
      zyx_localListening = true;
      zyx_speechLocalBtn.textContent = '停止本地识别';
      zyx_statusLabel.textContent = '本地识别正在聆听…';
      zyx_setTip('正在聆听，请说话…', 'info');
    };

    zyx_localRecognition.onresult = function zyx_onResult(zyx_event) {
      const zyx_text = zyx_event.results[0][0].transcript;
      zyx_input.value = zyx_text;
      zyx_updateCount();
      zyx_statusLabel.textContent = `已连接${zyx_currentName()}，对话已开启`;
      zyx_setTip('本地识别完成，文字已填入输入框', 'success');
    };

    zyx_localRecognition.onerror = function zyx_onError(zyx_event) {
      const zyx_reasonMap = {
        'network': '浏览器本地识别需连接浏览器厂商语音服务器，当前网络无法访问，请改用「语音识别 / 上传音频」（七牛 ASR）',
        'not-allowed': '麦克风权限被拒绝，请在浏览器地址栏允许麦克风后重试',
        'no-speech': '没有检测到语音，请靠近麦克风重试',
        'audio-capture': '未检测到可用麦克风设备'
      };
      const zyx_reason = zyx_reasonMap[zyx_event.error] || zyx_event.error;
      zyx_setTip(`本地识别出错：${zyx_reason}`, 'error');
      zyx_statusLabel.textContent = '本地识别出错';
    };

    zyx_localRecognition.onend = function zyx_onEnd() {
      zyx_localListening = false;
      zyx_speechLocalBtn.textContent = '本地识别备用';
      zyx_statusLabel.textContent = '本地识别已结束';
    };
  }

  function zyx_startLocalFallback() {
    if (!zyx_localRecognition || zyx_localListening) {
      return;
    }
    try {
      zyx_localRecognition.start();
    } catch (zyx_error) {
      console.error('[zyx][ASR] 本地识别启动失败：', zyx_error);
    }
  }

  function zyx_toggleLocalSpeech() {
    if (!zyx_localRecognition) {
      return;
    }
    if (zyx_localListening) {
      zyx_localRecognition.stop();
    } else {
      zyx_localRecognition.start();
    }
  }

  zyx_form.addEventListener('submit', zyx_sendMessage);
  zyx_input.addEventListener('input', zyx_updateCount);
  zyx_kbBtn.addEventListener('click', zyx_toggleKbMode);
  zyx_streamBtn.addEventListener('click', function zyx_toggleStream() {
    zyx_streamMode = !zyx_streamMode;
    zyx_streamBtn.classList.toggle('zyx_chat_mode_btn--active', zyx_streamMode);
    zyx_streamBtn.textContent = zyx_streamMode ? '流式输出：开' : '流式输出：关';
    zyx_setTip(zyx_streamMode ? '已开启流式输出，回复将逐字显示' : '已关闭流式输出，回复将一次性返回', 'success');
  });
  zyx_clearBtn.addEventListener('click', zyx_resetChat);
  zyx_serviceBtn.addEventListener('click', function zyx_showService() {
    zyx_addMessage('system', `当前服务：${zyx_currentName()}（${zyx_currentModel()}）。密钥与 BaseURL 由后端从 .env 读取，前端仅调用 /api 代理接口。`);
    zyx_setTip(`服务侧：${zyx_currentName()}`, 'success');
  });
  zyx_providerSelect.addEventListener('change', function zyx_onProviderChange() {
    zyx_modelLabel.textContent = zyx_currentModel();
    zyx_resetChat();
    zyx_setTip(`已切换到${zyx_currentName()}，开始新对话`, 'success');
  });
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_useQuick() {
      zyx_input.value = zyx_button.dataset.zyxQuestion || zyx_button.textContent.trim();
      zyx_updateCount();
      zyx_sendMessage();
    });
  });

  zyx_speechBtn.addEventListener('click', zyx_toggleSpeech);
  zyx_audioFile.addEventListener('change', zyx_uploadAudio);
  zyx_speechLocalBtn.addEventListener('click', zyx_toggleLocalSpeech);

  if (zyx_micSelect) {
    zyx_micSelect.addEventListener('change', function zyx_onMicChange() {
      localStorage.setItem(zyx_micKey, zyx_micSelect.value);
      const zyx_selected = zyx_micSelect.options[zyx_micSelect.selectedIndex];
      zyx_setTip(zyx_micSelect.value
        ? `已选择麦克风：${zyx_selected ? zyx_selected.textContent : ''}`
        : '将使用系统默认麦克风', 'success');
    });
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', zyx_refreshMics);
  }
  zyx_refreshMics();

  zyx_updateCount();
  zyx_loadProviders();
  zyx_initLocalSpeech();
})();
