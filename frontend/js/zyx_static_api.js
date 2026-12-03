/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

【文件职责】
  GitHub Pages 静态托管适配层。Pages 只提供静态文件、没有 Node 后端，
  本脚本在 github.io 域名下拦截原生 fetch，把数据库读取类 /api/ 请求
  映射到 frontend/data/ 下的静态 JSON 快照（数据从 Supabase 云端导出）。

【为什么不直接前端连 Supabase】
  - 项目规则禁止第三方库和 CDN，不能用 @supabase/supabase-js；
  - 原生 fetch Supabase REST 需要把 key 写进前端源码，不安全；
  - 静态 JSON 快照零依赖、零密钥、可直接查看，最适合课程作业展示。

【覆盖范围】
  GET  /api/zyx_news_list    → data/zyx_news_list.json
  GET  /api/zyx_image_list   → data/zyx_image_list.json
  GET  /api/zyx_gallery      → data/zyx_image_list.json
  GET  /api/knowledge_list   → data/knowledge_list.json
  GET  /api/zyx_db_defaults  → data/zyx_db_defaults.json
  POST /api/zyx_db_connect   → data/zyx_db_connect.json
  其余 /api/ 请求（AI 对话、语音、图像识别等）不拦截，仍由页面提示"需本地后端"。
*/
(function zyx_initStaticApi() {
  'use strict';

  var zyx_isPages = /\.github\.io$/i.test(window.location.hostname);
  if (!zyx_isPages) return;

  // Pages 子路径部署：用 <base> 或脚本所在目录推算前缀，保证 data/ 路径正确
  var zyx_base = '';
  var zyx_baseTag = document.querySelector('base');
  if (zyx_baseTag && zyx_baseTag.getAttribute('href')) {
    zyx_base = zyx_baseTag.getAttribute('href');
    if (zyx_base.charAt(zyx_base.length - 1) !== '/') zyx_base += '/';
  } else {
    var zyx_script = document.currentScript;
    if (zyx_script && zyx_script.src) {
      zyx_base = zyx_script.src.replace(/\/js\/zyx_static_api\.js.*$/, '/');
    }
  }

  var zyx_map = {
    '/api/zyx_news_list': 'data/zyx_news_list.json',
    '/api/zyx_image_list': 'data/zyx_image_list.json',
    '/api/zyx_gallery': 'data/zyx_image_list.json',
    '/api/knowledge_list': 'data/knowledge_list.json',
    '/api/zyx_db_defaults': 'data/zyx_db_defaults.json',
    '/api/zyx_db_connect': 'data/zyx_db_connect.json'
  };

  var zyx_originalFetch = window.fetch;
  window.fetch = function zyx_staticFetch(zyx_input, zyx_init) {
    var zyx_url = typeof zyx_input === 'string' ? zyx_input : (zyx_input && zyx_input.url) || '';
    // 去掉查询串与页面前缀，取 /api/xxx 部分
    var zyx_clean = zyx_url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    var zyx_apiPath = zyx_clean.indexOf('/api/') === 0 ? zyx_clean : null;
    var zyx_file = zyx_apiPath ? zyx_map[zyx_apiPath] : null;

    if (!zyx_file) {
      return zyx_originalFetch.apply(window, arguments);
    }

    console.log('[zyx][static-api] 静态快照接管：' + zyx_apiPath + ' → ' + zyx_file);
    return zyx_originalFetch(zyx_base + zyx_file, zyx_init).then(function zyx_check(zyx_response) {
      if (!zyx_response.ok) {
        throw new Error('静态数据快照加载失败：' + zyx_file);
      }
      return zyx_response;
    });
  };

  // 页面上的接口链接文本在 Pages 下指向静态快照，方便查看
  document.addEventListener('DOMContentLoaded', function zyx_relabel() {
    document.querySelectorAll('a[href="/api/zyx_news_list"], a[href="/api/zyx_image_list"]').forEach(function zyx_fixOne(zyx_link) {
      var zyx_path = zyx_link.getAttribute('href');
      if (zyx_map[zyx_path]) {
        zyx_link.href = zyx_base + zyx_map[zyx_path];
        zyx_link.textContent = zyx_link.textContent.replace('/api/', '静态数据 ');
      }
    });
  });
})();
