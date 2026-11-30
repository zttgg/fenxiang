/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  AI 旅行规划师页面（travel.html）的前端逻辑：
  首轮把表单参数发给 /api/travel 生成行程，之后在输入框追问调整，支持多轮对话。

【答辩要点】
  - 首轮请求带表单字段（destination/days/budget/preferences），后端拼成结构化消息；
  - 后续请求只带 messages 数组，和答疑助教共用"多轮"原理；
  - AI 回答用原生极简 Markdown 渲染，不引入第三方库。
*/
'use strict';

(function zyx_initTravelPage() {
  const zyx_dest = document.getElementById('zyx_travel_dest');
  const zyx_days = document.getElementById('zyx_travel_days');
  const zyx_budget = document.getElementById('zyx_travel_budget');
  const zyx_pref = document.getElementById('zyx_travel_pref');
  const zyx_planBtn = document.getElementById('zyx_travel_submit');
  const zyx_clearBtn = document.getElementById('zyx_travel_clear');
  const zyx_form = document.getElementById('zyx_travel_form');
  const zyx_input = document.getElementById('zyx_travel_input');
  const zyx_sendBtn = document.getElementById('zyx_travel_send');
  const zyx_boxes = document.getElementById('zyx_travel_messages');
  const zyx_status = document.getElementById('zyx_travel_status');
  const zyx_service = document.getElementById('zyx_travel_service');
  const zyx_model = document.getElementById('zyx_travel_model');
  const zyx_tip = document.getElementById('zyx_travel_tip');
  const zyx_quickButtons = document.querySelectorAll('.zyx_travel_quick');

  if (!zyx_form || !zyx_input || !zyx_boxes || !zyx_status || !zyx_planBtn) {
    return;
  }

  let zyx_messages = [];
  let zyx_loading = false;
  let zyx_waitTimer = null;

  function zyx_setStatus(zyx_text, zyx_type) {
    zyx_status.textContent = zyx_text;
    zyx_status.className = `zyx_chat_status zyx_chat_status--${zyx_type || 'info'}`;
  }

  function zyx_setTip(zyx_text, zyx_type) {
    zyx_tip.textContent = zyx_text;
    zyx_tip.className = `zyx_chat_tip zyx_chat_tip--${zyx_type || 'info'}`;
  }

  /** 极简 Markdown 渲染 + HTML 转义，防止 AI 输出被当成脚本执行 */
  function zyx_renderMarkdown(zyx_text) {
    function zyx_escape(zyx_value) {
      return String(zyx_value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    const zyx_lines = String(zyx_text).split('\n');
    let zyx_html = '';
    let zyx_inList = false;
    zyx_lines.forEach(function zyx_eachLine(zyx_line) {
      const zyx_raw = zyx_line.trim();
      const zyx_isListItem = /^[-*]\s+/.test(zyx_raw);
      if (!zyx_isListItem && zyx_inList) {
        zyx_html += '</ul>';
        zyx_inList = false;
      }
      if (/^#{1,6}\s+/.test(zyx_raw)) {
        zyx_html += `<div class="zyx_md_h">${zyx_escape(zyx_raw.replace(/^#{1,6}\s+/, ''))}</div>`;
      } else if (/^【.+】$/.test(zyx_raw)) {
        // 【每日行程】这类块标题单独高亮，行程结构一眼可见
        zyx_html += `<div class="zyx_md_h">${zyx_escape(zyx_raw)}</div>`;
      } else if (/^\d+\.\s+/.test(zyx_raw)) {
        zyx_html += `<div class="zyx_md_num">${zyx_escape(zyx_raw.replace(/^\d+\.\s+/, ''))}</div>`;
      } else if (zyx_isListItem) {
        if (!zyx_inList) {
          zyx_html += '<ul class="zyx_md_ul">';
          zyx_inList = true;
        }
        zyx_html += `<li>${zyx_escape(zyx_raw.replace(/^[-*]\s+/, ''))}</li>`;
      } else if (zyx_raw === '') {
        zyx_html += '<div class="zyx_md_gap"></div>';
      } else {
        zyx_html += `<div class="zyx_md_p">${zyx_escape(zyx_raw)}</div>`;
      }
    });
    if (zyx_inList) {
      zyx_html += '</ul>';
    }
    return zyx_html
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="zyx_md_code">$1</code>');
  }

  function zyx_addBubble(zyx_role, zyx_text) {
    const zyx_row = document.createElement('div');
    zyx_row.className = `zyx_chat_message zyx_chat_message--${zyx_role}`;

    const zyx_label = document.createElement('div');
    zyx_label.className = 'zyx_chat_label';
    zyx_label.textContent = zyx_role === 'user' ? '我' : zyx_role === 'system' ? '系' : '游';

    const zyx_wrap = document.createElement('div');
    zyx_wrap.className = 'zyx_chat_bubble_wrap';

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_chat_msg_meta';
    const zyx_name = document.createElement('span');
    zyx_name.className = 'zyx_chat_msg_name';
    zyx_name.textContent = zyx_role === 'user' ? '你' : '旅行规划师';
    zyx_meta.append(zyx_name);

    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    if (zyx_role === 'assistant') {
      zyx_bubble.innerHTML = zyx_renderMarkdown(zyx_text);
    } else {
      zyx_bubble.textContent = zyx_text;
    }

    zyx_wrap.append(zyx_meta, zyx_bubble);
    zyx_row.append(zyx_label, zyx_wrap);
    zyx_boxes.appendChild(zyx_row);
    zyx_boxes.scrollTop = zyx_boxes.scrollHeight;
  }

  function zyx_resetChat() {
    zyx_messages = [];
    zyx_boxes.replaceChildren();
    zyx_addBubble('assistant', '你好！我是 AI 旅行规划师 🧳 在左边填好目的地、天数、预算和偏好，点「生成行程」我就开始规划；生成后还能继续追问调整。');
    zyx_setStatus('已就绪，等待填写旅行需求', 'success');
    zyx_setTip('', 'info');
  }

  /** 真正发请求：zyx_body 首轮带表单参数，追问时只带 messages */
  async function zyx_request(zyx_body, zyx_userText) {
    if (zyx_loading) {
      return;
    }
    zyx_addBubble('user', zyx_userText);
    if (zyx_body.messages === undefined) {
      zyx_messages.push({ role: 'user', content: zyx_userText });
    }

    zyx_loading = true;
    zyx_planBtn.disabled = true;
    zyx_sendBtn.disabled = true;
    let zyx_seconds = 0;
    zyx_setStatus('正在规划…（0 秒）', 'loading');
    zyx_setTip('正在规划行程…', 'info');
    zyx_waitTimer = setInterval(function zyx_tick() {
      zyx_seconds += 1;
      zyx_setStatus(`正在规划…（${zyx_seconds} 秒）`, 'loading');
    }, 1000);

    console.log('[zyx][travel] 发送给 /api/travel：', JSON.stringify(zyx_body));
    try {
      const zyx_response = await fetch('/api/travel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][travel] 接收自 /api/travel：', JSON.stringify(zyx_result));

      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addBubble('assistant', zyx_reply);
        zyx_messages.push({ role: 'user', content: zyx_userText });
        zyx_messages.push({ role: 'assistant', content: zyx_reply });
        zyx_model.textContent = zyx_result.data.zyx_model || '已连接';
        zyx_setStatus('规划完成，可继续追问调整', 'success');
        zyx_setTip('', 'info');
      } else {
        zyx_addBubble('system', `请求失败：${zyx_result.msg}`);
        zyx_setStatus('请求失败', 'error');
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][travel] 请求异常：', zyx_error);
      zyx_addBubble('system', '请求失败：无法连接后端服务，请先启动后端');
      zyx_setStatus('连接失败', 'error');
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      clearInterval(zyx_waitTimer);
      zyx_waitTimer = null;
      zyx_loading = false;
      zyx_planBtn.disabled = false;
      zyx_sendBtn.disabled = false;
      zyx_input.focus();
    }
  }

  // 首轮：把表单参数打包发给后端，messages 留空让后端拼结构化消息
  zyx_planBtn.addEventListener('click', function zyx_onPlan() {
    const zyx_destination = zyx_dest.value.trim();
    if (!zyx_destination) {
      zyx_setStatus('请先填写目的地', 'error');
      zyx_setTip('目的地不能为空', 'error');
      zyx_dest.focus();
      return;
    }
    const zyx_body = {
      destination: zyx_destination,
      days: zyx_days.value.trim(),
      budget: zyx_budget.value.trim(),
      preferences: zyx_pref.value.trim()
    };
    const zyx_text = `帮我规划${zyx_destination}${zyx_body.days ? ' ' + zyx_body.days : ''}的旅行${zyx_body.budget ? '，预算' + zyx_body.budget : ''}`;
    zyx_request(zyx_body, zyx_text);
  });

  // 追问：只发完整 messages 数组
  zyx_form.addEventListener('submit', function zyx_onSubmit(zyx_event) {
    zyx_event.preventDefault();
    const zyx_text = zyx_input.value.trim();
    zyx_input.value = '';
    if (!zyx_text) {
      return;
    }
    if (zyx_messages.length === 0) {
      zyx_setTip('请先在左侧生成行程，再追问调整', 'error');
      return;
    }
    zyx_request({ messages: zyx_messages }, zyx_text);
  });

  zyx_clearBtn.addEventListener('click', zyx_resetChat);
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_onQuick() {
      zyx_dest.value = zyx_button.dataset.zyxDest || '';
      zyx_days.value = zyx_button.dataset.zyxDays || '';
      zyx_budget.value = zyx_button.dataset.zyxBudget || '';
      zyx_pref.value = zyx_button.dataset.zyxPref || '';
      zyx_planBtn.click();
    });
  });

  zyx_service.textContent = '服务侧：火山方舟（豆包）';
  zyx_resetChat();
})();
