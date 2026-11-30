/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-24 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyxInitSpeechPage() {
  const zyxFileInput = document.getElementById('zyx_speech_file');
  const zyxUploadArea = document.getElementById('zyx_speech_uploadArea');
  const zyxPlayerBox = document.getElementById('zyx_speech_playerBox');
  const zyxAudioPlayer = document.getElementById('zyx_speech_audioPlayer');
  const zyxFileName = document.getElementById('zyx_speech_fileName');
  const zyxFileSize = document.getElementById('zyx_speech_fileSize');
  const zyxMicSelect = document.getElementById('zyx_speech_mic');
  const zyxRecordBtn = document.getElementById('zyx_speech_recordBtn');
  const zyxRecordStatus = document.getElementById('zyx_speech_recordStatus');
  const zyxRecordWave = document.getElementById('zyx_speech_recordWave');
  const zyxWaveCanvas = document.getElementById('zyx_speech_waveCanvas');
  const zyxRecordTimer = document.getElementById('zyx_speech_recordTimer');
  const zyxResultBox = document.getElementById('zyx_speech_result');
  const zyxModelInfo = document.getElementById('zyx_speech_modelInfo');
  const zyxLangInfo = document.getElementById('zyx_speech_langInfo');
  const zyxDurationInfo = document.getElementById('zyx_speech_durationInfo');
  const zyxRecognizeBtn = document.getElementById('zyx_speech_recognizeBtn');
  const zyxCopyBtn = document.getElementById('zyx_speech_copyBtn');
  const zyxClearBtn = document.getElementById('zyx_speech_clearBtn');

  if (!zyxFileInput || !zyxRecordBtn || !zyxRecognizeBtn || !zyxResultBox) {
    return;
  }

  let zyxCurrentBlob = null;
  let zyxCurrentFileName = '';
  let zyxMediaRecorder = null;
  let zyxAudioChunks = [];
  let zyxRecording = false;
  let zyxRecordStartTime = 0;
  let zyxRecordTimerId = null;
  let zyxAnalyserNode = null;
  let zyxWaveCtx = null;

  function zyxFormatSize(zyxBytes) {
    if (zyxBytes < 1024) return zyxBytes + ' B';
    if (zyxBytes < 1024 * 1024) return (zyxBytes / 1024).toFixed(1) + ' KB';
    return (zyxBytes / 1024 / 1024).toFixed(2) + ' MB';
  }

  function zyxFormatTime(zyxSec) {
    const m = String(Math.floor(zyxSec / 60)).padStart(2, '0');
    const s = String(Math.floor(zyxSec % 60)).padStart(2, '0');
    return `${m}:${s}`;
  }

  function zyxSetResultText(zyxText) {
    if (!zyxText) {
      zyxResultBox.innerHTML = '<span class="zyx_speech_result-placeholder">（未识别到文字）</span>';
    } else {
      zyxResultBox.textContent = zyxText;
    }
  }

  function zyxEnableRecognize() {
    zyxRecognizeBtn.disabled = !zyxCurrentBlob;
  }

  function zyxEnableCopy() {
    zyxCopyBtn.disabled = !zyxResultBox.textContent || zyxResultBox.classList.contains('zyx_speech_result-placeholder');
  }

  function zyxShowAudio(zyxBlob, zyxName) {
    zyxCurrentBlob = zyxBlob;
    zyxCurrentFileName = zyxName || '录音片段';
    zyxPlayerBox.hidden = false;
    zyxFileName.textContent = zyxCurrentFileName;
    zyxFileSize.textContent = zyxFormatSize(zyxBlob.size);
    zyxAudioPlayer.src = URL.createObjectURL(zyxBlob);
    zyxEnableRecognize();
  }

  // ============ 麦克风枚举 ============
  async function zyxRefreshMics() {
    if (!zyxMicSelect || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return;
    }
    try {
      const zyxDevices = await navigator.mediaDevices.enumerateDevices();
      const zyxMics = zyxDevices.filter(function (d) { return d.kind === 'audioinput'; });
      zyxMicSelect.replaceChildren();
      const zyxDefaultOpt = document.createElement('option');
      zyxDefaultOpt.value = '';
      zyxDefaultOpt.textContent = '默认麦克风';
      zyxMicSelect.appendChild(zyxDefaultOpt);
      zyxMics.forEach(function (dev, idx) {
        const opt = document.createElement('option');
        opt.value = dev.deviceId;
        opt.textContent = dev.label || `麦克风 ${idx + 1}`;
        zyxMicSelect.appendChild(opt);
      });
    } catch (e) {
      console.warn('[zyx] 枚举麦克风失败：', e);
    }
  }

  // ============ WAV 转码 ============
  function zyxEncodeWavFromBuffer(zyxAudioBuffer) {
    const zyxTargetRate = 16000;
    const zyxSrcRate = zyxAudioBuffer.sampleRate;
    const zyxChannels = zyxAudioBuffer.numberOfChannels;
    const zyxSrcLen = zyxAudioBuffer.length;
    const zyxOutLen = Math.round(zyxSrcLen * zyxTargetRate / zyxSrcRate);
    const zyxPcm = new Int16Array(zyxOutLen);
    const zyxChannelData = [];
    for (let c = 0; c < zyxChannels; c++) zyxChannelData.push(zyxAudioBuffer.getChannelData(c));
    for (let i = 0; i < zyxOutLen; i++) {
      const pos = i * zyxSrcRate / zyxTargetRate;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      let sum = 0;
      for (let c = 0; c < zyxChannels; c++) {
        const d = zyxChannelData[c];
        const a = d[idx] || 0;
        const b = d[Math.min(idx + 1, zyxSrcLen - 1)] || 0;
        sum += a + (b - a) * frac;
      }
      const sample = Math.max(-1, Math.min(1, sum / zyxChannels));
      zyxPcm[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    }
    const zyxDataBytes = zyxPcm.length * 2;
    const zyxBuffer = new ArrayBuffer(44 + zyxDataBytes);
    const zyxView = new DataView(zyxBuffer);
    function writeStr(o, s) { for (let i = 0; i < s.length; i++) zyxView.setUint8(o + i, s.charCodeAt(i)); }
    writeStr(0, 'RIFF'); zyxView.setUint32(4, 36 + zyxDataBytes, true);
    writeStr(8, 'WAVE'); writeStr(12, 'fmt '); zyxView.setUint32(16, 16, true);
    zyxView.setUint16(20, 1, true); zyxView.setUint16(22, 1, true);
    zyxView.setUint32(24, zyxTargetRate, true); zyxView.setUint32(28, zyxTargetRate * 2, true);
    zyxView.setUint16(32, 2, true); zyxView.setUint16(34, 16, true);
    writeStr(36, 'data'); zyxView.setUint32(40, zyxDataBytes, true);
    for (let i = 0; i < zyxPcm.length; i++) zyxView.setInt16(44 + i * 2, zyxPcm[i], true);
    return new Blob([zyxBuffer], { type: 'audio/wav' });
  }

  async function zyxBlobToDataUrl(zyxBlob) {
    return new Promise(function (resolve) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.readAsDataURL(zyxBlob);
    });
  }

  async function zyxConvertToWavDataUrl(zyxBlob) {
    const zyxCtx = window.AudioContext || window.webkitAudioContext;
    if (!zyxCtx) return zyxBlobToDataUrl(zyxBlob);
    const ctx = new zyxCtx();
    try {
      const ab = await zyxBlob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(ab);
      const wavBlob = zyxEncodeWavFromBuffer(decoded);
      return await zyxBlobToDataUrl(wavBlob);
    } catch (e) {
      console.warn('[zyx] WAV 转码失败，改用原始音频：', e);
      return zyxBlobToDataUrl(zyxBlob);
    } finally {
      if (ctx.close) ctx.close().catch(function () {});
    }
  }

  // ============ 录音 ============
  function zyxDrawWave(zyxDataArray) {
    if (!zyxWaveCtx) return;
    const W = zyxWaveCanvas.width;
    const H = zyxWaveCanvas.height;
    zyxWaveCtx.clearRect(0, 0, W, H);
    zyxWaveCtx.fillStyle = '#f472b6';
    const barCount = 48;
    const step = Math.floor(zyxDataArray.length / barCount);
    for (let i = 0; i < barCount; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += Math.abs(zyxDataArray[i * step + j]);
      const avg = sum / step;
      const barH = Math.max(2, avg * H * 1.8);
      const x = i * (W / barCount);
      const y = (H - barH) / 2;
      zyxWaveCtx.fillRect(x + 1, y, (W / barCount) - 2, barH);
    }
  }

  function zyxStartWaveAnimation() {
    if (!zyxWaveCanvas.getContext) return;
    zyxWaveCtx = zyxWaveCanvas.getContext('2d');
    const zyxDataArray = new Uint8Array(zyxAnalyserNode.frequencyBinCount);
    function drawLoop() {
      if (!zyxRecording) return;
      zyxAnalyserNode.getByteFrequencyData(zyxDataArray);
      zyxDrawWave(zyxDataArray);
      requestAnimationFrame(drawLoop);
    }
    requestAnimationFrame(drawLoop);
  }

  async function zyxToggleRecord() {
    if (zyxRecording && zyxMediaRecorder) {
      zyxMediaRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      zyxRecordStatus.textContent = '浏览器不支持录音';
      return;
    }
    try {
      const zyxMicId = zyxMicSelect ? zyxMicSelect.value : '';
      const constraints = {
        audio: {
          echoCancellation: true, noiseSuppression: true, autoGainControl: true
        }
      };
      if (zyxMicId) constraints.audio.deviceId = { exact: zyxMicId };

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (e) {
        if (!zyxMicId) throw e;
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      await zyxRefreshMics();

      // 音量可视化：AnalyserNode
      try {
        const zyxCtx = window.AudioContext || window.webkitAudioContext;
        const actx = new zyxCtx();
        const source = actx.createMediaStreamSource(stream);
        zyxAnalyserNode = actx.createAnalyser();
        zyxAnalyserNode.fftSize = 256;
        source.connect(zyxAnalyserNode);
      } catch (e) {
        console.warn('[zyx] 波形可视化初始化失败：', e);
      }

      zyxAudioChunks = [];
      zyxMediaRecorder = new MediaRecorder(stream);
      zyxMediaRecorder.ondataavailable = function (ev) {
        if (ev.data.size > 0) zyxAudioChunks.push(ev.data);
      };
      zyxMediaRecorder.onstop = async function () {
        const blob = new Blob(zyxAudioChunks, { type: zyxMediaRecorder.mimeType || 'audio/webm' });
        stream.getTracks().forEach(function (t) { t.stop(); });
        zyxRecording = false;
        zyxRecordBtn.textContent = '🎤 开始录音';
        zyxRecordStatus.textContent = `录音完成 (${zyxFormatSize(blob.size)})`;
        zyxRecordWave.hidden = true;
        if (zyxRecordTimerId) { clearInterval(zyxRecordTimerId); zyxRecordTimerId = null; }
        zyxShowAudio(blob, `录音_${new Date().toLocaleTimeString('zh-CN').replace(/[:：]/g, '-')}.webm`);
      };

      zyxMediaRecorder.start();
      zyxRecording = true;
      zyxRecordBtn.textContent = '⏹ 停止录音';
      zyxRecordStatus.textContent = '录音中...';
      zyxRecordWave.hidden = false;
      zyxRecordStartTime = Date.now();
      zyxRecordTimerId = setInterval(function () {
        const sec = (Date.now() - zyxRecordStartTime) / 1000;
        zyxRecordTimer.textContent = zyxFormatTime(sec);
      }, 200);
      zyxStartWaveAnimation();
    } catch (e) {
      zyxRecordStatus.textContent = `无法访问麦克风：${e.message}`;
      console.error('[zyx] 录音失败：', e);
    }
  }

  // ============ 上传音频 ============
  function zyxHandleFileUpload() {
    const file = zyxFileInput.files[0];
    if (!file) return;
    zyxShowAudio(file, file.name);
  }

  // ============ 识别 ============
  async function zyxRecognize() {
    if (!zyxCurrentBlob) return;

    zyxRecognizeBtn.disabled = true;
    zyxRecognizeBtn.textContent = '⏳ 识别中...';
    zyxModelInfo.textContent = '模型：qwen/qwen3.8-omni-flash（识别中）';
    zyxResultBox.innerHTML = '<span class="zyx_speech_result-placeholder">正在识别，请稍候...</span>';
    zyxLangInfo.textContent = '--';
    zyxDurationInfo.textContent = '--';

    try {
      const zyxDataUrl = await zyxConvertToWavDataUrl(zyxCurrentBlob);
      const resp = await fetch('/api/speech_recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio_base64: zyxDataUrl })
      });
      const result = await resp.json();
      console.log('[zyx] 语音识别响应：', result);

      if (result.code === 0) {
        const data = result.data || {};
        zyxSetResultText(data.zyx_text || '');
        zyxModelInfo.textContent = `模型：${data.zyx_model || 'qwen/qwen3.8-omni-flash'}（识别完成）`;
        zyxLangInfo.textContent = data.zyx_language ? `语言：${data.zyx_language}` : '--';
        zyxDurationInfo.textContent = data.zyx_duration ? `时长：${data.zyx_duration}s` : '--';
      } else {
        zyxSetResultText('');
        zyxResultBox.textContent = `识别失败：${result.msg || '未知错误'}`;
        zyxModelInfo.textContent = '模型：识别失败';
      }
    } catch (e) {
      console.error('[zyx] 识别异常：', e);
      zyxResultBox.textContent = `识别失败：无法连接后端服务（${e.message}）`;
    } finally {
      zyxRecognizeBtn.disabled = !zyxCurrentBlob;
      zyxRecognizeBtn.textContent = '🔍 开始识别';
      zyxEnableCopy();
    }
  }

  // ============ 复制 ============
  async function zyxCopyResult() {
    const text = zyxResultBox.textContent;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      zyxCopyBtn.textContent = '✅ 已复制';
      setTimeout(function () { zyxCopyBtn.textContent = '📋 复制结果'; }, 1500);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); zyxCopyBtn.textContent = '✅ 已复制'; setTimeout(function () { zyxCopyBtn.textContent = '📋 复制结果'; }, 1500); }
      catch (e2) { alert('复制失败，请手动选择文本'); }
      document.body.removeChild(ta);
    }
  }

  // ============ 清空 ============
  function zyxClear() {
    zyxCurrentBlob = null;
    zyxCurrentFileName = '';
    zyxPlayerBox.hidden = true;
    zyxAudioPlayer.removeAttribute('src');
    zyxAudioPlayer.load();
    zyxFileInput.value = '';
    zyxSetResultText('');
    zyxModelInfo.textContent = '模型：qwen/qwen3.8-omni-flash';
    zyxLangInfo.textContent = '--';
    zyxDurationInfo.textContent = '--';
    zyxRecordStatus.textContent = '未录音';
    zyxRecordWave.hidden = true;
    if (zyxRecordTimerId) { clearInterval(zyxRecordTimerId); zyxRecordTimerId = null; }
    zyxRecordTimer.textContent = '00:00';
    zyxEnableRecognize();
    zyxEnableCopy();
  }

  // ============ 拖拽上传 ============
  function zyxSetupDragDrop() {
    ['dragenter', 'dragover'].forEach(function (evt) {
      zyxUploadArea.addEventListener(evt, function (e) {
        e.preventDefault(); e.stopPropagation();
        zyxUploadArea.classList.add('zyx_speech_upload-area--hover');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      zyxUploadArea.addEventListener(evt, function (e) {
        e.preventDefault(); e.stopPropagation();
        zyxUploadArea.classList.remove('zyx_speech_upload-area--hover');
      });
    });
    zyxUploadArea.addEventListener('drop', function (e) {
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) {
        zyxCurrentBlob = file;
        zyxShowAudio(file, file.name);
        zyxRecognize(); // 拖拽后自动开始识别
      }
    });
  }

  // ============ 事件绑定 ============
  zyxFileInput.addEventListener('change', function () {
    zyxHandleFileUpload();
    zyxRecognize();
  });
  zyxRecordBtn.addEventListener('click', zyxToggleRecord);
  zyxRecognizeBtn.addEventListener('click', zyxRecognize);
  zyxCopyBtn.addEventListener('click', zyxCopyResult);
  zyxClearBtn.addEventListener('click', zyxClear);

  zyxSetupDragDrop();

  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', zyxRefreshMics);
  }
  zyxRefreshMics();
})();
