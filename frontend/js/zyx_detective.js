/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：deepseek-flash

【文件职责】
  「AI 迷雾侦探社」前端交互：
  1. 载入内置案件，或让后端 AI 即时生成一桩新案件；
  2. 搜查地点、收集线索、选择嫌疑人多轮审问、点线索出示证据；
  3. 请求 AI 侦探助手给提示，最后指认真凶并展示结案陈词与评分。

【核心思路】
  - 真相不在前端：页面只拿到公开档案，凶手/动机/手法都存在后端 Map；
  - 每个嫌疑人单独维护一份 messages，切换嫌疑人不会串台；
  - 出示证据时把 evidenceId 一起发给后端，由后端拼进嫌疑人的人设上下文；
  - 所有服务器返回都打印到控制台，方便课堂演示时现场查看。
*/
'use strict';

(function zyx_initDetective() {
  // ==================== DOM 引用 ====================
  const zyx_start = document.getElementById('zyx_detective_start');
  const zyx_game = document.getElementById('zyx_detective_game');
  const zyx_status = document.getElementById('zyx_detective_status');
  const zyx_gameStatus = document.getElementById('zyx_detective_game_status');
  const zyx_model = document.getElementById('zyx_detective_model');
  const zyx_themeInput = document.getElementById('zyx_detective_theme');
  const zyx_difficultySelect = document.getElementById('zyx_detective_difficulty');
  const zyx_demoBtn = document.getElementById('zyx_detective_demo');
  const zyx_generateBtn = document.getElementById('zyx_detective_generate');
  const zyx_generateTip = document.getElementById('zyx_detective_generate_tip');
  const zyx_loading = document.getElementById('zyx_detective_loading');
  const zyx_loadingText = document.getElementById('zyx_detective_loading_text');

  const zyx_titleOut = document.getElementById('zyx_detective_title');
  const zyx_subtitleOut = document.getElementById('zyx_detective_subtitle');
  const zyx_difficultyOut = document.getElementById('zyx_detective_difficulty_out');
  const zyx_victimOut = document.getElementById('zyx_detective_victim');
  const zyx_timeOut = document.getElementById('zyx_detective_time');
  const zyx_placeOut = document.getElementById('zyx_detective_place');
  const zyx_introOut = document.getElementById('zyx_detective_intro');
  const zyx_foundOut = document.getElementById('zyx_detective_found');
  const zyx_notice = document.getElementById('zyx_detective_notice');
  const zyx_clueCountOut = document.getElementById('zyx_detective_clue_count');
  const zyx_questionCountOut = document.getElementById('zyx_detective_question_count');
  const zyx_hintCountOut = document.getElementById('zyx_detective_hint_count');

  const zyx_locationsOut = document.getElementById('zyx_detective_locations');
  const zyx_searchResult = document.getElementById('zyx_detective_search_result');
  const zyx_cluesOut = document.getElementById('zyx_detective_clues');
  const zyx_suspectsOut = document.getElementById('zyx_detective_suspects');
  const zyx_profile = document.getElementById('zyx_detective_profile');
  const zyx_chat = document.getElementById('zyx_detective_chat');
  const zyx_evidenceBar = document.getElementById('zyx_detective_evidence_bar');
  const zyx_evidenceName = document.getElementById('zyx_detective_evidence_name');
  const zyx_evidenceClear = document.getElementById('zyx_detective_evidence_clear');
  const zyx_input = document.getElementById('zyx_detective_input');
  const zyx_form = document.getElementById('zyx_detective_form');
  const zyx_chatTip = document.getElementById('zyx_detective_chat_tip');
  const zyx_hintBtn = document.getElementById('zyx_detective_hint_btn');
  const zyx_hintOut = document.getElementById('zyx_detective_hint_out');
  const zyx_accusePanel = document.getElementById('zyx_detective_accuse_panel');
  const zyx_accuseSelect = document.getElementById('zyx_detective_accuse_select');
  const zyx_accuseBtn = document.getElementById('zyx_detective_accuse_btn');
  const zyx_accuseOpen = document.getElementById('zyx_detective_accuse_open');
  const zyx_newBtn = document.getElementById('zyx_detective_new');

  const zyx_result = document.getElementById('zyx_detective_result');
  const zyx_resultKicker = document.getElementById('zyx_detective_result_kicker');
  const zyx_resultTitle = document.getElementById('zyx_detective_result_title');
  const zyx_rank = document.getElementById('zyx_detective_rank');
  const zyx_score = document.getElementById('zyx_detective_score');
  const zyx_evidenceScore = document.getElementById('zyx_detective_evidence_score');
  const zyx_culprit = document.getElementById('zyx_detective_culprit');
  const zyx_motive = document.getElementById('zyx_detective_motive');
  const zyx_method = document.getElementById('zyx_detective_method');
  const zyx_explanation = document.getElementById('zyx_detective_explanation');
  const zyx_keyClues = document.getElementById('zyx_detective_key_clues');
  const zyx_report = document.getElementById('zyx_detective_report');
  const zyx_resultClose = document.getElementById('zyx_detective_result_close');
  const zyx_restart = document.getElementById('zyx_detective_restart');

  if (!zyx_demoBtn || !zyx_game || !zyx_form) {
    return;
  }

  // ==================== 页面状态 ====================
  let zyx_caseId = '';
  let zyx_case = null;
  let zyx_foundClues = [];
  let zyx_searchedLocations = {};
  let zyx_chats = {};
  let zyx_currentSuspectId = '';
  let zyx_evidenceId = '';
  let zyx_questionCount = 0;
  let zyx_hintCount = 0;
  let zyx_busy = false;
  let zyx_waiting = false;
  let zyx_waitingSuspectId = '';
  let zyx_gameOver = false;
  let zyx_loadingTimer = 0;

  /**
   * 清空一局的所有前端状态。
   * 注意：真正的案件真相在后端，这里清掉的只是"玩家面前的公开信息"。
   */
  function zyx_resetState() {
    zyx_caseId = '';
    zyx_case = null;
    zyx_foundClues = [];
    zyx_searchedLocations = {};
    zyx_chats = {};
    zyx_currentSuspectId = '';
    zyx_evidenceId = '';
    zyx_questionCount = 0;
    zyx_hintCount = 0;
    zyx_busy = false;
    zyx_waiting = false;
    zyx_waitingSuspectId = '';
    zyx_gameOver = false;
  }

  /** 同时更新开始页和游戏页顶部的状态徽章 */
  function zyx_setStatus(zyx_text, zyx_type) {
    const zyx_class = zyx_type
      ? `zyx_chat_status zyx_chat_status--${zyx_type}`
      : 'zyx_chat_status';
    zyx_status.textContent = zyx_text;
    zyx_status.className = zyx_class;
    zyx_gameStatus.textContent = zyx_text;
    zyx_gameStatus.className = zyx_class;
  }

  /** 更新审讯框下方的小提示，错误时变红 */
  function zyx_setTip(zyx_text, zyx_type) {
    zyx_chatTip.textContent = zyx_text || '';
    zyx_chatTip.style.color = zyx_type === 'error'
      ? 'var(--zyx_det_red)'
      : zyx_type === 'success'
        ? 'var(--zyx_det_green)'
        : 'var(--zyx_det_muted)';
  }

  /** 统一 POST 请求：打印返回数据，code 非 0 直接抛错 */
  async function zyx_post(zyx_url, zyx_payload) {
    const zyx_response = await fetch(zyx_url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(zyx_payload)
    });
    const zyx_json = await zyx_response.json();
    console.log('[zyx][detective]', zyx_url, zyx_json);
    if (zyx_json.code !== 0) {
      throw new Error(zyx_json.msg || '请求失败');
    }
    return zyx_json.data;
  }

  /** 统一 GET 请求 */
  async function zyx_get(zyx_url) {
    const zyx_response = await fetch(zyx_url);
    const zyx_json = await zyx_response.json();
    console.log('[zyx][detective]', zyx_url, zyx_json);
    if (zyx_json.code !== 0) {
      throw new Error(zyx_json.msg || '请求失败');
    }
    return zyx_json.data;
  }

  /** 显示"AI 正在写案子"的遮罩，并轮换提示文案 */
  function zyx_showLoading() {
    zyx_loading.classList.remove('zyx_detective_hidden');
    zyx_generateBtn.disabled = true;
    zyx_demoBtn.disabled = true;
    const zyx_steps = ['设计嫌疑人…', '铺设线索…', '藏好真相…', '检查时间线…'];
    let zyx_step = 0;
    zyx_loadingText.textContent = zyx_steps[0];
    if (zyx_loadingTimer) {
      clearInterval(zyx_loadingTimer);
    }
    zyx_loadingTimer = window.setInterval(function zyx_nextStep() {
      zyx_step = (zyx_step + 1) % zyx_steps.length;
      zyx_loadingText.textContent = zyx_steps[zyx_step];
    }, 2500);
  }

  /** 隐藏生成遮罩并恢复按钮 */
  function zyx_hideLoading() {
    zyx_loading.classList.add('zyx_detective_hidden');
    zyx_generateBtn.disabled = false;
    zyx_demoBtn.disabled = false;
    if (zyx_loadingTimer) {
      clearInterval(zyx_loadingTimer);
      zyx_loadingTimer = 0;
    }
  }

  /** 按 id 找当前案件的嫌疑人（公开档案） */
  function zyx_getSuspect(zyx_id) {
    if (!zyx_case) {
      return null;
    }
    return zyx_case.zyx_suspects.find(function zyx_find(zyx_item) {
      return zyx_item.zyx_id === zyx_id;
    }) || null;
  }

  /** 把案件公开档案填进页面 */
  function zyx_renderCase() {
    zyx_titleOut.textContent = zyx_case.zyx_title;
    zyx_subtitleOut.textContent = zyx_case.zyx_subtitle || '';
    zyx_difficultyOut.textContent = zyx_case.zyx_difficulty || '★★☆';
    zyx_victimOut.textContent = `${zyx_case.zyx_victim.zyx_name}（${zyx_case.zyx_victim.zyx_identity}）`;
    zyx_timeOut.textContent = zyx_case.zyx_time || '—';
    zyx_placeOut.textContent = zyx_case.zyx_place || '—';
    zyx_introOut.textContent = zyx_case.zyx_intro || '';
    zyx_foundOut.textContent = zyx_case.zyx_victim.zyx_found || '';
    zyx_searchResult.textContent = '选择一处地点开始搜查。';
    zyx_hintOut.textContent = '提示会出现在这里。';
    zyx_setTip('先搜查现场，再选择嫌疑人问话。');

    if (zyx_case.zyx_notice) {
      zyx_notice.textContent = zyx_case.zyx_notice;
      zyx_notice.classList.remove('zyx_detective_hidden');
    } else {
      zyx_notice.classList.add('zyx_detective_hidden');
    }

    zyx_accuseBtn.disabled = false;
    zyx_accuseOpen.disabled = false;
    zyx_accuseBtn.textContent = '提交指认';
    zyx_accuseOpen.textContent = '指认真凶';

    zyx_renderLocations();
    zyx_renderSuspects();
    zyx_renderClues();
    zyx_updateStats();
  }

  /** 渲染左侧搜查地点按钮，已搜查过的显示次数 */
  function zyx_renderLocations() {
    zyx_locationsOut.innerHTML = '';
    zyx_case.zyx_locations.forEach(function zyx_oneLocation(zyx_location) {
      const zyx_btn = document.createElement('button');
      zyx_btn.type = 'button';
      zyx_btn.className = 'zyx_detective_location';
      zyx_btn.dataset.zyxLocation = zyx_location.zyx_id;

      const zyx_info = document.createElement('span');
      const zyx_name = document.createElement('strong');
      zyx_name.textContent = zyx_location.zyx_name;
      const zyx_desc = document.createElement('small');
      zyx_desc.textContent = zyx_location.zyx_desc;
      zyx_info.appendChild(zyx_name);
      zyx_info.appendChild(zyx_desc);

      const zyx_state = document.createElement('span');
      zyx_state.className = 'zyx_detective_location_state';
      const zyx_count = zyx_searchedLocations[zyx_location.zyx_id] || 0;
      if (zyx_count > 0) {
        zyx_btn.classList.add('zyx_detective_location--searched');
        zyx_state.textContent = `已搜 ${zyx_count}`;
      } else {
        zyx_state.textContent = '搜查';
      }

      zyx_btn.appendChild(zyx_info);
      zyx_btn.appendChild(zyx_state);
      zyx_locationsOut.appendChild(zyx_btn);
    });
  }

  /** 渲染顶部嫌疑人按钮，并填充右栏指认下拉框 */
  function zyx_renderSuspects() {
    zyx_suspectsOut.innerHTML = '';
    zyx_accuseSelect.innerHTML = '';
    zyx_case.zyx_suspects.forEach(function zyx_oneSuspect(zyx_suspect) {
      const zyx_btn = document.createElement('button');
      zyx_btn.type = 'button';
      zyx_btn.className = 'zyx_detective_suspect';
      zyx_btn.dataset.zyxSuspect = zyx_suspect.zyx_id;

      const zyx_avatar = document.createElement('span');
      zyx_avatar.className = 'zyx_detective_avatar';
      zyx_avatar.textContent = zyx_suspect.zyx_name.slice(0, 1);
      const zyx_name = document.createElement('span');
      zyx_name.textContent = zyx_suspect.zyx_name;

      zyx_btn.appendChild(zyx_avatar);
      zyx_btn.appendChild(zyx_name);
      zyx_suspectsOut.appendChild(zyx_btn);

      const zyx_option = document.createElement('option');
      zyx_option.value = zyx_suspect.zyx_id;
      zyx_option.textContent = `${zyx_suspect.zyx_name}（${zyx_suspect.zyx_identity}）`;
      zyx_accuseSelect.appendChild(zyx_option);
    });
  }

  /** 切换当前审问对象，并刷新高亮、档案和聊天记录 */
  function zyx_selectSuspect(zyx_id) {
    if (!zyx_getSuspect(zyx_id)) {
      return;
    }
    zyx_currentSuspectId = zyx_id;
    zyx_suspectsOut.querySelectorAll('[data-zyx-suspect]').forEach(function zyx_sync(zyx_btn) {
      zyx_btn.classList.toggle('zyx_detective_suspect--active', zyx_btn.dataset.zyxSuspect === zyx_id);
    });
    zyx_renderProfile();
    zyx_renderChat();
  }

  /** 渲染当前嫌疑人的公开档案 */
  function zyx_renderProfile() {
    const zyx_suspect = zyx_getSuspect(zyx_currentSuspectId);
    zyx_profile.innerHTML = '';
    if (!zyx_suspect) {
      return;
    }
    const zyx_head = document.createElement('div');
    zyx_head.className = 'zyx_detective_profile_head';
    const zyx_name = document.createElement('strong');
    zyx_name.textContent = zyx_suspect.zyx_name;
    const zyx_identity = document.createElement('span');
    zyx_identity.textContent = zyx_suspect.zyx_identity;
    zyx_head.appendChild(zyx_name);
    zyx_head.appendChild(zyx_identity);
    zyx_profile.appendChild(zyx_head);

    const zyx_lines = [
      ['性格', zyx_suspect.zyx_personality],
      ['公开说辞', zyx_suspect.zyx_alibi],
      ['与死者关系', zyx_suspect.zyx_relation],
      ['公开信息', zyx_suspect.zyx_public]
    ];
    zyx_lines.forEach(function zyx_addLine(zyx_line) {
      if (!zyx_line[1]) {
        return;
      }
      const zyx_p = document.createElement('p');
      const zyx_label = document.createElement('b');
      zyx_label.textContent = `${zyx_line[0]}：`;
      zyx_p.appendChild(zyx_label);
      zyx_p.appendChild(document.createTextNode(zyx_line[1]));
      zyx_profile.appendChild(zyx_p);
    });
  }

  /** 渲染当前嫌疑人的聊天记录；等待回答时显示"正在斟酌措辞" */
  function zyx_renderChat() {
    const zyx_suspect = zyx_getSuspect(zyx_currentSuspectId);
    zyx_chat.innerHTML = '';
    if (!zyx_suspect) {
      return;
    }
    const zyx_messages = zyx_chats[zyx_suspect.zyx_id] || [];
    if (zyx_messages.length === 0) {
      const zyx_placeholder = document.createElement('div');
      zyx_placeholder.className = 'zyx_detective_chat_placeholder';
      zyx_placeholder.textContent = `你坐在${zyx_suspect.zyx_name}对面。${zyx_suspect.zyx_personality}\n\n问点什么？`;
      zyx_chat.appendChild(zyx_placeholder);
    }
    zyx_messages.forEach(function zyx_bubble(zyx_message) {
      const zyx_div = document.createElement('div');
      zyx_div.className = zyx_message.role === 'user'
        ? 'zyx_detective_bubble zyx_detective_bubble--user'
        : 'zyx_detective_bubble zyx_detective_bubble--ai';
      zyx_div.textContent = zyx_message.content;
      zyx_chat.appendChild(zyx_div);
    });
    if (zyx_waiting && zyx_waitingSuspectId === zyx_suspect.zyx_id) {
      const zyx_typing = document.createElement('div');
      zyx_typing.className = 'zyx_detective_bubble zyx_detective_bubble--ai zyx_detective_bubble--typing';
      zyx_typing.textContent = `${zyx_suspect.zyx_name}正在斟酌措辞…`;
      zyx_chat.appendChild(zyx_typing);
    }
    zyx_chat.scrollTop = zyx_chat.scrollHeight;
  }

  /** 渲染线索板；点击某条线索即把它设为待出示证据 */
  function zyx_renderClues() {
    zyx_cluesOut.innerHTML = '';
    if (zyx_foundClues.length === 0) {
      const zyx_empty = document.createElement('p');
      zyx_empty.className = 'zyx_detective_empty';
      zyx_empty.textContent = '还没有找到线索。先去左边搜查几个地点。';
      zyx_cluesOut.appendChild(zyx_empty);
      zyx_updateEvidenceBar();
      return;
    }
    zyx_foundClues.forEach(function zyx_oneClue(zyx_clue) {
      const zyx_card = document.createElement('div');
      zyx_card.className = 'zyx_detective_clue';
      if (zyx_evidenceId === zyx_clue.zyx_id) {
        zyx_card.classList.add('zyx_detective_clue--active');
      }
      zyx_card.dataset.zyxClue = zyx_clue.zyx_id;

      const zyx_head = document.createElement('h3');
      zyx_head.textContent = zyx_clue.zyx_title;
      const zyx_mark = document.createElement('span');
      zyx_mark.textContent = zyx_evidenceId === zyx_clue.zyx_id ? '已选中' : '点击出示';
      zyx_head.appendChild(zyx_mark);

      const zyx_detail = document.createElement('p');
      zyx_detail.textContent = zyx_clue.zyx_detail;
      zyx_card.appendChild(zyx_head);
      zyx_card.appendChild(zyx_detail);
      zyx_cluesOut.appendChild(zyx_card);
    });
    zyx_updateEvidenceBar();
  }

  /** 同步"将出示证据"提示条 */
  function zyx_updateEvidenceBar() {
    if (!zyx_evidenceId) {
      zyx_evidenceBar.classList.add('zyx_detective_hidden');
      return;
    }
    const zyx_clue = zyx_foundClues.find(function zyx_find(zyx_item) {
      return zyx_item.zyx_id === zyx_evidenceId;
    });
    if (!zyx_clue) {
      zyx_evidenceId = '';
      zyx_evidenceBar.classList.add('zyx_detective_hidden');
      return;
    }
    zyx_evidenceName.textContent = zyx_clue.zyx_title;
    zyx_evidenceBar.classList.remove('zyx_detective_hidden');
  }

  /** 刷新顶部的线索数 / 提问数 / 提示数 */
  function zyx_updateStats() {
    if (!zyx_case) {
      return;
    }
    zyx_clueCountOut.textContent = `${zyx_foundClues.length}/${zyx_case.zyx_clueCount}`;
    zyx_questionCountOut.textContent = zyx_questionCount;
    zyx_hintCountOut.textContent = zyx_hintCount;
  }

  /** 进入游戏：把开始页换成审讯界面并选中第一个嫌疑人 */
  function zyx_enterGame(zyx_data) {
    zyx_resetState();
    zyx_caseId = zyx_data.zyx_caseId;
    zyx_case = zyx_data.zyx_case;
    zyx_case.zyx_suspects.forEach(function zyx_initChat(zyx_suspect) {
      zyx_chats[zyx_suspect.zyx_id] = [];
    });
    if (zyx_data.zyx_model) {
      zyx_model.textContent = zyx_data.zyx_model;
    }
    zyx_start.classList.add('zyx_detective_hidden');
    zyx_game.classList.remove('zyx_detective_hidden');
    zyx_renderCase();
    zyx_selectSuspect(zyx_case.zyx_suspects[0].zyx_id);
    zyx_setStatus('案件已就绪', 'success');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** 载入内置案件 */
  async function zyx_startDemo() {
    if (zyx_busy) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus('正在载入案件…', 'loading');
    try {
      const zyx_data = await zyx_get('/api/detective/demo');
      zyx_enterGame(zyx_data);
    } catch (zyx_error) {
      console.error('[zyx][detective] 载入内置案件失败：', zyx_error);
      zyx_setStatus(/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
        ? '案件载入失败，请确认 8029 后端已启动'
        : '案件载入失败，请刷新页面或稍后重试', 'error');
    } finally {
      zyx_busy = false;
    }
  }

  /** 让后端 AI 即时生成一桩新案件 */
  async function zyx_generateCase() {
    if (zyx_busy) {
      return;
    }
    const zyx_theme = zyx_themeInput.value.trim() || '校园悬疑';
    const zyx_difficulty = zyx_difficultySelect.value;
    zyx_busy = true;
    zyx_showLoading();
    zyx_setStatus('AI 正在生成案件…', 'loading');
    try {
      const zyx_data = await zyx_post('/api/detective/case', {
        theme: zyx_theme,
        difficulty: zyx_difficulty
      });
      zyx_hideLoading();
      zyx_enterGame(zyx_data);
      if (zyx_data.zyx_fallback) {
        zyx_setStatus('AI 生成失败，已切换内置案件', 'info');
      } else {
        zyx_setStatus('AI 案件生成成功', 'success');
      }
    } catch (zyx_error) {
      zyx_hideLoading();
      console.error('[zyx][detective] 生成案件失败：', zyx_error);
      zyx_setStatus('生成失败：' + zyx_error.message, 'error');
      zyx_generateTip.textContent = '生成失败，可以先玩内置案件。';
    } finally {
      zyx_busy = false;
    }
  }

  /** 搜查某个地点，成功后把新线索加入线索板 */
  async function zyx_search(zyx_locationId) {
    if (!zyx_case || zyx_busy || zyx_gameOver) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus('正在搜查…', 'loading');
    zyx_searchResult.textContent = '你放慢脚步，仔细查看四周…';
    try {
      const zyx_data = await zyx_post('/api/detective/search', {
        zyx_caseId: zyx_caseId,
        zyx_locationId: zyx_locationId,
        zyx_foundClueIds: zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; })
      });
      if (zyx_data.zyx_clue) {
        const zyx_exists = zyx_foundClues.some(function zyx_same(zyx_clue) {
          return zyx_clue.zyx_id === zyx_data.zyx_clue.zyx_id;
        });
        if (!zyx_exists) {
          zyx_foundClues.push(zyx_data.zyx_clue);
        }
        zyx_searchedLocations[zyx_locationId] = (zyx_searchedLocations[zyx_locationId] || 0) + 1;
        zyx_searchResult.textContent = `${zyx_data.zyx_narration}\n\n【${zyx_data.zyx_clue.zyx_title}】${zyx_data.zyx_clue.zyx_detail}`;
        zyx_setStatus('发现新线索', 'success');
      } else {
        zyx_searchResult.textContent = zyx_data.zyx_narration || '没有发现新的线索。';
        zyx_setStatus('没有新的线索', 'info');
      }
      zyx_renderLocations();
      zyx_renderClues();
      zyx_updateStats();
    } catch (zyx_error) {
      console.error('[zyx][detective] 搜查失败：', zyx_error);
      zyx_searchResult.textContent = '搜查失败：' + zyx_error.message;
      zyx_setStatus('搜查失败', 'error');
    } finally {
      zyx_busy = false;
    }
  }

  /** 向当前嫌疑人发问；如果选了证据，一并带给后端 */
  async function zyx_sendQuestion(zyx_event) {
    if (zyx_event) {
      zyx_event.preventDefault();
    }
    if (!zyx_case || !zyx_currentSuspectId || zyx_busy || zyx_gameOver) {
      return;
    }
    const zyx_text = zyx_input.value.trim();
    if (!zyx_text) {
      zyx_setTip('请先输入一个问题。', 'error');
      return;
    }
    const zyx_suspect = zyx_getSuspect(zyx_currentSuspectId);
    if (!zyx_suspect) {
      return;
    }
    const zyx_messages = zyx_chats[zyx_suspect.zyx_id];
    zyx_messages.push({ role: 'user', content: zyx_text });
    zyx_input.value = '';
    zyx_questionCount += 1;
    zyx_updateStats();
    zyx_renderChat();

    zyx_busy = true;
    zyx_waiting = true;
    zyx_waitingSuspectId = zyx_suspect.zyx_id;
    zyx_setStatus('正在审问…', 'loading');
    zyx_setTip(`正在等待${zyx_suspect.zyx_name}回答…`);
    zyx_renderChat();

    const zyx_evidenceToShow = zyx_evidenceId;
    try {
      const zyx_data = await zyx_post('/api/detective/interrogate', {
        zyx_caseId: zyx_caseId,
        zyx_suspectId: zyx_suspect.zyx_id,
        messages: zyx_messages,
        zyx_foundClueIds: zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; }),
        zyx_evidenceId: zyx_evidenceToShow
      });
      zyx_messages.push({ role: 'assistant', content: zyx_data.zyx_reply || '……' });
      if (zyx_evidenceToShow) {
        zyx_evidenceId = '';
        zyx_renderClues();
      }
      if (zyx_data.zyx_model) {
        zyx_model.textContent = zyx_data.zyx_model;
      }
      zyx_setStatus('审问完成', 'success');
      zyx_setTip(`已获得${zyx_suspect.zyx_name}的回答。`, 'success');
    } catch (zyx_error) {
      console.error('[zyx][detective] 审问失败：', zyx_error);
      zyx_setStatus('审问失败', 'error');
      zyx_setTip('审问失败：' + zyx_error.message, 'error');
    } finally {
      zyx_busy = false;
      zyx_waiting = false;
      zyx_waitingSuspectId = '';
      zyx_renderChat();
    }
  }

  /** 让 AI 侦探助手给一句不剧透的提示 */
  async function zyx_askHint() {
    if (!zyx_case || zyx_busy || zyx_gameOver) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus('侦探助手正在思考…', 'loading');
    zyx_hintOut.textContent = '正在整理线索…';
    try {
      const zyx_data = await zyx_post('/api/detective/hint', {
        zyx_caseId: zyx_caseId,
        zyx_foundClueIds: zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; })
      });
      zyx_hintCount += 1;
      zyx_hintOut.textContent = zyx_data.zyx_hint || '再仔细看看现场。';
      zyx_updateStats();
      zyx_setStatus('提示已生成', 'success');
      if (zyx_data.zyx_model) {
        zyx_model.textContent = zyx_data.zyx_model;
      }
    } catch (zyx_error) {
      console.error('[zyx][detective] 获取提示失败：', zyx_error);
      zyx_hintOut.textContent = '提示获取失败：' + zyx_error.message;
      zyx_setStatus('提示获取失败', 'error');
    } finally {
      zyx_busy = false;
    }
  }

  /** 指认真凶：后端判定对错，AI 写结案陈词 */
  async function zyx_accuse() {
    if (!zyx_case || zyx_busy || zyx_gameOver) {
      return;
    }
    const zyx_accusedId = zyx_accuseSelect.value;
    const zyx_accused = zyx_getSuspect(zyx_accusedId);
    if (!zyx_accused) {
      zyx_setTip('请选择要指认的嫌疑人。', 'error');
      return;
    }
    const zyx_ok = window.confirm(`你确定指认 ${zyx_accused.zyx_name} 为真凶吗？指认后本局结束。`);
    if (!zyx_ok) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus('正在公布真相…', 'loading');
    try {
      const zyx_data = await zyx_post('/api/detective/accuse', {
        zyx_caseId: zyx_caseId,
        zyx_accusedId: zyx_accusedId,
        zyx_foundClueIds: zyx_foundClues.map(function zyx_id(zyx_clue) { return zyx_clue.zyx_id; }),
        zyx_questionCount: zyx_questionCount,
        zyx_hintCount: zyx_hintCount
      });
      zyx_gameOver = true;
      zyx_showResult(zyx_data);
      zyx_setStatus(zyx_data.zyx_correct ? '指认正确' : '指认错误', zyx_data.zyx_correct ? 'success' : 'error');
      if (zyx_data.zyx_model) {
        zyx_model.textContent = zyx_data.zyx_model;
      }
    } catch (zyx_error) {
      console.error('[zyx][detective] 指认失败：', zyx_error);
      zyx_setStatus('指认失败', 'error');
      zyx_setTip('指认失败：' + zyx_error.message, 'error');
    } finally {
      zyx_busy = false;
    }
  }

  /** 用后端返回的真相、评分与结案陈词填充弹窗 */
  function zyx_showResult(zyx_data) {
    zyx_resultKicker.textContent = zyx_data.zyx_correct ? 'CASE CLOSED' : 'WRONG SUSPECT';
    zyx_resultTitle.textContent = zyx_data.zyx_correct ? '真相大白' : '指认失败';
    zyx_rank.textContent = zyx_data.zyx_rank || 'D';
    zyx_score.textContent = zyx_data.zyx_score;
    zyx_evidenceScore.textContent = `关键线索 ${zyx_data.zyx_foundKeyCount}/${zyx_data.zyx_totalKeyCount}`;
    zyx_culprit.textContent = zyx_data.zyx_culpritName || '';
    zyx_motive.textContent = zyx_data.zyx_motive || '';
    zyx_method.textContent = zyx_data.zyx_method || '';
    zyx_explanation.textContent = zyx_data.zyx_explanation || '';
    zyx_report.textContent = zyx_data.zyx_report || '';

    zyx_keyClues.innerHTML = '';
    (zyx_data.zyx_keyClues || []).forEach(function zyx_oneKey(zyx_clue) {
      const zyx_div = document.createElement('div');
      zyx_div.className = 'zyx_detective_key_clue';
      const zyx_strong = document.createElement('strong');
      zyx_strong.textContent = `${zyx_clue.zyx_title}：`;
      zyx_div.appendChild(zyx_strong);
      zyx_div.appendChild(document.createTextNode(zyx_clue.zyx_detail));
      zyx_keyClues.appendChild(zyx_div);
    });

    zyx_result.classList.remove('zyx_detective_hidden');
    zyx_accuseBtn.disabled = true;
    zyx_accuseOpen.disabled = true;
    zyx_accuseBtn.textContent = '本局已结案';
    zyx_accuseOpen.textContent = '本局已结案';
  }

  /** 关闭结案弹窗，回到现场查看线索 */
  function zyx_closeResult() {
    zyx_result.classList.add('zyx_detective_hidden');
  }

  /** 回到开始页，清空本局所有前端状态 */
  function zyx_resetToStart() {
    if (zyx_busy) {
      return;
    }
    zyx_result.classList.add('zyx_detective_hidden');
    zyx_game.classList.add('zyx_detective_hidden');
    zyx_start.classList.remove('zyx_detective_hidden');
    zyx_resetState();
    zyx_setStatus('就绪', '');
    zyx_setTip('');
    zyx_generateTip.textContent = '生成通常需要 10–30 秒，失败会自动切换到内置案件。';
    zyx_themeInput.value = '';
    zyx_input.value = '';
    zyx_evidenceBar.classList.add('zyx_detective_hidden');
    zyx_accuseBtn.disabled = false;
    zyx_accuseOpen.disabled = false;
    zyx_accuseBtn.textContent = '提交指认';
    zyx_accuseOpen.textContent = '指认真凶';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==================== 事件绑定 ====================
  zyx_demoBtn.addEventListener('click', zyx_startDemo);
  zyx_generateBtn.addEventListener('click', zyx_generateCase);
  zyx_themeInput.addEventListener('keydown', function zyx_onThemeKey(zyx_event) {
    if (zyx_event.key === 'Enter') {
      zyx_event.preventDefault();
      zyx_generateCase();
    }
  });

  // 事件委托：地点、嫌疑人、线索都是动态渲染的，绑定在容器上最稳
  zyx_locationsOut.addEventListener('click', function zyx_onLocation(zyx_event) {
    const zyx_btn = zyx_event.target.closest('[data-zyx-location]');
    if (zyx_btn) {
      zyx_search(zyx_btn.dataset.zyxLocation);
    }
  });

  zyx_suspectsOut.addEventListener('click', function zyx_onSuspect(zyx_event) {
    const zyx_btn = zyx_event.target.closest('[data-zyx-suspect]');
    if (zyx_btn) {
      zyx_selectSuspect(zyx_btn.dataset.zyxSuspect);
    }
  });

  zyx_cluesOut.addEventListener('click', function zyx_onClue(zyx_event) {
    const zyx_card = zyx_event.target.closest('[data-zyx-clue]');
    if (!zyx_card || zyx_busy || zyx_gameOver) {
      return;
    }
    const zyx_id = zyx_card.dataset.zyxClue;
    zyx_evidenceId = zyx_evidenceId === zyx_id ? '' : zyx_id;
    zyx_renderClues();
  });

  zyx_form.addEventListener('submit', zyx_sendQuestion);
  zyx_hintBtn.addEventListener('click', zyx_askHint);
  zyx_accuseBtn.addEventListener('click', zyx_accuse);

  zyx_accuseOpen.addEventListener('click', function zyx_onAccuseOpen() {
    if (zyx_gameOver) {
      return;
    }
    zyx_accusePanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    zyx_accuseSelect.focus();
  });

  zyx_evidenceClear.addEventListener('click', function zyx_onClearEvidence() {
    zyx_evidenceId = '';
    zyx_renderClues();
  });

  zyx_resultClose.addEventListener('click', zyx_closeResult);
  zyx_restart.addEventListener('click', zyx_resetToStart);
  zyx_newBtn.addEventListener('click', function zyx_onNewGame() {
    if (zyx_busy) {
      return;
    }
    if (window.confirm('当前进度会丢失，确定换一局吗？')) {
      zyx_resetToStart();
    }
  });

  document.addEventListener('keydown', function zyx_onEscape(zyx_event) {
    if (zyx_event.key === 'Escape' && !zyx_result.classList.contains('zyx_detective_hidden')) {
      zyx_closeResult();
    }
  });
})();
