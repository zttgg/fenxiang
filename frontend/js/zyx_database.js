/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initDatabasePage() {
  const zyx_form = document.getElementById('zyx_db_form');
  const zyx_userInput = document.getElementById('zyx_db_user');
  const zyx_passwordInput = document.getElementById('zyx_db_password');
  const zyx_submitButton = document.getElementById('zyx_db_submit');
  const zyx_status = document.getElementById('zyx_db_status');

  if (!zyx_form || !zyx_userInput || !zyx_passwordInput || !zyx_submitButton || !zyx_status) {
    return;
  }

  function zyx_showStatus(zyx_message, zyx_type) {
    zyx_status.textContent = zyx_message;
    zyx_status.className = `zyx_db_status zyx_db_status--${zyx_type}`;
  }

  async function zyx_loadDefaults() {
    try {
      const zyx_response = await fetch('/api/zyx_db_defaults');
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 默认配置响应：', { code: zyx_result.code, msg: zyx_result.msg });
      if (zyx_result.code === 0) {
        zyx_userInput.value = zyx_result.data.zyx_user || '';
        zyx_passwordInput.value = zyx_result.data.zyx_password || '';
      } else {
        console.error('[zyx] 默认配置加载失败：', zyx_result.msg);
      }
    } catch (zyx_error) {
      console.error('[zyx] 默认配置请求异常：', zyx_error);
      zyx_showStatus('默认配置加载失败，请手动输入账号密码', 'error');
    }
  }

  async function zyx_connectDatabase(zyx_event) {
    zyx_event.preventDefault();
    const zyx_user = zyx_userInput.value.trim();
    const zyx_password = zyx_passwordInput.value;

    if (!zyx_user || !zyx_password) {
      zyx_showStatus('请先填写用户名和密码', 'error');
      return;
    }

    zyx_submitButton.disabled = true;
    zyx_submitButton.textContent = '连接中...';
    zyx_showStatus('正在连接数据库，请稍候', 'loading');

    try {
      const zyx_response = await fetch('/api/zyx_db_connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zyx_user: zyx_user, zyx_password: zyx_password })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 数据库连接响应：', zyx_result);
      if (zyx_result.code === 0) {
        zyx_showStatus(`连接成功：${zyx_result.msg}`, 'success');
      } else {
        console.error('[zyx] 数据库连接失败：', zyx_result.msg);
        zyx_showStatus(`连接失败：${zyx_result.msg}`, 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx] 数据库连接请求异常：', zyx_error);
      zyx_showStatus('连接失败：无法访问后端服务，请确认服务已启动', 'error');
    } finally {
      zyx_submitButton.disabled = false;
      zyx_submitButton.textContent = '连接数据库';
    }
  }

  zyx_form.addEventListener('submit', zyx_connectDatabase);
  zyx_loadDefaults();
})();
