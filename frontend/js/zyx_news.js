/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initNewsPage() {
  const zyx_apiLink = document.getElementById('zyx_news_api_link');
  const zyx_total = document.getElementById('zyx_news_total');
  const zyx_status = document.getElementById('zyx_news_status');
  const zyx_list = document.getElementById('zyx_news_list');
  const zyx_json = document.getElementById('zyx_news_json');

  if (!zyx_apiLink || !zyx_total || !zyx_status || !zyx_list || !zyx_json) {
    return;
  }

  zyx_apiLink.href = '/api/zyx_news_list';
  zyx_apiLink.textContent = window.location.origin + '/api/zyx_news_list';

  function zyx_createNewsCard(zyx_news) {
    const zyx_card = document.createElement('article');
    zyx_card.className = 'zyx_news_card';

    const zyx_meta = document.createElement('div');
    zyx_meta.className = 'zyx_news_meta';
    zyx_meta.textContent = `${zyx_news.zyx_category} · ${zyx_news.zyx_source} · ${zyx_news.zyx_published_at}`;

    const zyx_title = document.createElement('h3');
    zyx_title.className = 'zyx_news_title';
    zyx_title.textContent = zyx_news.zyx_title;

    const zyx_summary = document.createElement('p');
    zyx_summary.className = 'zyx_news_summary';
    zyx_summary.textContent = zyx_news.zyx_summary;

    const zyx_link = document.createElement('a');
    zyx_link.className = 'zyx_news_link';
    zyx_link.href = zyx_news.zyx_url;
    zyx_link.target = '_blank';
    zyx_link.rel = 'noopener noreferrer';
    zyx_link.textContent = '查看来源 →';

    zyx_card.append(zyx_meta, zyx_title, zyx_summary, zyx_link);
    return zyx_card;
  }

  async function zyx_loadNews() {
    try {
      const zyx_response = await fetch('/api/zyx_news_list');
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 科技新闻接口响应：', zyx_result);

      if (zyx_result.code !== 0) {
        console.error('[zyx] 科技新闻加载失败：', zyx_result.msg);
        zyx_status.textContent = `数据加载失败：${zyx_result.msg}`;
        zyx_status.className = 'zyx_db_status zyx_db_status--error';
        return;
      }

      const zyx_newsList = zyx_result.data.zyx_list || [];
      zyx_total.textContent = `共 ${zyx_result.data.zyx_total} 条`;
      zyx_status.textContent = zyx_result.msg;
      zyx_status.className = 'zyx_db_status zyx_db_status--success';

      zyx_list.replaceChildren();
      zyx_newsList.forEach(function zyx_renderOne(zyx_news) {
        zyx_list.appendChild(zyx_createNewsCard(zyx_news));
      });

      zyx_json.textContent = JSON.stringify(zyx_result, null, 2);
    } catch (zyx_error) {
      console.error('[zyx] 科技新闻请求异常：', zyx_error);
      zyx_status.textContent = '数据加载失败：无法访问后端接口，请确认服务已启动';
      zyx_status.className = 'zyx_db_status zyx_db_status--error';
    }
  }

  zyx_loadNews();
})();
