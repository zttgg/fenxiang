/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initKnowledgePage() {
  const zyx_fileInput = document.getElementById('zyx_kb_file');
  const zyx_uploadBtn = document.getElementById('zyx_kb_upload');
  const zyx_docList = document.getElementById('zyx_kb_doc_list');
  const zyx_docsLabel = document.getElementById('zyx_kb_docs');
  const zyx_chunksLabel = document.getElementById('zyx_kb_chunks');
  const zyx_messagesBox = document.getElementById('zyx_kb_messages');
  const zyx_sourcesBox = document.getElementById('zyx_kb_sources');
  const zyx_tip = document.getElementById('zyx_kb_tip');
  const zyx_form = document.getElementById('zyx_kb_form');
  const zyx_questionInput = document.getElementById('zyx_kb_question');
  const zyx_sendBtn = document.getElementById('zyx_kb_send');
  const zyx_providerSelect = document.getElementById('zyx_kb_provider');
  const zyx_clearBtn = document.getElementById('zyx_kb_clear');
  const zyx_quickButtons = document.querySelectorAll('.zyx_chat_quick_item');

  if (!zyx_fileInput || !zyx_messagesBox || !zyx_form) {
    return;
  }

  let zyx_loading = false;
  let zyx_deleteBound = false;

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

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_chat_msg_meta';
    const zyx_name = document.createElement('span');
    zyx_name.className = 'zyx_chat_msg_name';
    zyx_name.textContent = zyx_role === 'user' ? '你' : zyx_role === 'system' ? '系统提示' : '知识库助手';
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

  async function zyx_loadDocs() {
    try {
      const zyx_response = await fetch('/api/knowledge_list');
      const zyx_result = await zyx_response.json();
      const zyx_list = zyx_result.data.zyx_list || [];
      zyx_docsLabel.textContent = `文档：${zyx_result.data.zyx_total_docs || zyx_list.length}`;
      zyx_chunksLabel.textContent = `片段：${zyx_result.data.zyx_total_chunks || 0}`;

      zyx_docList.replaceChildren();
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
        zyx_docList.appendChild(zyx_item);
      });

      if (!zyx_deleteBound) {
        zyx_docList.addEventListener('click', function zyx_onDelete(zyx_event) {
          const zyx_button = zyx_event.target.closest('.zyx_kb_delete');
          if (zyx_button) {
            zyx_deleteDoc(zyx_button.dataset.zyxDoc);
          }
        });
        zyx_deleteBound = true;
      }
    } catch (zyx_error) {
      console.error('[zyx][KB] 文档列表加载失败：', zyx_error);
      zyx_setTip('文档列表加载失败', 'error');
    }
  }

  async function zyx_deleteDoc(zyx_docName) {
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
      zyx_setTip(zyx_result.msg, zyx_result.code === 0 ? 'success' : 'error');
      if (zyx_result.code === 0) {
        zyx_loadDocs();
      }
    } catch (zyx_error) {
      console.error('[zyx][KB] 删除失败：', zyx_error);
      zyx_setTip('删除失败：无法连接后端服务', 'error');
    }
  }

  async function zyx_uploadDoc() {
    const zyx_file = zyx_fileInput.files[0];
    if (!zyx_file) {
      zyx_setTip('请选择文件上传', 'error');
      return;
    }
    const zyx_formData = new FormData();
    zyx_formData.append('file', zyx_file);
    zyx_setTip('正在上传并解析文档...', 'info');

    try {
      const zyx_response = await fetch('/api/knowledge_upload', { method: 'POST', body: zyx_formData });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][KB] 上传响应：', zyx_result);
      zyx_setTip(zyx_result.msg, zyx_result.code === 0 ? 'success' : 'error');
      if (zyx_result.code === 0) {
        zyx_fileInput.value = '';
        zyx_loadDocs();
      }
    } catch (zyx_error) {
      console.error('[zyx][KB] 上传异常：', zyx_error);
      zyx_setTip('上传失败：无法连接后端服务', 'error');
    }
  }

  async function zyx_ask(zyx_event) {
    zyx_event.preventDefault();
    const zyx_question = zyx_questionInput.value.trim();
    if (!zyx_question || zyx_loading) {
      return;
    }

    zyx_questionInput.value = '';
    zyx_addMessage('user', zyx_question);
    zyx_loading = true;
    zyx_sendBtn.disabled = true;
    zyx_setTip('正在检索知识库并生成回答...', 'info');

    const zyx_body = { question: zyx_question, provider: zyx_providerSelect.value };
    console.log('[zyx][RAG] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify(zyx_body, null, 2));
    console.log('[zyx][RAG] ===== 发送给大模型的数据 END =====');

    try {
      const zyx_response = await fetch('/api/knowledge_chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_body)
      });
      const zyx_result = await zyx_response.json();

      console.log('[zyx][RAG] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx][RAG] ===== 接收自大模型的数据 END =====');

      if (zyx_result.code === 0) {
        zyx_addMessage('assistant', zyx_result.data.zyx_reply || '（模型未返回内容）');
        zyx_sourcesBox.replaceChildren();
        (zyx_result.data.zyx_sources || []).forEach(function zyx_renderSource(zyx_source) {
          const zyx_item = document.createElement('div');
          zyx_item.className = 'zyx_kb_source';
          zyx_item.textContent = `${zyx_source.zyx_doc_name} #${zyx_source.zyx_chunk_index}：${zyx_source.zyx_content}`;
          zyx_sourcesBox.appendChild(zyx_item);
        });
        zyx_setTip('回答已生成，引用片段见下方', 'success');
      } else {
        zyx_addMessage('system', `提问失败：${zyx_result.msg}`);
        zyx_setTip(zyx_result.msg, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][KB] 问答异常：', zyx_error);
      zyx_addMessage('system', '提问失败：无法连接后端服务');
      zyx_setTip('无法连接后端服务', 'error');
    } finally {
      zyx_loading = false;
      zyx_sendBtn.disabled = false;
    }
  }

  function zyx_clearChat() {
    zyx_messagesBox.replaceChildren();
    zyx_sourcesBox.replaceChildren();
    zyx_addMessage('assistant', '已清空对话，请输入知识库问题。');
    zyx_setTip('已清空问答', 'success');
  }

  zyx_form.addEventListener('submit', zyx_ask);
  zyx_uploadBtn.addEventListener('click', zyx_uploadDoc);
  zyx_clearBtn.addEventListener('click', zyx_clearChat);
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_useQuick() {
      zyx_questionInput.value = zyx_button.dataset.zyxQuestion || zyx_button.textContent.trim();
      zyx_ask(new Event('submit'));
    });
  });

  zyx_loadDocs();
})();
