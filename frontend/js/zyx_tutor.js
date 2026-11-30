/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  计算机课程答疑助教页面（tutor.html）的前端逻辑：渲染消息、维护多轮对话、请求 /api/chat。

【答辩要点】
  - 多轮对话的秘诀：维护 zyx_messages 数组，每次把完整历史一起发给后端；
  - 等待时显示秒数，是因为豆包响应要几秒，避免用户以为卡死；
  - AI 回答用极简 Markdown 渲染（原生实现，不引入第三方库，符合项目规范）。
*/
'use strict';

// 用 IIFE（立即执行函数）包裹，避免变量泄漏到全局，和其它页面脚本互不干扰
(function zyx_initTutorPage() {
  const zyx_form = document.getElementById('zyx_tutor_form');
  const zyx_input = document.getElementById('zyx_tutor_input');
  const zyx_sendBtn = document.getElementById('zyx_tutor_send');
  const zyx_clearBtn = document.getElementById('zyx_tutor_clear');
  const zyx_messagesBox = document.getElementById('zyx_tutor_messages');
  const zyx_status = document.getElementById('zyx_tutor_status');
  const zyx_service = document.getElementById('zyx_tutor_service');
  const zyx_model = document.getElementById('zyx_tutor_model');
  const zyx_tip = document.getElementById('zyx_tutor_tip');
  const zyx_count = document.getElementById('zyx_tutor_count');
  const zyx_quickButtons = document.querySelectorAll('.zyx_tutor_quick_item');

  if (!zyx_form || !zyx_input || !zyx_sendBtn || !zyx_messagesBox || !zyx_status) {
    return;
  }

  // 【多轮对话的核心】完整对话历史。每轮把用户问题和 AI 回答都 push 进去，
  // 每次请求全量发给后端——模型本身不记事，"记得上文"靠的就是这个数组。
  let zyx_messages = [];
  let zyx_loading = false;      // 防止连点：请求未返回时锁住发送按钮
  let zyx_waitTimer = null;     // 等待秒数的定时器句柄，请求结束必须 clearInterval

  function zyx_getTime() {
    return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }

  function zyx_setStatus(zyx_text, zyx_type) {
    zyx_status.textContent = zyx_text;
    zyx_status.className = `zyx_chat_status zyx_chat_status--${zyx_type || 'info'}`;
  }

  function zyx_setTip(zyx_text, zyx_type) {
    zyx_tip.textContent = zyx_text;
    zyx_tip.className = `zyx_chat_tip zyx_chat_tip--${zyx_type || 'info'}`;
  }

  /**
   * 【极简 Markdown 渲染】把模型返回的 ### / - / ** / ` 转成好看的 HTML。
   * 为什么自己写而不用 marked.js：项目规范禁止第三方库和 CDN，原生实现几十行就够。
   * 安全：先 HTML 转义（& < >）再拼标签，防止模型输出 <script> 造成 XSS。
   */
  function zyx_renderMarkdown(zyx_text) {
    function zyx_escape(zyx_value) {
      return String(zyx_value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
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

  function zyx_addMessage(zyx_role, zyx_content) {
    const zyx_row = document.createElement('div');
    zyx_row.className = `zyx_chat_message zyx_chat_message--${zyx_role}`;

    const zyx_label = document.createElement('div');
    zyx_label.className = 'zyx_chat_label';
    zyx_label.textContent = zyx_role === 'user' ? '我' : zyx_role === 'system' ? '系' : '师';

    const zyx_wrap = document.createElement('div');
    zyx_wrap.className = 'zyx_chat_bubble_wrap';

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_chat_msg_meta';
    const zyx_name = document.createElement('span');
    zyx_name.className = 'zyx_chat_msg_name';
    zyx_name.textContent = zyx_role === 'user' ? '你' : zyx_role === 'system' ? '系统提示' : '计算机助教';
    const zyx_time = document.createElement('span');
    zyx_time.className = 'zyx_chat_msg_time';
    zyx_time.textContent = zyx_getTime();
    zyx_meta.append(zyx_name, zyx_time);

    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    if (zyx_role === 'assistant') {
      zyx_bubble.innerHTML = zyx_renderMarkdown(zyx_content);
    } else {
      zyx_bubble.textContent = zyx_content;
    }

    zyx_wrap.append(zyx_meta, zyx_bubble);
    zyx_row.append(zyx_label, zyx_wrap);
    zyx_messagesBox.appendChild(zyx_row);
    zyx_messagesBox.scrollTop = zyx_messagesBox.scrollHeight;
    return zyx_bubble;
  }

  function zyx_updateCount() {
    zyx_count.textContent = `${zyx_input.value.length} / 2000`;
  }

  function zyx_resetChat() {
    zyx_messages = [];
    zyx_messagesBox.replaceChildren();
    zyx_addMessage('assistant', '你好！我是计算机课程答疑助教，可以帮你梳理前端、Java 后端、计算机网络和全栈开发的问题。请直接提问，我会尽量分点说明。');
    zyx_setStatus('已连接火山方舟，答疑开始', 'success');
    zyx_setTip('', 'info');
  }

  /**
   * 【发送一条消息】流程：显示用户气泡 → 锁按钮+显示思考秒数 → 请求 /api/chat
   * → 追加 AI 气泡并存入历史 → finally 里无论成功失败都解锁。
   */
  async function zyx_sendMessage(zyx_event) {
    if (zyx_event) {
      zyx_event.preventDefault();
    }
    const zyx_text = zyx_input.value.trim();
    if (!zyx_text || zyx_loading) {
      return;
    }

    zyx_input.value = '';
    zyx_updateCount();
    zyx_addMessage('user', zyx_text);                              // 先显示用户气泡，体验上"发出去了"
    zyx_messages.push({ role: 'user', content: zyx_text });        // 同时存入历史，供下一轮一起发送

    zyx_loading = true;
    zyx_sendBtn.disabled = true;
    let zyx_waitSeconds = 0;
    zyx_setStatus('正在思考…（已等待 0 秒）', 'loading');
    zyx_setTip('正在思考…', 'info');
    zyx_waitTimer = setInterval(function zyx_tickWait() {
      zyx_waitSeconds += 1;
      zyx_setStatus(`正在思考…（已等待 ${zyx_waitSeconds} 秒）`, 'loading');
    }, 1000);

    const zyx_body = { messages: zyx_messages };
    console.log('[zyx][tutor] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify(zyx_body, null, 2));
    console.log('[zyx][tutor] ===== 发送给大模型的数据 END =====');

    try {
      const zyx_response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();

      console.log('[zyx][tutor] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx][tutor] ===== 接收自大模型的数据 END =====');

      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addMessage('assistant', zyx_reply);
        zyx_messages.push({ role: 'assistant', content: zyx_reply });
        zyx_model.textContent = zyx_result.data.zyx_model || '已连接';
        zyx_setStatus('回复完成，可继续追问', 'success');
        zyx_setTip('', 'info');
      } else {
        zyx_addMessage('system', `请求失败：${zyx_result.msg}`);
        zyx_setStatus('请求失败，请检查服务配置', 'error');
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][tutor] 请求异常：', zyx_error);
      zyx_addMessage('system', '请求失败：无法连接后端服务');
      zyx_setStatus('连接失败', 'error');
      zyx_setTip('无法连接后端服务，请确认服务已启动', 'error');
    } finally {
      // finally 无论成功、失败都会执行：一定要清定时器和解锁，否则按钮永久禁用
      clearInterval(zyx_waitTimer);
      zyx_waitTimer = null;
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
      zyx_input.focus();
    }
  }

  zyx_form.addEventListener('submit', zyx_sendMessage);
  zyx_input.addEventListener('input', zyx_updateCount);
  zyx_clearBtn.addEventListener('click', zyx_resetChat);
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_useQuick() {
      zyx_input.value = zyx_button.dataset.zyxQuestion || zyx_button.textContent.trim();
      zyx_updateCount();
      zyx_sendMessage();
    });
  });

  zyx_service.textContent = '服务侧：火山方舟（豆包）';
  zyx_updateCount();
  zyx_resetChat();
})();
