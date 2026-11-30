/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initChatPage() {
  const zyx_form = document.getElementById('zyx_chat_form');
  const zyx_input = document.getElementById('zyx_chat_input');
  const zyx_send = document.getElementById('zyx_chat_send');
  const zyx_clear = document.getElementById('zyx_chat_clear');
  const zyx_messagesBox = document.getElementById('zyx_chat_messages');
  const zyx_status = document.getElementById('zyx_chat_status');

  if (!zyx_form || !zyx_input || !zyx_send || !zyx_clear || !zyx_messagesBox || !zyx_status) {
    return;
  }

  let zyx_messages = [];

  function zyx_setStatus(zyx_message, zyx_type) {
    zyx_status.textContent = zyx_message;
    zyx_status.className = `zyx_db_status zyx_db_status--${zyx_type}`;
  }

  function zyx_addMessage(zyx_role, zyx_content) {
    const zyx_row = document.createElement('div');
    zyx_row.className = `zyx_chat_message zyx_chat_message--${zyx_role}`;

    const zyx_label = document.createElement('div');
    zyx_label.className = 'zyx_chat_label';
    zyx_label.textContent = zyx_role === 'user' ? '我' : '客';

    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    zyx_bubble.textContent = zyx_content;

    zyx_row.append(zyx_label, zyx_bubble);
    zyx_messagesBox.appendChild(zyx_row);
    zyx_messagesBox.scrollTop = zyx_messagesBox.scrollHeight;
  }

  async function zyx_sendMessage(zyx_event) {
    zyx_event.preventDefault();
    const zyx_text = zyx_input.value.trim();
    if (!zyx_text) {
      zyx_setStatus('请输入聊天内容', 'error');
      return;
    }

    zyx_addMessage('user', zyx_text);
    zyx_messages.push({ role: 'user', content: zyx_text });
    zyx_input.value = '';
    zyx_send.disabled = true;
    zyx_send.textContent = '发送中...';
    zyx_setStatus('正在思考…', 'loading');

    try {
      const zyx_response = await fetch('/api/catering_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: zyx_messages,
          temperature: 0.7,
          max_tokens: 1024
        })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] /api/catering_chat 响应：', zyx_result);

      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addMessage('assistant', zyx_reply);
        zyx_messages.push({ role: 'assistant', content: zyx_reply });
        zyx_setStatus(zyx_result.msg, 'success');
      } else {
        console.error('[zyx] 聊天请求失败：', zyx_result.msg);
        zyx_setStatus(`请求失败：${zyx_result.msg}`, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 聊天请求异常：', zyx_error);
      zyx_setStatus('请求失败：无法连接后端服务，请确认服务已启动', 'error');
    } finally {
      zyx_send.disabled = false;
      zyx_send.textContent = '发送';
      zyx_input.focus();
    }
  }

  function zyx_clearChat() {
    zyx_messages = [];
    zyx_messagesBox.replaceChildren();
    zyx_addMessage('assistant', '对话已清空，请问有什么可以帮你？');
    zyx_setStatus('', 'loading');
  }

  zyx_form.addEventListener('submit', zyx_sendMessage);
  zyx_clear.addEventListener('click', zyx_clearChat);
})();
