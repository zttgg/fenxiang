/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initVisionPage() {
  const zyx_fileInput = document.getElementById('zyx_vision_file');
  const zyx_preview = document.getElementById('zyx_vision_preview');
  const zyx_placeholder = document.getElementById('zyx_vision_placeholder');
  const zyx_messagesBox = document.getElementById('zyx_vision_messages');
  const zyx_tip = document.getElementById('zyx_vision_tip');
  const zyx_promptInput = document.getElementById('zyx_vision_prompt');
  const zyx_form = document.getElementById('zyx_vision_form');
  const zyx_sendBtn = document.getElementById('zyx_vision_send');
  const zyx_recognizeBtn = document.getElementById('zyx_vision_recognize');
  const zyx_clearBtn = document.getElementById('zyx_vision_clear');
  const zyx_statusLabel = document.getElementById('zyx_vision_status');
  const zyx_modelLabel = document.getElementById('zyx_vision_model');
  const zyx_quickButtons = document.querySelectorAll('.zyx_chat_quick_item');

  if (!zyx_fileInput || !zyx_messagesBox || !zyx_form) {
    return;
  }

  let zyx_imageDataUrl = '';
  let zyx_loading = false;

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
    zyx_label.textContent = zyx_role === 'user' ? '我' : 'AI';

    const zyx_wrap = document.createElement('div');
    zyx_wrap.className = 'zyx_chat_bubble_wrap';

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_chat_msg_meta';
    const zyx_name = document.createElement('span');
    zyx_name.className = 'zyx_chat_msg_name';
    zyx_name.textContent = zyx_role === 'user' ? '你' : '识别结果';
    const zyx_time = document.createElement('span');
    zyx_time.className = 'zyx_chat_msg_time';
    zyx_time.textContent = zyx_getTime();
    zyx_meta.append(zyx_name, zyx_time);

    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = 'zyx_chat_bubble';
    zyx_bubble.textContent = zyx_content;

    zyx_wrap.append(zyx_meta, zyx_bubble);
    zyx_row.append(zyx_label, zyx_wrap);
    zyx_messagesBox.appendChild(zyx_row);
    zyx_messagesBox.scrollTop = zyx_messagesBox.scrollHeight;
  }

  function zyx_loadImage() {
    const zyx_file = zyx_fileInput.files[0];
    if (!zyx_file) {
      return;
    }
    if (!zyx_file.type.startsWith('image/')) {
      zyx_setTip('请选择图片文件', 'error');
      return;
    }
    if (zyx_file.size > 5 * 1024 * 1024) {
      zyx_setTip('图片请小于 5MB', 'error');
      return;
    }

    const zyx_reader = new FileReader();
    zyx_reader.onload = function zyx_onLoad() {
      zyx_imageDataUrl = String(zyx_reader.result);
      zyx_preview.src = zyx_imageDataUrl;
      zyx_preview.classList.add('zyx_vision_preview_big--show');
      zyx_placeholder.classList.add('zyx_vision_placeholder--hidden');
      zyx_setTip(`已选择图片：${zyx_file.name}`, 'success');
      zyx_statusLabel.textContent = '图片已就绪，可以开始识别';
    };
    zyx_reader.onerror = function zyx_onError() {
      zyx_setTip('图片读取失败，请重试', 'error');
    };
    zyx_reader.readAsDataURL(zyx_file);
  }

  async function zyx_recognize(zyx_event) {
    if (zyx_event) {
      zyx_event.preventDefault();
    }
    if (!zyx_imageDataUrl) {
      zyx_setTip('请先选择图片', 'error');
      return;
    }
    const zyx_prompt = zyx_promptInput.value.trim() || '请描述图片内容并尽量识别图中文字。';
    if (zyx_loading) {
      return;
    }

    zyx_loading = true;
    zyx_sendBtn.disabled = true;
    zyx_recognizeBtn.disabled = true;
    zyx_statusLabel.textContent = '正在识别…';
    zyx_setTip('正在调用视觉模型识别图片…', 'info');
    zyx_addMessage('user', zyx_prompt);

    const zyx_body = { image_base64: zyx_imageDataUrl, prompt: zyx_prompt };
    console.log('[zyx] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify({ prompt: zyx_prompt, image_base64: `${zyx_imageDataUrl.slice(0, 60)}...（已省略）` }, null, 2));
    console.log('[zyx] ===== 发送给大模型的数据 END =====');

    try {
      const zyx_response = await fetch('/api/image_recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();

      console.log('[zyx] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx] ===== 接收自大模型的数据 END =====');

      if (zyx_result.code === 0) {
        zyx_addMessage('assistant', zyx_result.data.zyx_reply || '（模型未返回内容）');
        zyx_modelLabel.textContent = `模型：${zyx_result.data.zyx_model}`;
        zyx_statusLabel.textContent = '识别完成';
        zyx_setTip('识别完成', 'success');
      } else {
        zyx_addMessage('assistant', `识别失败：${zyx_result.msg}`);
        zyx_statusLabel.textContent = '识别失败';
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 图像识别异常：', zyx_error);
      zyx_addMessage('assistant', '识别失败：无法连接后端服务');
      zyx_statusLabel.textContent = '连接失败';
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
      zyx_recognizeBtn.disabled = false;
    }
  }

  function zyx_clearResult() {
    zyx_messagesBox.replaceChildren();
    zyx_imageDataUrl = '';
    zyx_fileInput.value = '';
    zyx_preview.removeAttribute('src');
    zyx_preview.classList.remove('zyx_vision_preview_big--show');
    zyx_placeholder.classList.remove('zyx_vision_placeholder--hidden');
    zyx_statusLabel.textContent = '视觉模型已就绪';
    zyx_setTip('已清空识别结果', 'success');
  }

  zyx_fileInput.addEventListener('change', zyx_loadImage);
  zyx_recognizeBtn.addEventListener('click', zyx_recognize);
  zyx_form.addEventListener('submit', zyx_recognize);
  zyx_clearBtn.addEventListener('click', zyx_clearResult);
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_useQuick() {
      zyx_promptInput.value = zyx_button.dataset.zyxPrompt || zyx_button.textContent.trim();
      zyx_setTip('提示词已填入，点击识别按钮开始', 'success');
    });
  });
})();
