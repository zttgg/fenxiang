/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  LLM 视频学习助教前端：播放器控制、时间轴标记渲染、AI 面板交互、结果标签页、字幕检索。

【核心亮点】
  所有 AI 产出（知识点/易错/思考题/自测题/问答/检索命中）都带 time + seconds，
  点击时间戳或时间轴圆点 → player.currentTime = seconds → 视频跳到对应画面。
  这就是"跟着视频走的 AI 助教"，而不是独立聊天框。
*/
'use strict';

(function zyx_initVideoAssistant() {
  const zyx_player = document.getElementById('zyx_video_player');
  const zyx_file = document.getElementById('zyx_video_file');
  const zyx_url = document.getElementById('zyx_video_url');
  const zyx_urlBtn = document.getElementById('zyx_video_url_btn');
  const zyx_subtitleFile = document.getElementById('zyx_subtitle_file');
  const zyx_subtitleDemo = document.getElementById('zyx_subtitle_demo');
  const zyx_subtitleInfo = document.getElementById('zyx_subtitle_info');
  const zyx_videoTitle = document.getElementById('zyx_video_title');
  const zyx_status = document.getElementById('zyx_video_status');
  const zyx_timeline = document.getElementById('zyx_video_timeline');
  const zyx_result = document.getElementById('zyx_video_result');
  const zyx_cuesBox = document.getElementById('zyx_video_cues');
  const zyx_cueCount = document.getElementById('zyx_video_cue_count');
  const zyx_question = document.getElementById('zyx_video_question');
  const zyx_keyword = document.getElementById('zyx_video_keyword');

  if (!zyx_player || !zyx_result || !zyx_timeline) {
    return;
  }

  let zyx_cues = [];
  let zyx_duration = 0;
  let zyx_items = [];
  let zyx_qa = [];
  let zyx_quiz = [];
  let zyx_searchHits = [];
  let zyx_activeTab = 'knowledge';

  function zyx_setStatus(zyx_text, zyx_type) {
    zyx_status.textContent = zyx_text;
    zyx_status.className = `zyx_chat_status zyx_chat_status--${zyx_type || 'info'}`;
  }

  /** 统一跳转变频时间——所有"点击时间戳"最终都走这里 */
  function zyx_seek(zyx_seconds) {
    const zyx_value = Number(zyx_seconds);
    if (!Number.isFinite(zyx_value)) {
      return;
    }
    zyx_player.currentTime = zyx_value;
    zyx_player.play().catch(function zyx_ignore() { /* 自动播放可能被浏览器拦截 */ });
    if (zyx_player.scrollIntoView) {
      zyx_player.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /** 渲染底部字幕列表，每行点击跳转 */
  function zyx_renderCues() {
    zyx_cuesBox.replaceChildren();
    zyx_cueCount.textContent = `${zyx_cues.length} 条`;
    zyx_cues.forEach(function zyx_addCue(zyx_cue) {
      const zyx_row = document.createElement('div');
      zyx_row.className = 'zyx_video_cue';
      const zyx_time = document.createElement('span');
      zyx_time.className = 'zyx_video_cue_time';
      zyx_time.textContent = zyx_cue.startText;
      zyx_time.title = '点击跳转到视频此处';
      zyx_time.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_cue.start); });
      const zyx_text = document.createElement('span');
      zyx_text.className = 'zyx_video_cue_text';
      zyx_text.textContent = zyx_cue.text;
      zyx_row.append(zyx_time, zyx_text);
      zyx_cuesBox.appendChild(zyx_row);
    });
  }

  /** 渲染时间轴彩色圆点：位置 = 时间点 / 总时长 */
  function zyx_renderTimeline() {
    zyx_timeline.replaceChildren();
    const zyx_all = zyx_items.concat(
      zyx_quiz.map(function zyx_mapQuiz(zyx_q) {
        return { time: zyx_q.time, seconds: zyx_q.seconds, type: 'quiz', content: zyx_q.question };
      })
    );
    if (zyx_all.length === 0) {
      // 空状态：隐藏横条，只显示居中提示，避免文字压在时间轴轨道上
      zyx_timeline.classList.add('zyx_video_timeline--empty');
      const zyx_hint = document.createElement('div');
      zyx_hint.className = 'zyx_video_placeholder';
      zyx_hint.textContent = '点上方「提取时间轴知识点」或「生成自测题」，AI 产出会在这里打上彩色圆点';
      zyx_timeline.appendChild(zyx_hint);
      return;
    }
    zyx_timeline.classList.remove('zyx_video_timeline--empty');
    zyx_all.forEach(function zyx_addDot(zyx_item) {
      const zyx_dot = document.createElement('i');
      zyx_dot.className = `zyx_video_dot zyx_video_dot--${zyx_item.type || 'concept'}`;
      const zyx_percent = zyx_duration > 0 ? Math.min(98, Math.max(2, (zyx_item.seconds / zyx_duration) * 100)) : 5;
      zyx_dot.style.left = `${zyx_percent}%`;
      zyx_dot.title = `${zyx_item.time} ${zyx_item.content || zyx_item.question || ''}`;
      zyx_dot.addEventListener('click', function zyx_onDot() { zyx_seek(zyx_item.seconds); });
      const zyx_label = document.createElement('span');
      zyx_label.className = 'zyx_video_dot_label';
      zyx_label.style.left = `${zyx_percent}%`;
      zyx_label.textContent = zyx_item.time;
      zyx_timeline.append(zyx_dot, zyx_label);
    });
  }

  /** 通用：给 AI 产出条目加"点击时间跳转"的头部 */
  function zyx_makeItem(zyx_item, zyx_typeText) {
    const zyx_card = document.createElement('div');
    zyx_card.className = 'zyx_video_item';
    const zyx_head = document.createElement('div');
    zyx_head.className = 'zyx_video_item_head';
    const zyx_time = document.createElement('span');
    zyx_time.className = 'zyx_video_time';
    zyx_time.textContent = zyx_item.time;
    zyx_time.title = '点击跳转到视频此处';
    zyx_time.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_item.seconds); });
    zyx_head.appendChild(zyx_time);
    if (zyx_typeText) {
      const zyx_type = document.createElement('span');
      zyx_type.className = `zyx_video_type zyx_video_type--${zyx_item.type || 'concept'}`;
      zyx_type.textContent = zyx_typeText;
      zyx_head.appendChild(zyx_type);
    }
    const zyx_body = document.createElement('p');
    zyx_body.textContent = zyx_item.content || zyx_item.question || '';
    zyx_card.append(zyx_head, zyx_body);
    return zyx_card;
  }

  function zyx_renderResult() {
    zyx_result.replaceChildren();
    if (zyx_activeTab === 'knowledge') {
      if (zyx_items.length === 0) {
        zyx_result.innerHTML = '<div class="zyx_video_placeholder">还没有知识点，点「提取时间轴知识点」开始</div>';
        return;
      }
      const zyx_typeMap = { concept: '核心概念', warning: '易错提醒', question: '思考题' };
      zyx_items.forEach(function zyx_addOne(zyx_item) {
        zyx_result.appendChild(zyx_makeItem(zyx_item, zyx_typeMap[zyx_item.type] || '核心概念'));
      });
    } else if (zyx_activeTab === 'qa') {
      if (zyx_qa.length === 0) {
        zyx_result.innerHTML = '<div class="zyx_video_placeholder">还没有问答记录，在视频暂停处提问试试</div>';
        return;
      }
      zyx_qa.forEach(function zyx_addOne(zyx_qaItem) {
        const zyx_card = document.createElement('div');
        zyx_card.className = 'zyx_video_item';
        const zyx_head = document.createElement('div');
        zyx_head.className = 'zyx_video_item_head';
        const zyx_time = document.createElement('span');
        zyx_time.className = 'zyx_video_time';
        zyx_time.textContent = zyx_qaItem.time;
        zyx_time.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_qaItem.seconds); });
        const zyx_headText = document.createElement('strong');
        zyx_headText.textContent = `Q：${zyx_qaItem.question}`;
        zyx_head.append(zyx_time, zyx_headText);
        const zyx_body = document.createElement('p');
        zyx_body.textContent = `A：${zyx_qaItem.answer}`;
        zyx_body.title = `依据局部字幕 ${zyx_qaItem.contextCount} 条`;
        zyx_card.append(zyx_head, zyx_body);
        zyx_result.appendChild(zyx_card);
      });
    } else if (zyx_activeTab === 'quiz') {
      if (zyx_quiz.length === 0) {
        zyx_result.innerHTML = '<div class="zyx_video_placeholder">还没有自测题，点「生成自测题」开始</div>';
        return;
      }
      zyx_quiz.forEach(function zyx_addOne(zyx_item, zyx_index) {
        const zyx_card = zyx_makeItem(zyx_item, zyx_item.type === 'choice' ? '选择题' : '简答题');
        (zyx_item.options || []).forEach(function zyx_addOption(zyx_opt) {
          const zyx_optEl = document.createElement('span');
          zyx_optEl.className = 'zyx_video_option';
          zyx_optEl.textContent = zyx_opt;
          zyx_card.appendChild(zyx_optEl);
        });
        const zyx_answer = document.createElement('div');
        zyx_answer.className = 'zyx_video_answer';
        zyx_answer.textContent = `参考答案：${zyx_item.answer || '见字幕'} ${zyx_item.explain || ''}`;
        zyx_card.appendChild(zyx_answer);
        zyx_result.appendChild(zyx_card);
      });
    } else if (zyx_activeTab === 'search') {
      if (zyx_searchHits.length === 0) {
        zyx_result.innerHTML = '<div class="zyx_video_placeholder">在上方输入关键词检索字幕</div>';
        return;
      }
      zyx_searchHits.forEach(function zyx_addOne(zyx_item) {
        zyx_result.appendChild(zyx_makeItem(zyx_item, ''));
      });
    }
  }

  /** 加载字幕后统一初始化 */
  function zyx_applySubtitles(zyx_data) {
    zyx_cues = zyx_data.zyx_cues || [];
    zyx_duration = Number(zyx_data.zyx_duration) || (zyx_cues.length ? Math.ceil(zyx_cues[zyx_cues.length - 1].end) : 0);
    zyx_items = [];
    zyx_qa = [];
    zyx_quiz = [];
    zyx_searchHits = [];
    zyx_videoTitle.textContent = zyx_data.zyx_title || `已加载 ${zyx_cues.length} 条字幕`;
    zyx_setStatus(`字幕就绪（${zyx_cues.length} 条）`, 'success');
    zyx_renderCues();
    zyx_renderTimeline();
    zyx_renderResult();
  }

  /** 请求后端的通用封装 */
  async function zyx_post(zyx_path, zyx_body) {
    const zyx_response = await fetch(zyx_path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zyx_body)
    });
    return zyx_response.json();
  }

  function zyx_needSubtitles() {
    if (zyx_cues.length === 0) {
      zyx_setStatus('请先加载字幕', 'error');
      return false;
    }
    return true;
  }

  // --- 视频源：上传后本地播放 + 自动生成字幕 ---
  zyx_file.addEventListener('change', async function zyx_onFile() {
    if (!zyx_file.files || !zyx_file.files[0]) {
      return;
    }
    const zyx_videoFile = zyx_file.files[0];
    zyx_player.src = URL.createObjectURL(zyx_videoFile);
    zyx_setStatus('视频已加载，正在自动生成字幕…', 'loading');
    const zyx_asrInfo = document.getElementById('zyx_video_asr_info');
    zyx_asrInfo.textContent = '正在抽取音轨并转写，请稍候…';

    const zyx_form = new FormData();
    zyx_form.append('video', zyx_videoFile);
    zyx_form.append('slice', '10');
    try {
      const zyx_response = await fetch('/api/video/auto-subtitle', { method: 'POST', body: zyx_form });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][video] 自动字幕结果：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_applySubtitles(zyx_result.data);
        zyx_subtitleInfo.textContent = `已自动生成 ${zyx_result.data.zyx_count} 条字幕（每 ${zyx_result.data.zyx_slice} 秒一段）`;
        zyx_asrInfo.textContent = `自动生成 ${zyx_result.data.zyx_count} 条字幕，模型 ${zyx_result.data.zyx_model}`;
        zyx_setStatus('字幕生成完成', 'success');
      } else {
        zyx_asrInfo.textContent = zyx_result.msg || '字幕生成失败';
        zyx_setStatus(zyx_result.msg || '字幕生成失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][video] 自动字幕请求异常：', zyx_error);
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

  // --- 字幕来源 ---
  zyx_subtitleDemo.addEventListener('click', async function zyx_onDemo() {
    zyx_setStatus('正在加载示例字幕…', 'loading');
    try {
      const zyx_result = await fetch('/api/video/demo').then(function zyx_parse(r) { return r.json(); });
      if (zyx_result.code === 0) {
        zyx_applySubtitles(zyx_result.data);
        zyx_subtitleInfo.textContent = `示例：${zyx_result.data.zyx_title}（点击字幕行或时间轴圆点可跳转）`;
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
    const zyx_text = await zyx_subtitleFile.files[0].text();
    zyx_setStatus('正在解析字幕…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/subtitle', { subtitle: zyx_text });
      if (zyx_result.code === 0) {
        zyx_applySubtitles(zyx_result.data);
        zyx_subtitleInfo.textContent = `已解析 ${zyx_result.data.zyx_count} 条字幕，时长 ${zyx_result.data.zyx_duration} 秒`;
      } else {
        zyx_setStatus(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      zyx_setStatus('字幕解析失败', 'error');
    }
  });

  // --- AI 功能 ---
  async function zyx_extract(zyx_task) {
    if (!zyx_needSubtitles()) {
      return;
    }
    zyx_setStatus(zyx_task === 'quiz' ? '正在生成自测题…' : '正在提取知识点…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/extract', { task: zyx_task, cues: zyx_cues });
      if (zyx_result.code === 0) {
        if (zyx_task === 'quiz') {
          zyx_quiz = zyx_result.data.zyx_items || [];
          zyx_activeTab = 'quiz';
        } else {
          zyx_items = zyx_result.data.zyx_items || [];
          zyx_activeTab = 'knowledge';
        }
        document.querySelectorAll('.zyx_video_tab').forEach(function zyx_syncTab(zyx_tab) {
          zyx_tab.classList.toggle('zyx_video_tab--active', zyx_tab.dataset.zyxTab === zyx_activeTab);
        });
        zyx_renderTimeline();
        zyx_renderResult();
        zyx_setStatus(`AI 完成 ${zyx_result.data.zyx_count} 条`, 'success');
      } else {
        zyx_setStatus(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      zyx_setStatus('AI 请求失败', 'error');
    }
  }
  document.getElementById('zyx_video_extract').addEventListener('click', function zyx_onExtract() { zyx_extract('knowledge'); });
  document.getElementById('zyx_video_quiz').addEventListener('click', function zyx_onQuiz() { zyx_extract('quiz'); });

  // --- 定点提问（王牌功能）---
  document.getElementById('zyx_video_ask').addEventListener('click', async function zyx_onAsk() {
    if (!zyx_needSubtitles()) {
      return;
    }
    const zyx_questionText = zyx_question.value.trim();
    if (!zyx_questionText) {
      zyx_setStatus('请输入问题', 'error');
      return;
    }
    const zyx_seconds = Number(zyx_player.currentTime) || 0;
    zyx_setStatus('正在基于当前片段回答…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/ask-at-point', {
        question: zyx_questionText,
        seconds: zyx_seconds,
        cues: zyx_cues
      });
      if (zyx_result.code === 0) {
        zyx_qa.push({
          time: zyx_result.data.zyx_pointText,
          seconds: zyx_seconds,
          question: zyx_questionText,
          answer: zyx_result.data.zyx_reply,
          contextCount: zyx_result.data.zyx_contextCount
        });
        zyx_activeTab = 'qa';
        document.querySelectorAll('.zyx_video_tab').forEach(function zyx_syncTab(zyx_tab) {
          zyx_tab.classList.toggle('zyx_video_tab--active', zyx_tab.dataset.zyxTab === 'qa');
        });
        zyx_renderResult();
        zyx_question.value = '';
        zyx_setStatus(`回答完成（依据前后 ${zyx_result.data.zyx_contextCount} 条字幕）`, 'success');
      } else {
        zyx_setStatus(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      zyx_setStatus('定点提问失败', 'error');
    }
  });

  // --- 字幕检索 ---
  document.getElementById('zyx_video_search_btn').addEventListener('click', async function zyx_onSearch() {
    if (!zyx_needSubtitles()) {
      return;
    }
    const zyx_keywordText = zyx_keyword.value.trim();
    if (!zyx_keywordText) {
      zyx_setStatus('请输入关键词', 'error');
      return;
    }
    try {
      const zyx_result = await zyx_post('/api/video/search', { keyword: zyx_keywordText, cues: zyx_cues });
      if (zyx_result.code === 0) {
        zyx_searchHits = zyx_result.data.zyx_hits || [];
        zyx_activeTab = 'search';
        document.querySelectorAll('.zyx_video_tab').forEach(function zyx_syncTab(zyx_tab) {
          zyx_tab.classList.toggle('zyx_video_tab--active', zyx_tab.dataset.zyxTab === 'search');
        });
        zyx_renderResult();
        zyx_setStatus(`找到 ${zyx_result.data.zyx_count} 条`, 'success');
      } else {
        zyx_setStatus(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      zyx_setStatus('检索失败', 'error');
    }
  });

  // --- 导出 Markdown 笔记 ---
  document.getElementById('zyx_video_export').addEventListener('click', function zyx_onExport() {
    if (zyx_items.length === 0) {
      zyx_setStatus('请先提取知识点', 'error');
      return;
    }
    let zyx_md = '# 视频学习笔记\n\n';
    zyx_items.forEach(function zyx_addOne(zyx_item) {
      zyx_md += `- [${zyx_item.time}]（${zyx_item.type}）${zyx_item.content}\n`;
    });
    const zyx_blob = new Blob([zyx_md], { type: 'text/markdown;charset=utf-8' });
    const zyx_a = document.createElement('a');
    zyx_a.href = URL.createObjectURL(zyx_blob);
    zyx_a.download = 'zyx_video_notes.md';
    zyx_a.click();
    URL.revokeObjectURL(zyx_a.href);
    zyx_setStatus('笔记已导出', 'success');
  });

  // --- 标签页切换 ---
  document.querySelectorAll('.zyx_video_tab').forEach(function zyx_bindTab(zyx_tab) {
    zyx_tab.addEventListener('click', function zyx_onTab() {
      zyx_activeTab = zyx_tab.dataset.zyxTab;
      document.querySelectorAll('.zyx_video_tab').forEach(function zyx_syncTab(zyx_other) {
        zyx_other.classList.toggle('zyx_video_tab--active', zyx_other === zyx_tab);
      });
      zyx_renderResult();
    });
  });

  // ===== 三项创新：自动剪辑 / 定位画面 / 边看边考 =====
  const zyx_clipsBox = document.getElementById('zyx_innov_clips');
  const zyx_locateInput = document.getElementById('zyx_innov_locate_input');
  const zyx_locateResult = document.getElementById('zyx_innov_locate_result');
  const zyx_captureCanvas = document.getElementById('zyx_innov_capture');
  const zyx_quizToggle = document.getElementById('zyx_innov_quiz_toggle');
  const zyx_quizBox = document.getElementById('zyx_innov_quiz_box');
  const zyx_quizQuestion = document.getElementById('zyx_innov_quiz_question');
  const zyx_quizOptions = document.getElementById('zyx_innov_quiz_options');
  const zyx_quizFeedback = document.getElementById('zyx_innov_quiz_feedback');
  let zyx_currentClips = [];
  let zyx_currentQuiz = null;
  let zyx_quizAnswer = '';

  /** ① 自动剪辑：AI 圈片段 */
  document.getElementById('zyx_innov_highlights').addEventListener('click', async function zyx_onHighlights() {
    if (!zyx_needSubtitles()) return;
    zyx_setStatus('AI 正在挑选最佳片段…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/highlights', { cues: zyx_cues });
      console.log('[zyx][innovation] 剪辑片段结果：', zyx_result);
      if (zyx_result.code !== 0) {
        zyx_setStatus(zyx_result.msg || '选片段失败', 'error');
        return;
      }
      zyx_currentClips = zyx_result.data.zyx_clips || [];
      zyx_clipsBox.replaceChildren();
      zyx_currentClips.forEach(function zyx_addClip(zyx_clip, zyx_index) {
        const zyx_row = document.createElement('div');
        zyx_row.className = 'zyx_innov_clip';
        const zyx_range = document.createElement('span');
        zyx_range.className = 'zyx_innov_clip_range';
        zyx_range.textContent = `${zyx_clip.start} → ${zyx_clip.end}`;
        zyx_range.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_clip.seconds); });
        const zyx_title = document.createElement('span');
        zyx_title.className = 'zyx_innov_clip_title';
        zyx_title.textContent = `${zyx_index + 1}. ${zyx_clip.title}`;
        const zyx_reason = document.createElement('span');
        zyx_reason.className = 'zyx_innov_clip_reason';
        zyx_reason.textContent = zyx_clip.reason || '';
        zyx_row.append(zyx_range, zyx_title, zyx_reason);
        zyx_clipsBox.appendChild(zyx_row);
      });
      zyx_setStatus(`AI 已圈出 ${zyx_currentClips.length} 个片段`, 'success');
    } catch (zyx_error) {
      console.error('[zyx][innovation] 选片段异常：', zyx_error);
      zyx_setStatus('选片段失败', 'error');
    }
  });

  /** ① 导出剪辑视频：上传原视频 + 片段清单 */
  document.getElementById('zyx_innov_export').addEventListener('click', async function zyx_onExportClips() {
    if (zyx_currentClips.length === 0) {
      zyx_setStatus('请先点「AI 选片段」', 'error');
      return;
    }
    if (!zyx_file.files || !zyx_file.files[0]) {
      zyx_setStatus('请先选择本地视频文件（用于导出）', 'error');
      return;
    }
    zyx_setStatus('正在裁剪拼接视频…', 'loading');
    const zyx_form = new FormData();
    zyx_form.append('video', zyx_file.files[0]);
    zyx_form.append('clips', JSON.stringify(zyx_currentClips));
    try {
      const zyx_resp = await fetch('/api/video/export-clips', { method: 'POST', body: zyx_form });
      if (!zyx_resp.ok) {
        const zyx_err = await zyx_resp.json();
        zyx_setStatus(zyx_err.msg || '导出失败', 'error');
        return;
      }
      const zyx_blob = await zyx_resp.blob();
      const zyx_a = document.createElement('a');
      zyx_a.href = URL.createObjectURL(zyx_blob);
      zyx_a.download = 'zyx_highlights.mp4';
      zyx_a.click();
      URL.revokeObjectURL(zyx_a.href);
      zyx_setStatus('剪辑视频已导出', 'success');
    } catch (zyx_error) {
      console.error('[zyx][innovation] 导出异常：', zyx_error);
      zyx_setStatus('导出失败', 'error');
    }
  });

  /** ② 定位画面：问知识点 → 起止时间 → 截取该时间点画面 */
  document.getElementById('zyx_innov_locate').addEventListener('click', async function zyx_onLocate() {
    if (!zyx_needSubtitles()) return;
    const zyx_questionText = zyx_locateInput.value.trim();
    if (!zyx_questionText) {
      zyx_setStatus('请输入要定位的知识点', 'error');
      return;
    }
    zyx_setStatus('AI 正在定位视频位置…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/locate', { question: zyx_questionText, cues: zyx_cues });
      console.log('[zyx][innovation] 定位结果：', zyx_result);
      if (zyx_result.code !== 0) {
        zyx_setStatus(zyx_result.msg || '定位失败', 'error');
        return;
      }
      const zyx_data = zyx_result.data;
      zyx_locateResult.replaceChildren();
      const zyx_card = document.createElement('div');
      zyx_card.className = 'zyx_innov_locate_card';
      const zyx_head = document.createElement('p');
      const zyx_range = document.createElement('span');
      zyx_range.className = 'zyx_innov_locate_range';
      zyx_range.textContent = `${zyx_data.zyx_start} → ${zyx_data.zyx_end}`;
      zyx_range.addEventListener('click', function zyx_onJump() { zyx_seek(zyx_data.zyx_seconds); });
      zyx_head.append(zyx_range, document.createTextNode(zyx_data.zyx_title || zyx_questionText));
      zyx_card.appendChild(zyx_head);
      const zyx_evidence = document.createElement('p');
      zyx_evidence.textContent = `依据字幕：${zyx_data.zyx_evidence || '无'}`;
      zyx_card.appendChild(zyx_evidence);
      zyx_locateResult.appendChild(zyx_card);

      // 截帧：先把视频跳到起点，再画到 canvas
      zyx_player.currentTime = zyx_data.zyx_seconds;
      zyx_player.addEventListener('seeked', function zyx_onSeeked() {
        zyx_player.removeEventListener('seeked', zyx_onSeeked);
        if (!zyx_player.videoWidth) return;
        zyx_captureCanvas.width = 480;
        zyx_captureCanvas.height = Math.round(480 * zyx_player.videoHeight / zyx_player.videoWidth);
        zyx_captureCanvas.getContext('2d').drawImage(zyx_player, 0, 0, zyx_captureCanvas.width, zyx_captureCanvas.height);
        const zyx_img = document.createElement('img');
        zyx_img.className = 'zyx_innov_locate_shot';
        zyx_img.src = zyx_captureCanvas.toDataURL('image/jpeg', 0.8);
        zyx_img.alt = '定位到的画面';
        zyx_card.appendChild(zyx_img);
      });
      zyx_setStatus(zyx_data.zyx_found ? `定位到 ${zyx_data.zyx_start} → ${zyx_data.zyx_end}` : '字幕中未找到该知识点', zyx_data.zyx_found ? 'success' : 'error');
    } catch (zyx_error) {
      console.error('[zyx][innovation] 定位异常：', zyx_error);
      zyx_setStatus('定位失败', 'error');
    }
  });

  /** ③ 边看边考：视频暂停时出题，答对才继续播放 */
  async function zyx_askQuizAtPoint() {
    if (!zyx_needSubtitles()) return;
    const zyx_seconds = Number(zyx_player.currentTime) || 0;
    zyx_setStatus('AI 正在出随堂题…', 'loading');
    try {
      const zyx_result = await zyx_post('/api/video/quiz-at-point', { seconds: zyx_seconds, cues: zyx_cues });
      console.log('[zyx][innovation] 随堂题：', zyx_result);
      if (zyx_result.code !== 0) {
        zyx_setStatus(zyx_result.msg || '出题失败', 'error');
        return;
      }
      zyx_currentQuiz = zyx_result.data;
      zyx_quizAnswer = '';
      zyx_quizBox.classList.remove('zyx_innov_hidden');
      zyx_quizQuestion.textContent = `【${zyx_result.data.zyx_time}】${zyx_result.data.zyx_question}`;
      zyx_quizFeedback.textContent = '';
      zyx_quizOptions.replaceChildren();
      (zyx_result.data.zyx_options || []).forEach(function zyx_addOption(zyx_option, zyx_index) {
        const zyx_optText = String(zyx_option).trim();
        const zyx_letter = String.fromCharCode(65 + zyx_index);
        const zyx_btn = document.createElement('button');
        zyx_btn.type = 'button';
        zyx_btn.className = 'zyx_innov_quiz_option';
        zyx_btn.textContent = `${zyx_letter}. ${zyx_optText.replace(/^[A-D][.、：:]\s*/, '')}`;
        zyx_btn.addEventListener('click', function zyx_onPick() {
          zyx_quizAnswer = zyx_letter;
          zyx_quizOptions.querySelectorAll('.zyx_innov_quiz_option').forEach(function zyx_clearOpt(zyx_other) {
            zyx_other.classList.remove('zyx_innov_quiz_option--selected');
          });
          zyx_btn.classList.add('zyx_innov_quiz_option--selected');
        });
        zyx_quizOptions.appendChild(zyx_btn);
      });
      zyx_setStatus(`随堂题已出（${zyx_result.data.zyx_contextCount} 条字幕）`, 'success');
    } catch (zyx_error) {
      console.error('[zyx][innovation] 出题异常：', zyx_error);
      zyx_setStatus('出题失败', 'error');
    }
  }

  zyx_player.addEventListener('pause', function zyx_onPause() {
    if (zyx_quizToggle.checked && !zyx_currentQuiz && !zyx_player.ended) {
      zyx_askQuizAtPoint();
    }
  });

  document.getElementById('zyx_innov_quiz_submit').addEventListener('click', function zyx_onSubmitQuiz() {
    if (!zyx_currentQuiz) return;
    if (!zyx_quizAnswer) {
      zyx_quizFeedback.textContent = '请先选择一个答案';
      return;
    }
    if (zyx_quizAnswer === zyx_currentQuiz.zyx_answer) {
      zyx_quizFeedback.textContent = `✅ 答对了！${zyx_currentQuiz.zyx_explain || ''} 视频继续播放。`;
      zyx_currentQuiz = null;
      zyx_quizBox.classList.add('zyx_innov_hidden');
      zyx_player.play().catch(function zyx_ignore() {});
    } else {
      zyx_quizFeedback.textContent = `❌ 还不对，再看一遍这段。提示：${zyx_currentQuiz.zyx_explain || '结合字幕想想'}`;
      zyx_seek(zyx_currentQuiz.zyx_seconds);
    }
  });

  document.getElementById('zyx_innov_quiz_skip').addEventListener('click', function zyx_onSkipQuiz() {
    zyx_currentQuiz = null;
    zyx_quizBox.classList.add('zyx_innov_hidden');
    zyx_player.play().catch(function zyx_ignore() {});
  });

  zyx_quizToggle.addEventListener('change', function zyx_onToggle() {
    if (!zyx_quizToggle.checked) {
      zyx_currentQuiz = null;
      zyx_quizBox.classList.add('zyx_innov_hidden');
    }
  });

  zyx_renderTimeline();
  zyx_renderResult();
})();
