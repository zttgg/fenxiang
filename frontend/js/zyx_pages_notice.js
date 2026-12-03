/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash

【文件说明】
  在线静态托管（GitHub Pages）提示条。
  仓库用 Pages 托管时只有静态文件，没有 Node 后端，AI 功能会请求失败。
  本脚本只在 github.io 域名下注入一条底部提示，告诉访问者需要本地启动后端；
  本地 8029 访问时完全不出现，不影响课堂演示。
  关闭状态记在 localStorage，刷新后不再打扰。
*/
(function zyx_pages_notice_init() {
  'use strict';

  const zyx_NoticeKey = 'zyx_pages_notice_closed_v1';
  const zyx_IsPages = /\.github\.io$/i.test(window.location.hostname);
  if (!zyx_IsPages) return;

  try {
    if (window.localStorage.getItem(zyx_NoticeKey) === '1') return;
  } catch (zyx_error) {
    // 隐私模式下 localStorage 可能不可用，忽略即可，照常显示提示
  }

  function zyx_mountNotice() {
    if (document.getElementById('zyx_pages_notice')) return;

    const zyx_box = document.createElement('div');
    zyx_box.id = 'zyx_pages_notice';
    zyx_box.setAttribute('role', 'note');
    zyx_box.style.cssText = [
      'position:fixed',
      'left:16px',
      'right:16px',
      'bottom:16px',
      'z-index:9999',
      'display:flex',
      'align-items:flex-start',
      'gap:12px',
      'padding:14px 16px',
      'background:#0f172a',
      'color:#e2e8f0',
      'border-radius:12px',
      'box-shadow:0 10px 30px rgba(15,23,42,.35)',
      'font-size:13px',
      'line-height:1.7',
      'font-family:"Microsoft YaHei","PingFang SC",sans-serif'
    ].join(';');

    const zyx_text = document.createElement('div');
    zyx_text.style.cssText = 'flex:1';
    zyx_text.innerHTML =
      '<strong style="color:#fff">在线预览说明：</strong>' +
      '本站用 GitHub Pages 托管。<strong style="color:#5eead4">科技新闻、图文列表、知识库文档、数据库连接</strong>' +
      '已通过 Supabase 云端数据的静态快照展示，可直接查看。' +
      'AI 对话、语音识别、图像识别、视频分析、生成式界面等功能需要本机启动后端：' +
      '<code style="background:#1e293b;padding:2px 6px;border-radius:5px">cd backend</code> → ' +
      '<code style="background:#1e293b;padding:2px 6px;border-radius:5px">npm i</code> → ' +
      '<code style="background:#1e293b;padding:2px 6px;border-radius:5px">npm run start</code>' +
      '，然后访问 <a href="http://localhost:8029" style="color:#a5b4fc">http://localhost:8029</a>。';

    const zyx_close = document.createElement('button');
    zyx_close.type = 'button';
    zyx_close.textContent = '知道了';
    zyx_close.style.cssText = [
      'flex:none',
      'padding:6px 14px',
      'border:1px solid #334155',
      'border-radius:8px',
      'background:#1e293b',
      'color:#e2e8f0',
      'font-size:13px',
      'cursor:pointer'
    ].join(';');
    zyx_close.addEventListener('click', function () {
      zyx_box.remove();
      try { window.localStorage.setItem(zyx_NoticeKey, '1'); } catch (zyx_error) { /* 忽略 */ }
    });

    zyx_box.appendChild(zyx_text);
    zyx_box.appendChild(zyx_close);
    document.body.appendChild(zyx_box);
  }

  if (document.body) {
    zyx_mountNotice();
  } else {
    document.addEventListener('DOMContentLoaded', zyx_mountNotice);
  }
})();
