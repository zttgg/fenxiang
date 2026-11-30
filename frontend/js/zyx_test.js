/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initTestPage() {
  const zyx_baseLink = document.getElementById('zyx_test_base');
  const zyx_infoBox = document.getElementById('zyx_test_info');
  const zyx_endpointSelect = document.getElementById('zyx_test_endpoint');
  const zyx_questionInput = document.getElementById('zyx_test_question');
  const zyx_runButton = document.getElementById('zyx_test_run');
  const zyx_status = document.getElementById('zyx_test_status');
  const zyx_result = document.getElementById('zyx_test_result');

  if (!zyx_baseLink || !zyx_infoBox || !zyx_endpointSelect || !zyx_runButton || !zyx_status || !zyx_result) {
    return;
  }

  let zyx_interfaces = [];

  function zyx_setStatus(zyx_message, zyx_type) {
    zyx_status.textContent = zyx_message;
    zyx_status.className = `zyx_db_status zyx_db_status--${zyx_type}`;
  }

  function zyx_fullUrl(zyx_path) {
    return window.location.origin + zyx_path;
  }

  function zyx_renderInfo(zyx_data) {
    zyx_baseLink.textContent = `${zyx_data.zyx_api_base}/info`;
    zyx_baseLink.href = `${zyx_data.zyx_api_base}/info`;

    zyx_infoBox.replaceChildren();
    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_test_meta';
    zyx_meta.textContent = `姓名：${zyx_data.zyx_name} ｜ 学号：${zyx_data.zyx_student_id} ｜ 学号后三位：${zyx_data.zyx_student_tail}`;
    zyx_infoBox.appendChild(zyx_meta);

    zyx_interfaces = zyx_data.zyx_interfaces || [];
    zyx_endpointSelect.replaceChildren();
    zyx_interfaces.forEach(function zyx_renderOne(zyx_item) {
      const zyx_card = document.createElement('div');
      zyx_card.className = 'zyx_test_item';

      const zyx_title = document.createElement('div');
      zyx_title.className = 'zyx_test_item-title';
      zyx_title.textContent = `${zyx_item.zyx_method} ｜ ${zyx_item.zyx_name}`;

      const zyx_link = document.createElement('a');
      zyx_link.href = zyx_item.zyx_url;
      zyx_link.target = '_blank';
      zyx_link.textContent = zyx_item.zyx_url;

      zyx_card.append(zyx_title, zyx_link);
      zyx_infoBox.appendChild(zyx_card);

      const zyx_option = document.createElement('option');
      zyx_option.value = zyx_item.zyx_path;
      zyx_option.textContent = `${zyx_item.zyx_method} ${zyx_item.zyx_path}`;
      zyx_endpointSelect.appendChild(zyx_option);
    });
  }

  async function zyx_loadInfo() {
    try {
      const zyx_response = await fetch('/api/029/info');
      const zyx_resultData = await zyx_response.json();
      console.log('[zyx] 接口信息响应：', zyx_resultData);
      if (zyx_resultData.code === 0) {
        zyx_renderInfo(zyx_resultData.data);
        zyx_setStatus(zyx_resultData.msg, 'success');
      } else {
        zyx_setStatus(`加载失败：${zyx_resultData.msg}`, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 接口信息请求异常：', zyx_error);
      zyx_setStatus('加载失败：无法连接后端服务', 'error');
    }
  }

  async function zyx_runRequest() {
    const zyx_path = zyx_endpointSelect.value;
    const zyx_item = zyx_interfaces.find(function zyx_match(zyx_one) { return zyx_one.zyx_path === zyx_path; });
    if (!zyx_item) {
      zyx_setStatus('请选择接口', 'error');
      return;
    }

    const zyx_options = { method: zyx_item.zyx_method };
    if (zyx_item.zyx_method === 'POST') {
      zyx_options.headers = { 'Content-Type': 'application/json' };
      const zyx_question = zyx_questionInput.value.trim() || '你好';
      if (zyx_item.zyx_path.endsWith('/sentiment')) {
        // 情感分类接口的入参是 review 字段
        zyx_options.body = JSON.stringify({ review: zyx_question });
      } else {
        zyx_options.body = JSON.stringify({
          provider: 'siliconflow',
          messages: [{ role: 'user', content: zyx_question }]
        });
      }
    }

    zyx_result.textContent = '请求中...';
    zyx_setStatus(`正在请求 ${zyx_item.zyx_path}`, 'loading');

    if (zyx_item.zyx_method === 'POST' && zyx_item.zyx_path.endsWith('/llm_stream')) {
      // 流式接口返回 SSE 文本，展示原始推送内容
      try {
        const zyx_streamResponse = await fetch(zyx_fullUrl(zyx_item.zyx_path), zyx_options);
        const zyx_streamText = await zyx_streamResponse.text();
        console.log('[zyx] 流式接口原始 SSE 数据：', zyx_streamText);
        zyx_result.textContent = zyx_streamText;
        zyx_setStatus('请求完成：流式接口返回原始 SSE 数据', 'success');
      } catch (zyx_error) {
        console.error('[zyx] 接口测试异常：', zyx_error);
        zyx_result.textContent = '请求失败：无法连接后端服务';
        zyx_setStatus('请求失败：无法连接后端服务', 'error');
      }
      return;
    }

    try {
      const zyx_response = await fetch(zyx_fullUrl(zyx_item.zyx_path), zyx_options);
      const zyx_resultData = await zyx_response.json();
      console.log('[zyx] 接口测试响应：', zyx_resultData);
      zyx_result.textContent = JSON.stringify(zyx_resultData, null, 2);
      zyx_setStatus(`请求完成：${zyx_resultData.msg}`, zyx_resultData.code === 0 ? 'success' : 'error');
    } catch (zyx_error) {
      console.error('[zyx] 接口测试异常：', zyx_error);
      zyx_result.textContent = '请求失败：无法连接后端服务';
      zyx_setStatus('请求失败：无法连接后端服务', 'error');
    }
  }

  zyx_runButton.addEventListener('click', zyx_runRequest);
  zyx_loadInfo();
})();
