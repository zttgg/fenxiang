/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initLlmPage() {
  const zyx_providerSelect = document.getElementById('zyx_llm_provider');
  const zyx_modelLabel = document.getElementById('zyx_llm_model');
  const zyx_chatForm = document.getElementById('zyx_llm_form');
  const zyx_chatInput = document.getElementById('zyx_llm_input');
  const zyx_chatSend = document.getElementById('zyx_llm_send');
  const zyx_chatBox = document.getElementById('zyx_llm_messages');
  const zyx_chatStatus = document.getElementById('zyx_llm_status');
  const zyx_kbFile = document.getElementById('zyx_kb_file');
  const zyx_kbUpload = document.getElementById('zyx_kb_upload');
  const zyx_kbUploadStatus = document.getElementById('zyx_kb_upload_status');
  const zyx_kbFiles = document.getElementById('zyx_kb_files');
  const zyx_kbStats = document.getElementById('zyx_kb_stats');
  const zyx_kbQuestion = document.getElementById('zyx_kb_question');
  const zyx_kbAsk = document.getElementById('zyx_kb_ask');
  const zyx_kbAnswer = document.getElementById('zyx_kb_answer');
  const zyx_kbSources = document.getElementById('zyx_kb_sources');
  const zyx_visionFile = document.getElementById('zyx_vision_file');
  const zyx_visionPreview = document.getElementById('zyx_vision_preview');
  const zyx_visionPrompt = document.getElementById('zyx_vision_prompt');
  const zyx_visionBtn = document.getElementById('zyx_vision_btn');
  const zyx_visionResult = document.getElementById('zyx_vision_result');
  const zyx_speechBtn = document.getElementById('zyx_speech_btn');
  const zyx_speechStatus = document.getElementById('zyx_speech_status');
  const zyx_speechText = document.getElementById('zyx_speech_text');
  const zyx_speechFile = document.getElementById('zyx_speech_file');
  const zyx_speechLocalBtn = document.getElementById('zyx_speech_local_btn');
  const zyx_micSelect = document.getElementById('zyx_speech_mic');
  const zyx_traceList = document.getElementById('zyx_trace_list');
  const zyx_traceClear = document.getElementById('zyx_trace_clear');

  if (!zyx_providerSelect || !zyx_chatForm || !zyx_kbUpload || !zyx_visionBtn || !zyx_speechBtn || !zyx_traceList) {
    return;
  }

  const zyx_traceKey = 'zyx_llm_traces';
  const zyx_micKey = 'zyx_llm_mic';
  let zyx_llmMessages = [];
  let zyx_visionDataUrl = '';
  let zyx_recognition = null;
  let zyx_listening = false;
  let zyx_providers = [];
  let zyx_mediaRecorder = null;
  let zyx_audioChunks = [];
  let zyx_recording = false;

  function zyx_setStatus(zyx_element, zyx_message, zyx_type) {
    zyx_element.textContent = zyx_message;
    zyx_element.className = `zyx_db_status zyx_db_status--${zyx_type}`;
  }

  function zyx_addTrace(zyx_action, zyx_detail) {
    const zyx_traces = JSON.parse(localStorage.getItem(zyx_traceKey) || '[]');
    zyx_traces.unshift({
      zyx_time: new Date().toLocaleString('zh-CN'),
      zyx_action: zyx_action,
      zyx_detail: zyx_detail
    });
    localStorage.setItem(zyx_traceKey, JSON.stringify(zyx_traces.slice(0, 50)));
    zyx_renderTraces();
  }

  function zyx_renderTraces() {
    const zyx_traces = JSON.parse(localStorage.getItem(zyx_traceKey) || '[]');
    zyx_traceList.replaceChildren();
    zyx_traces.forEach(function zyx_renderOne(zyx_trace) {
      const zyx_item = document.createElement('li');
      zyx_item.className = 'zyx_trace_item';
      const zyx_time = document.createElement('span');
      zyx_time.className = 'zyx_trace_time';
      zyx_time.textContent = zyx_trace.zyx_time;
      const zyx_text = document.createElement('span');
      zyx_text.textContent = `${zyx_trace.zyx_action}：${zyx_trace.zyx_detail}`;
      zyx_item.append(zyx_time, zyx_text);
      zyx_traceList.appendChild(zyx_item);
    });
  }

  function zyx_addChat(zyx_role, zyx_content) {
    const zyx_row = document.createElement('div');
    zyx_row.className = `zyx_chat_message zyx_chat_message--${zyx_role}`;
    const zyx_label = document.createElement('div');
    zyx_label.className = 'zyx_chat_label';
    zyx_label.textContent = zyx_role === 'user' ? '我' : 'AI';
    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    zyx_bubble.textContent = zyx_content;
    zyx_row.append(zyx_label, zyx_bubble);
    zyx_chatBox.appendChild(zyx_row);
    zyx_chatBox.scrollTop = zyx_chatBox.scrollHeight;
  }

  function zyx_updateModelLabel() {
    const zyx_current = zyx_providers.find(function zyx_match(zyx_item) {
      return zyx_item.zyx_id === zyx_providerSelect.value;
    });
    zyx_modelLabel.textContent = zyx_current ? `模型：${zyx_current.zyx_model}` : '模型加载失败';
  }

  async function zyx_loadProviders() {
    try {
      const zyx_response = await fetch('/api/llm_providers');
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 提供方响应：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_providers = zyx_result.data.zyx_list;
        zyx_updateModelLabel();
      }
    } catch (zyx_error) {
      console.error('[zyx] 提供方加载失败：', zyx_error);
      zyx_modelLabel.textContent = '模型加载失败';
    }
  }

  async function zyx_sendChat(zyx_event) {
    zyx_event.preventDefault();
    const zyx_text = zyx_chatInput.value.trim();
    if (!zyx_text) {
      zyx_setStatus(zyx_chatStatus, '请输入问题', 'error');
      return;
    }

    zyx_addChat('user', zyx_text);
    zyx_llmMessages.push({ role: 'user', content: zyx_text });
    zyx_chatInput.value = '';
    zyx_chatSend.disabled = true;
    zyx_setStatus(zyx_chatStatus, '正在思考…', 'loading');

    try {
      const zyx_response = await fetch('/api/llm_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: zyx_providerSelect.value,
          messages: zyx_llmMessages
        })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 客服响应：', zyx_result);
      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addChat('assistant', zyx_reply);
        zyx_llmMessages.push({ role: 'assistant', content: zyx_reply });
        zyx_setStatus(zyx_chatStatus, `回复成功（${zyx_result.data.zyx_model}）`, 'success');
        zyx_addTrace('AI客服对话', `${zyx_providerSelect.value}：${zyx_text}`);
      } else {
        zyx_setStatus(zyx_chatStatus, `请求失败：${zyx_result.msg}`, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 客服请求异常：', zyx_error);
      zyx_setStatus(zyx_chatStatus, '请求失败：无法连接后端服务', 'error');
    } finally {
      zyx_chatSend.disabled = false;
    }
  }

  let zyx_deleteBound = false;

  async function zyx_deleteKnowledge(zyx_docName) {
    if (!window.confirm(`确定从知识库删除「${zyx_docName}」吗？`)) {
      return;
    }
    try {
      const zyx_response = await fetch('/api/knowledge_delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zyx_doc_name: zyx_docName })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 知识库删除响应：', zyx_result);
      zyx_setStatus(zyx_kbUploadStatus, zyx_result.msg, zyx_result.code === 0 ? 'success' : 'error');
      if (zyx_result.code === 0) {
        zyx_loadDocs();
        zyx_addTrace('删除知识库文档', zyx_docName);
      }
    } catch (zyx_error) {
      console.error('[zyx] 知识库删除异常：', zyx_error);
      zyx_setStatus(zyx_kbUploadStatus, '删除失败：无法连接后端服务', 'error');
    }
  }

  async function zyx_loadDocs() {
    try {
      const zyx_response = await fetch('/api/knowledge_list');
      const zyx_result = await zyx_response.json();
      const zyx_list = zyx_result.data.zyx_list || [];
      zyx_kbStats.textContent = `共 ${zyx_result.data.zyx_total_docs || zyx_list.length} 个文档，${zyx_result.data.zyx_total_chunks || 0} 个片段`;
      zyx_kbFiles.replaceChildren();
      zyx_list.forEach(function zyx_renderDoc(zyx_doc) {
        const zyx_item = document.createElement('div');
        zyx_item.className = 'zyx_kb_file';
        const zyx_name = document.createElement('span');
        zyx_name.textContent = `${zyx_doc.zyx_doc_name}（${zyx_doc.zyx_chunk_count} 片）`;
        const zyx_delete = document.createElement('button');
        zyx_delete.type = 'button';
        zyx_delete.className = 'zyx_kb_delete';
        zyx_delete.dataset.zyxDoc = zyx_doc.zyx_doc_name;
        zyx_delete.textContent = '删除';
        zyx_item.append(zyx_name, zyx_delete);
        zyx_kbFiles.appendChild(zyx_item);
      });
      if (!zyx_deleteBound) {
        zyx_kbFiles.addEventListener('click', function zyx_onDeleteClick(zyx_event) {
          const zyx_button = zyx_event.target.closest('.zyx_kb_delete');
          if (zyx_button) {
            zyx_deleteKnowledge(zyx_button.dataset.zyxDoc);
          }
        });
        zyx_deleteBound = true;
      }
    } catch (zyx_error) {
      console.error('[zyx] 知识库列表失败：', zyx_error);
    }
  }

  async function zyx_uploadKnowledge() {
    const zyx_file = zyx_kbFile.files[0];
    if (!zyx_file) {
      zyx_setStatus(zyx_kbUploadStatus, '请选择文件上传', 'error');
      return;
    }
    const zyx_formData = new FormData();
    zyx_formData.append('file', zyx_file);
    zyx_setStatus(zyx_kbUploadStatus, '正在上传...', 'loading');
    try {
      const zyx_response = await fetch('/api/knowledge_upload', { method: 'POST', body: zyx_formData });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 知识库上传响应：', zyx_result);
      zyx_setStatus(zyx_kbUploadStatus, zyx_result.msg, zyx_result.code === 0 ? 'success' : 'error');
      if (zyx_result.code === 0) {
        zyx_loadDocs();
        zyx_addTrace('上传知识库文件', `${zyx_file.name}，${zyx_result.data.zyx_chunk_count} 个片段`);
      }
    } catch (zyx_error) {
      console.error('[zyx] 知识库上传异常：', zyx_error);
      zyx_setStatus(zyx_kbUploadStatus, '上传失败：无法连接后端服务', 'error');
    }
  }

  async function zyx_askKnowledge() {
    const zyx_question = zyx_kbQuestion.value.trim();
    if (!zyx_question) {
      zyx_kbAnswer.textContent = '请输入问题';
      return;
    }
    zyx_kbAnswer.textContent = '正在检索知识库并生成回答...';
    try {
      const zyx_response = await fetch('/api/knowledge_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: zyx_question, provider: zyx_providerSelect.value })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][RAG] ===== 前端发出（经后端转发给大模型）的数据 =====');
      console.log(JSON.stringify({ question: zyx_question, provider: zyx_providerSelect.value }, null, 2));
      console.log('[zyx][RAG] ===== 前端接收自大模型（经后端返回）的数据 =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      if (zyx_result.code === 0) {
        zyx_kbAnswer.textContent = zyx_result.data.zyx_reply;
        zyx_kbSources.replaceChildren();
        zyx_result.data.zyx_sources.forEach(function zyx_renderSource(zyx_source) {
          const zyx_item = document.createElement('div');
          zyx_item.className = 'zyx_kb_source';
          zyx_item.textContent = `${zyx_source.zyx_doc_name} #${zyx_source.zyx_chunk_index}：${zyx_source.zyx_content}`;
          zyx_kbSources.appendChild(zyx_item);
        });
        zyx_addTrace('知识库问答', zyx_question);
      } else {
        zyx_kbAnswer.textContent = `失败：${zyx_result.msg}`;
      }
    } catch (zyx_error) {
      console.error('[zyx] 知识库问答异常：', zyx_error);
      zyx_kbAnswer.textContent = '失败：无法连接后端服务';
    }
  }

  function zyx_previewImage() {
    const zyx_file = zyx_visionFile.files[0];
    if (!zyx_file) {
      return;
    }
    const zyx_reader = new FileReader();
    zyx_reader.onload = function zyx_onLoad() {
      zyx_visionDataUrl = String(zyx_reader.result);
      zyx_visionPreview.src = zyx_visionDataUrl;
    };
    zyx_reader.readAsDataURL(zyx_file);
  }

  async function zyx_recognizeImage() {
    if (!zyx_visionDataUrl) {
      zyx_visionResult.textContent = '请先选择图片';
      return;
    }
    zyx_visionResult.textContent = '正在识别...';
    try {
      const zyx_response = await fetch('/api/image_recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: zyx_visionDataUrl, prompt: zyx_visionPrompt.value })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 图像识别响应：', zyx_result);
      zyx_visionResult.textContent = zyx_result.code === 0 ? zyx_result.data.zyx_reply : `失败：${zyx_result.msg}`;
      if (zyx_result.code === 0) {
        zyx_addTrace('图像识别', '已完成图片描述与文字识别');
      }
    } catch (zyx_error) {
      console.error('[zyx] 图像识别异常：', zyx_error);
      zyx_visionResult.textContent = '失败：无法连接后端服务';
    }
  }

  function zyx_blobToDataUrl(zyx_blob) {
    return new Promise(function zyx_resolve(zyx_done) {
      const zyx_reader = new FileReader();
      zyx_reader.onload = function zyx_onLoad() { zyx_done(String(zyx_reader.result)); };
      zyx_reader.readAsDataURL(zyx_blob);
    });
  }

  // 把 AudioBuffer 重采样为 16kHz 单声道 16-bit PCM，并拼装成标准 WAV Blob。
  // 这样 Chrome/Firefox/Safari 录音得到的 webm/opus/ogg/mp4 都能统一交给
  // 七牛语音识别，避免上游对编码格式敏感导致识别错乱。
  function zyx_encodeWavFromBuffer(zyx_audioBuffer) {
    const zyx_targetRate = 16000;
    const zyx_srcRate = zyx_audioBuffer.sampleRate;
    const zyx_channels = zyx_audioBuffer.numberOfChannels;
    const zyx_srcLength = zyx_audioBuffer.length;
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
    zyx_view.setUint32(16, 16, true);
    zyx_view.setUint16(20, 1, true);
    zyx_view.setUint16(22, 1, true);
    zyx_view.setUint32(24, zyx_targetRate, true);
    zyx_view.setUint32(28, zyx_targetRate * 2, true);
    zyx_view.setUint16(32, 2, true);
    zyx_view.setUint16(34, 16, true);
    zyx_writeStr(36, 'data');
    zyx_view.setUint32(40, zyx_dataBytes, true);
    for (let zyx_i = 0; zyx_i < zyx_pcm.length; zyx_i += 1) {
      zyx_view.setInt16(44 + zyx_i * 2, zyx_pcm[zyx_i], true);
    }
    return new Blob([zyx_buffer], { type: 'audio/wav' });
  }

  // 解码失败时退回原始 data URL，保证识别流程不会因转码异常而中断。
  async function zyx_convertToWavDataUrl(zyx_blob) {
    const zyx_Ctx = window.AudioContext || window.webkitAudioContext;
    if (!zyx_Ctx) {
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

  async function zyx_callQiniuAsr(zyx_dataUrl) {
    zyx_speechText.textContent = '正在调用七牛 Qwen-Omni 识别语音...';
    zyx_speechStatus.textContent = '模型：qwen/qwen3.8-omni-flash（识别中）';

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
        zyx_speechText.textContent = zyx_text || '（未识别到文字）';
        zyx_chatInput.value = zyx_text;
        zyx_speechStatus.textContent = '模型：qwen/qwen3.8-omni-flash（识别完成）';
        zyx_addTrace('语音识别完成', zyx_text);
      } else {
        const zyx_shortMsg = zyx_result.msg.length > 60 ? `${zyx_result.msg.slice(0, 60)}…` : zyx_result.msg;
        zyx_speechText.textContent = zyx_shortMsg;
        zyx_speechStatus.textContent = '语音识别失败';
        zyx_addTrace('语音识别失败', zyx_shortMsg);
      }
    } catch (zyx_error) {
      console.error('[zyx][ASR] 请求异常：', zyx_error);
      zyx_speechText.textContent = '识别失败：无法连接后端服务';
      zyx_speechStatus.textContent = '连接失败';
    }
  }

  // 功能名称及简介：zyx_refreshMics —— 枚举系统录音设备并填充麦克风下拉框，
  // 授权后显示真实设备名，并恢复上次选择，避免录到虚拟声卡的空音轨。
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
      zyx_speechText.textContent = '当前浏览器不支持录音，请上传音频或使用本地识别备用';
      return;
    }
    try {
      // 指定麦克风时用 exact 约束；设备被拔出时自动回退到系统默认设备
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
      // 授权后设备名称才可见：刷新下拉框；若自动选中了更合适的真实麦克风，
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
        zyx_speechBtn.textContent = '开始录音';
        // 统一转成 16kHz 单声道 16-bit WAV 再上送：
        // ASR 直接吃浏览器 webm/opus 会返回空文本（识别结果错误）。
        zyx_speechText.textContent = '正在转换音频...';
        zyx_speechStatus.textContent = '正在转换音频';
        const zyx_dataUrl = await zyx_convertToWavDataUrl(zyx_blob);
        await zyx_callQiniuAsr(zyx_dataUrl);
      };
      zyx_mediaRecorder.start();
      zyx_recording = true;
      zyx_speechBtn.textContent = '停止识别';
      zyx_speechText.textContent = zyx_isVirtualMic
        ? `当前麦克风「${zyx_micLabel}」可能是虚拟声卡，录不到人声，请在上方下拉框换成真实麦克风`
        : `正在录音（${zyx_micLabel || '默认麦克风'}），请说话...`;
      zyx_speechStatus.textContent = zyx_isVirtualMic ? '麦克风可能无效' : '正在录音';
      zyx_addTrace('开始语音识别录音', zyx_micLabel || '默认麦克风');
    } catch (zyx_error) {
      zyx_speechText.textContent = `无法访问麦克风：${zyx_error.message}`;
    }
  }

  function zyx_uploadAudio() {
    const zyx_file = zyx_speechFile.files[0];
    if (!zyx_file) {
      return;
    }
    // 上传的音频同样先转 WAV，避免 webm/opus 等格式被上游识别成空文本或错字
    zyx_speechText.textContent = '正在转换音频...';
    zyx_speechStatus.textContent = '正在转换音频';
    zyx_convertToWavDataUrl(zyx_file).then(zyx_callQiniuAsr);
  }

  function zyx_initLocalSpeech() {
    const zyx_SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!zyx_SpeechRecognition) {
      zyx_speechLocalBtn.disabled = true;
      zyx_speechLocalBtn.textContent = '本地识别不支持';
      return;
    }
    zyx_recognition = new zyx_SpeechRecognition();
    zyx_recognition.lang = 'zh-CN';
    zyx_recognition.interimResults = false;

    zyx_recognition.onstart = function zyx_onStart() {
      zyx_listening = true;
      zyx_speechLocalBtn.textContent = '停止本地识别';
      zyx_speechStatus.textContent = '本地识别正在聆听...';
      zyx_addTrace('开始本地语音识别', '浏览器麦克风已启动');
    };

    zyx_recognition.onresult = function zyx_onResult(zyx_event) {
      const zyx_text = zyx_event.results[0][0].transcript;
      zyx_speechText.textContent = zyx_text;
      zyx_chatInput.value = zyx_text;
      zyx_addTrace('本地语音识别完成', zyx_text);
    };

    zyx_recognition.onerror = function zyx_onError(zyx_event) {
      zyx_speechStatus.textContent = `本地识别出错：${zyx_event.error}`;
    };

    zyx_recognition.onend = function zyx_onEnd() {
      zyx_listening = false;
      zyx_speechLocalBtn.textContent = '本地识别备用';
      zyx_speechStatus.textContent = '本地识别已结束';
    };
  }

  function zyx_toggleLocalSpeech() {
    if (!zyx_recognition) {
      return;
    }
    if (zyx_listening) {
      zyx_recognition.stop();
    } else {
      zyx_speechText.textContent = '等待本地识别结果...';
      zyx_recognition.start();
    }
  }

  zyx_providerSelect.addEventListener('change', function zyx_onChange() {
    zyx_updateModelLabel();
    const zyx_selected = zyx_providerSelect.value;
    const zyx_name = zyx_selected === 'qiniu' ? '七牛' : (zyx_selected === 'ark' ? '火山方舟' : '硅基流动');
    zyx_addChat('assistant', `已切换到${zyx_name}，可以继续对话。`);
    zyx_addTrace('切换模型提供方', zyx_name);
  });

  zyx_chatForm.addEventListener('submit', zyx_sendChat);
  zyx_kbUpload.addEventListener('click', zyx_uploadKnowledge);
  zyx_kbAsk.addEventListener('click', zyx_askKnowledge);
  zyx_visionFile.addEventListener('change', zyx_previewImage);
  zyx_visionBtn.addEventListener('click', zyx_recognizeImage);
  zyx_speechBtn.addEventListener('click', zyx_toggleSpeech);
  zyx_speechFile.addEventListener('change', zyx_uploadAudio);
  zyx_speechLocalBtn.addEventListener('click', zyx_toggleLocalSpeech);

  if (zyx_micSelect) {
    zyx_micSelect.addEventListener('change', function zyx_onMicChange() {
      localStorage.setItem(zyx_micKey, zyx_micSelect.value);
      const zyx_selected = zyx_micSelect.options[zyx_micSelect.selectedIndex];
      zyx_speechStatus.textContent = zyx_micSelect.value
        ? `麦克风：${zyx_selected ? zyx_selected.textContent : ''}`
        : '麦克风：系统默认';
    });
  }
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', zyx_refreshMics);
  }
  zyx_refreshMics();
  zyx_traceClear.addEventListener('click', function zyx_clearTraces() {
    localStorage.removeItem(zyx_traceKey);
    zyx_renderTraces();
  });

  zyx_loadProviders();
  zyx_loadDocs();
  zyx_renderTraces();
  zyx_initLocalSpeech();
})();
