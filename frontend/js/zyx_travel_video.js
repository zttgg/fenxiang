/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  AI 旅行视频分析师前端：视频抽帧识别景象、字幕加载、生成带时间点的旅行笔记、点击跳转。

【核心亮点】
  1）画面识别：canvas 把视频当前帧画出来 → toDataURL → /api/image_recognize（视觉模型看景象）；
  2）笔记生成：字幕文本 + 景象描述 → /api/travel-video/analyze（语言模型写攻略）；
  3）时间轴绑定：每条笔记带 time/seconds，点击时间跳回视频对应画面。
  两条 AI 能力串联，本机不需要 ffmpeg 也能演示完整链路。
*/
'use strict';

(function zyx_initTravelVideo() {
  const zyx_player = document.getElementById('zyx_tv_player');
  const zyx_capture = document.getElementById('zyx_tv_capture');
  const zyx_file = document.getElementById('zyx_tv_file');
  const zyx_url = document.getElementById('zyx_tv_url');
  const zyx_urlBtn = document.getElementById('zyx_tv_url_btn');
  const zyx_subtitleFile = document.getElementById('zyx_tv_subtitle_file');
  const zyx_demo = document.getElementById('zyx_tv_demo');
  const zyx_subtitleInfo = document.getElementById('zyx_tv_subtitle_info');
  const zyx_title = document.getElementById('zyx_tv_title');
  const zyx_status = document.getElementById('zyx_tv_status');
  const zyx_grab = document.getElementById('zyx_tv_grab');
  const zyx_sceneFile = document.getElementById('zyx_tv_scene_file');
  const zyx_scenePreview = document.getElementById('zyx_tv_scene_preview');
  const zyx_sceneResult = document.getElementById('zyx_tv_scene_result');
  const zyx_sceneText = document.getElementById('zyx_tv_scene_text');
  const zyx_sceneManual = document.getElementById('zyx_tv_scene_manual');
  const zyx_analyze = document.getElementById('zyx_tv_analyze');
  const zyx_notes = document.getElementById('zyx_tv_notes');
  const zyx_noteCount = document.getElementById('zyx_tv_note_count');
  const zyx_cuesBox = document.getElementById('zyx_tv_cues');
  const zyx_cueCount = document.getElementById('zyx_tv_cue_count');

  if (!zyx_player || !zyx_notes) {
    return;
  }

  let zyx_cues = [];
  let zyx_items = [];
  let zyx_lastDataUrl = '';

  function zyx_setStatus(zyx_text, zyx_type) {
    zyx_status.textContent = zyx_text;
    zyx_status.className = `zyx_chat_status zyx_chat_status--${zyx_type || 'info'}`;
  }

  /** 统一跳转变频时间 */
  function zyx_seek(zyx_seconds) {
    const zyx_value = Number(zyx_seconds);
    if (!Number.isFinite(zyx_value)) {
      return;
    }
    zyx_player.currentTime = zyx_value;
    zyx_player.play().catch(function zyx_ignore() {});
    if (zyx_player.scrollIntoView) {
      zyx_player.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /** 渲染字幕列表，点击时间跳转 */
  function zyx_renderCues() {
    zyx_cuesBox.replaceChildren();
    zyx_cueCount.textContent = `${zyx_cues.length} 条`;
    zyx_cues.forEach(function zyx_addOne(zyx_cue) {
      const zyx_row = document.createElement('div');
      zyx_row.className = 'zyx_tv_cue';
      const zyx_time = document.createElement('span');
      zyx_time.className = 'zyx_tv_cue_time';
      zyx_time.textContent = `${zyx_cue.startText} → ${zyx_cue.endText || ''}`;
      zyx_time.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_cue.start); });
      const zyx_text = document.createElement('span');
      zyx_text.className = 'zyx_tv_cue_text';
      zyx_text.textContent = zyx_cue.text;
      zyx_row.append(zyx_time, zyx_text);
      zyx_cuesBox.appendChild(zyx_row);
    });
  }

  /** 把秒数格式化成 HH:MM:SS,mmm，后端解析函数要求完整格式 */
  function zyx_formatSrtTime(zyx_seconds) {
    const zyx_total = Math.max(0, Number(zyx_seconds) || 0);
    const zyx_h = Math.floor(zyx_total / 3600);
    const zyx_m = Math.floor((zyx_total % 3600) / 60);
    const zyx_s = Math.floor(zyx_total % 60);
    const zyx_pad = function zyx_padOne(zyx_n) { return String(zyx_n).padStart(2, '0'); };
    return `${zyx_pad(zyx_h)}:${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)},000`;
  }

  /** 把字幕数组拼成 SRT 文本发给后端（后端复用视频助教解析函数） */
  function zyx_cuesToSrt(zyx_list) {
    return zyx_list.map(function zyx_mapOne(zyx_cue, zyx_index) {
      return `${zyx_index + 1}\n${zyx_formatSrtTime(zyx_cue.start)} --> ${zyx_formatSrtTime(zyx_cue.end)}\n${zyx_cue.text}`;
    }).join('\n\n');
  }

  /** 渲染旅行笔记卡片 */
  function zyx_renderNotes() {
    zyx_notes.replaceChildren();
    zyx_noteCount.textContent = `${zyx_items.length} 条`;
    if (zyx_items.length === 0) {
      const zyx_hint = document.createElement('div');
      zyx_hint.className = 'zyx_tv_placeholder';
      zyx_hint.textContent = '还没有笔记，先加载字幕（可选识别景象），再点「生成旅行笔记」';
      zyx_notes.appendChild(zyx_hint);
      return;
    }
    zyx_items.forEach(function zyx_addOne(zyx_item) {
      const zyx_card = document.createElement('div');
      zyx_card.className = 'zyx_tv_note';
      const zyx_head = document.createElement('div');
      zyx_head.className = 'zyx_tv_note_head';
      const zyx_time = document.createElement('span');
      zyx_time.className = 'zyx_tv_note_time';
      zyx_time.textContent = zyx_item.time;
      zyx_time.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_item.seconds); });
      const zyx_spot = document.createElement('span');
      zyx_spot.className = 'zyx_tv_note_spot';
      zyx_spot.textContent = zyx_item.spot || '景点';
      zyx_head.append(zyx_time, zyx_spot);
      zyx_card.appendChild(zyx_head);

      [['文化背景', zyx_item.culture], ['游览建议', zyx_item.tips], ['打卡机位', zyx_item.photo]].forEach(function zyx_addLine(zyx_pair) {
        if (!zyx_pair[1]) {
          return;
        }
        const zyx_p = document.createElement('p');
        const zyx_strong = document.createElement('strong');
        zyx_strong.textContent = `${zyx_pair[0]}：`;
        zyx_p.append(zyx_strong, document.createTextNode(zyx_pair[1]));
        zyx_card.appendChild(zyx_p);
      });
      zyx_notes.appendChild(zyx_card);
    });
  }

  /** 把 dataURL 显示到预览区，并调用视觉模型识别景象 */
  async function zyx_recognizeScene(zyx_dataUrl, zyx_label) {
    zyx_lastDataUrl = zyx_dataUrl;
    zyx_scenePreview.replaceChildren();
    const zyx_img = document.createElement('img');
    zyx_img.src = zyx_dataUrl;
    zyx_img.alt = zyx_label || '视频画面';
    zyx_scenePreview.appendChild(zyx_img);

    zyx_setStatus('正在识别画面景象…', 'loading');
    zyx_sceneText.textContent = '识别中…';
    zyx_sceneResult.classList.remove('zyx_tv_hidden');
    try {
      const zyx_response = await fetch('/api/image_recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: zyx_dataUrl,
          prompt: '这是旅游视频里的一帧画面。请识别画面中的景点、地标、自然或人文景象，用中文简洁描述你看到了什么，尽量说出可能的地点或景物名称。'
        })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][travel-video] 景象识别结果：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_sceneText.textContent = zyx_result.data.zyx_reply || '';
        zyx_sceneManual.value = zyx_result.data.zyx_reply || '';
        zyx_setStatus('景象识别完成', 'success');
      } else {
        zyx_sceneText.textContent = zyx_result.msg || '识别失败';
        zyx_setStatus('景象识别失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][travel-video] 景象识别异常：', zyx_error);
      zyx_sceneText.textContent = '无法连接后端服务';
      zyx_setStatus('景象识别异常', 'error');
    }
  }

  // --- 视频源：上传后本地播放 + 自动转字幕 ---
  zyx_file.addEventListener('change', async function zyx_onFile() {
    if (!zyx_file.files || !zyx_file.files[0]) {
      return;
    }
    const zyx_videoFile = zyx_file.files[0];
    zyx_player.src = URL.createObjectURL(zyx_videoFile);
    zyx_setStatus('视频已加载，正在自动生成字幕…', 'loading');
    const zyx_asrInfo = document.getElementById('zyx_tv_asr_info');
    zyx_asrInfo.textContent = '正在抽取音轨并转写，请稍候（长视频可能需要几十秒）…';

    const zyx_form = new FormData();
    zyx_form.append('video', zyx_videoFile);
    zyx_form.append('slice', '10');
    try {
      const zyx_response = await fetch('/api/video/auto-subtitle', { method: 'POST', body: zyx_form });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][travel-video] 自动字幕结果：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_cues = zyx_result.data.zyx_cues;
        zyx_items = [];
        zyx_title.textContent = zyx_result.data.zyx_title || '已上传视频';
        zyx_subtitleInfo.textContent = `已自动生成 ${zyx_result.data.zyx_count} 条字幕（每 ${zyx_result.data.zyx_slice} 秒一段）`;
        zyx_asrInfo.textContent = `自动生成 ${zyx_result.data.zyx_count} 条字幕，模型 ${zyx_result.data.zyx_model}`;
        zyx_setStatus('字幕生成完成', 'success');
        zyx_renderCues();
        zyx_renderNotes();
      } else {
        zyx_asrInfo.textContent = zyx_result.msg || '字幕生成失败';
        zyx_setStatus(zyx_result.msg || '字幕生成失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][travel-video] 自动字幕请求异常：', zyx_error);
      zyx_asrInfo.textContent = '无法连接后端服务';
      zyx_setStatus('自动字幕请求失败', 'error');
    }
  });
  zyx_urlBtn.addEventListener('click', function zyx_onUrl() {
    const zyx_value = zyx_url.value.trim();
    if (!zyx_value) {
      zyx_setStatus('请先粘贴视频地址', 'error');
      return;
    }
    zyx_player.src = zyx_value;
    zyx_setStatus('在线视频已加载', 'success');
  });

  // --- 字幕：示例 / 上传 ---
  zyx_demo.addEventListener('click', async function zyx_onDemo() {
    zyx_setStatus('正在加载示例字幕…', 'loading');
    try {
      const zyx_result = await fetch('/api/travel-video/demo').then(function zyx_parse(r) { return r.json(); });
      if (zyx_result.code === 0) {
        zyx_cues = zyx_result.data.zyx_cues;
        zyx_items = [];
        zyx_title.textContent = zyx_result.data.zyx_title;
        zyx_subtitleInfo.textContent = `示例：${zyx_result.data.zyx_title}（${zyx_result.data.zyx_count} 条）`;
        zyx_setStatus('字幕就绪', 'success');
        zyx_renderCues();
        zyx_renderNotes();
      } else {
        zyx_setStatus(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      zyx_setStatus('无法连接后端服务', 'error');
    }
  });
  zyx_subtitleFile.addEventListener('change', async function zyx_onSubtitleFile() {
    if (!zyx_subtitleFile.files || !zyx_subtitleFile.files[0]) {
      return;
    }
    const zyx_raw = await zyx_subtitleFile.files[0].text();
    // 列表展示用前端本地解析；生成笔记时把完整文本交给后端统一解析
    zyx_loadLocalSubtitle(zyx_raw, zyx_subtitleFile.files[0].name);
  });

  /** 把 "00:00:48,000" / "00:48.000" / "00:48" 解析成秒数 */
  function zyx_parseTimeToSeconds(zyx_text) {
    const zyx_t = String(zyx_text || '').trim();
    const zyx_match = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/.exec(zyx_t)
      || /^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/.exec(zyx_t);
    if (!zyx_match) {
      return 0;
    }
    const zyx_h = Number(zyx_match[1] || 0);
    const zyx_m = Number(zyx_match[2]);
    const zyx_s = Number(zyx_match[3]);
    const zyx_ms = Number((zyx_match[4] || '0').padEnd(3, '0'));
    return zyx_h * 3600 + zyx_m * 60 + zyx_s + zyx_ms / 1000;
  }

  /** 把秒数格式化成 HH:MM:SS,mmm，后端 SRT 解析要求完整格式 */
  function zyx_formatSrtTime(zyx_seconds) {
    const zyx_total = Math.max(0, Number(zyx_seconds) || 0);
    const zyx_h = Math.floor(zyx_total / 3600);
    const zyx_m = Math.floor((zyx_total % 3600) / 60);
    const zyx_s = Math.floor(zyx_total % 60);
    const zyx_ms = Math.round((zyx_total % 1) * 1000);
    const zyx_pad = function zyx_padOne(zyx_n) { return String(zyx_n).padStart(2, '0'); };
    return `${zyx_pad(zyx_h)}:${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)},${String(zyx_ms).padStart(3, '0')}`;
  }

  /** 预览用时间：与后端示例字幕统一，不足 1 小时显示 MM:SS，超过则 HH:MM:SS */
  function zyx_formatDisplayTime(zyx_seconds) {
    const zyx_total = Math.max(0, Math.floor(Number(zyx_seconds) || 0));
    const zyx_h = Math.floor(zyx_total / 3600);
    const zyx_m = Math.floor((zyx_total % 3600) / 60);
    const zyx_s = zyx_total % 60;
    const zyx_pad = function zyx_padOne(zyx_n) { return String(zyx_n).padStart(2, '0'); };
    return zyx_h > 0
      ? `${zyx_pad(zyx_h)}:${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)}`
      : `${zyx_pad(zyx_m)}:${zyx_pad(zyx_s)}`;
  }

  /** 前端本地解析 SRT/VTT，得到带时间戳字幕（生成笔记时再拼回文本） */
  function zyx_parseSrtLocal(zyx_raw) {
    const zyx_lines = String(zyx_raw || '').replace(/\r/g, '').split('\n');
    const zyx_out = [];
    let zyx_i = 0;
    while (zyx_i < zyx_lines.length) {
      if (zyx_lines[zyx_i].includes('-->')) {
        const zyx_parts = zyx_lines[zyx_i].split('-->');
        // 解析完整时间（含秒），不再用 slice 截断导致秒数丢失
        const zyx_start = zyx_parseTimeToSeconds(zyx_parts[0].trim());
        const zyx_end = zyx_parseTimeToSeconds(zyx_parts[1].trim().split(/\s+/)[0]);
        const zyx_startText = zyx_formatDisplayTime(zyx_start);
        const zyx_endText = zyx_formatDisplayTime(zyx_end);
        zyx_i += 1;
        const zyx_texts = [];
        while (zyx_i < zyx_lines.length && zyx_lines[zyx_i].trim() !== '') {
          const zyx_clean = zyx_lines[zyx_i].trim().replace(/<\/?c[^>]*>/g, '');
          if (zyx_clean && !/^\d+$/.test(zyx_clean) && !/^WEBVTT/.test(zyx_clean)) {
            zyx_texts.push(zyx_clean);
          }
          zyx_i += 1;
        }
        if (zyx_texts.length) {
          zyx_out.push({
            start: zyx_start,
            end: zyx_end,
            startText: zyx_startText,
            endText: zyx_endText,
            text: zyx_texts.join(' ')
          });
        }
      } else {
        zyx_i += 1;
      }
    }
    return zyx_out;
  }

  function zyx_loadLocalSubtitle(zyx_raw, zyx_name) {
    const zyx_parsed = zyx_parseSrtLocal(zyx_raw);
    if (!zyx_parsed.length) {
      zyx_setStatus('没有解析到有效字幕', 'error');
      return;
    }
    zyx_cues = zyx_parsed;
    zyx_items = [];
    zyx_title.textContent = `已加载：${zyx_name}`;
    zyx_subtitleInfo.textContent = `已解析 ${zyx_parsed.length} 条字幕`;
    zyx_setStatus('字幕就绪', 'success');
    zyx_renderCues();
    zyx_renderNotes();
  }

  // --- 画面截取与识别 ---
  zyx_grab.addEventListener('click', function zyx_onGrab() {
    if (!zyx_player.videoWidth || !zyx_player.videoHeight) {
      zyx_setStatus('请先加载并播放一段视频', 'error');
      return;
    }
    const zyx_ctx = zyx_capture.getContext('2d');
    zyx_capture.width = 640;
    zyx_capture.height = Math.round(640 * zyx_player.videoHeight / zyx_player.videoWidth);
    zyx_ctx.drawImage(zyx_player, 0, 0, zyx_capture.width, zyx_capture.height);
    const zyx_dataUrl = zyx_capture.toDataURL('image/jpeg', 0.8);
    zyx_recognizeScene(zyx_dataUrl, `视频 ${zyx_player.currentTime.toFixed(1)}s 画面`);
  });

  zyx_sceneFile.addEventListener('change', function zyx_onSceneFile() {
    if (!zyx_sceneFile.files || !zyx_sceneFile.files[0]) {
      return;
    }
    const zyx_reader = new FileReader();
    zyx_reader.onload = function zyx_loaded() {
      zyx_recognizeScene(zyx_reader.result, zyx_sceneFile.files[0].name);
    };
    zyx_reader.readAsDataURL(zyx_sceneFile.files[0]);
  });

  // --- 生成旅行笔记 ---
  zyx_analyze.addEventListener('click', async function zyx_onAnalyze() {
    if (zyx_cues.length === 0) {
      zyx_setStatus('请先加载字幕', 'error');
      return;
    }
    zyx_setStatus('AI 正在生成旅行笔记…', 'loading');
    try {
      const zyx_response = await fetch('/api/travel-video/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtitle: zyx_cuesToSrt(zyx_cues),
          scene: zyx_sceneManual.value.trim()
        })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][travel-video] 接收自后端的数据：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_items = zyx_result.data.zyx_items || [];
        zyx_renderNotes();
        zyx_setStatus(`生成 ${zyx_items.length} 条笔记（依据 ${zyx_result.data.zyx_cueCount} 条字幕）`, 'success');
      } else {
        console.error('[zyx][travel-video] 后端返回错误：', zyx_result.msg);
        zyx_setStatus(zyx_result.msg || '生成失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][travel-video] 请求异常：', zyx_error);
      zyx_setStatus('无法连接后端服务', 'error');
    }
  });

  zyx_renderNotes();
})();
