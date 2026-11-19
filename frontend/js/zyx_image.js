/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initImagePage() {
  const zyx_apiPath = '/api/zyx_gallery';
  const zyx_apiLink = document.getElementById('zyx_image_api_link');
  const zyx_total = document.getElementById('zyx_image_total');
  const zyx_filters = document.getElementById('zyx_gallery_filters');
  const zyx_count = document.getElementById('zyx_gallery_count');
  const zyx_status = document.getElementById('zyx_image_status');
  const zyx_list = document.getElementById('zyx_image_list');
  const zyx_json = document.getElementById('zyx_image_json');

  if (!zyx_apiLink || !zyx_total || !zyx_filters || !zyx_count || !zyx_status || !zyx_list || !zyx_json) {
    return;
  }

  zyx_apiLink.href = zyx_apiPath;
  zyx_apiLink.textContent = window.location.origin + zyx_apiPath;

  let zyx_allItems = [];
  let zyx_activeCategory = '全部';

  function zyx_createGalleryCard(zyx_item) {
    const zyx_card = document.createElement('article');
    zyx_card.className = 'zyx_gallery_card';

    const zyx_media = document.createElement('div');
    zyx_media.className = 'zyx_gallery_media';

    const zyx_image = document.createElement('img');
    zyx_image.className = 'zyx_gallery_image';
    zyx_image.src = zyx_item.zyx_image_url;
    zyx_image.alt = zyx_item.zyx_title;
    zyx_image.loading = 'lazy';

    const zyx_overlay = document.createElement('div');
    zyx_overlay.className = 'zyx_gallery_overlay';

    const zyx_badge = document.createElement('span');
    zyx_badge.className = 'zyx_gallery_badge';
    zyx_badge.textContent = zyx_item.zyx_category;

    const zyx_title = document.createElement('h3');
    zyx_title.className = 'zyx_gallery_title';
    zyx_title.textContent = zyx_item.zyx_title;

    zyx_overlay.append(zyx_badge, zyx_title);
    zyx_media.append(zyx_image, zyx_overlay);

    const zyx_body = document.createElement('div');
    zyx_body.className = 'zyx_gallery_body';

    const zyx_desc = document.createElement('p');
    zyx_desc.className = 'zyx_gallery_desc';
    zyx_desc.textContent = zyx_item.zyx_summary;

    const zyx_date = document.createElement('div');
    zyx_date.className = 'zyx_gallery_date';
    zyx_date.textContent = `发布日期：${zyx_item.zyx_published_at}`;

    zyx_body.append(zyx_desc, zyx_date);
    zyx_card.append(zyx_media, zyx_body);
    return zyx_card;
  }

  function zyx_renderCards() {
    const zyx_items = zyx_activeCategory === '全部'
      ? zyx_allItems
      : zyx_allItems.filter(function zyx_filterOne(zyx_item) {
        return zyx_item.zyx_category === zyx_activeCategory;
      });

    zyx_count.textContent = `本次共返回 ${zyx_items.length} 条图文（数据来自接口 ${zyx_apiPath}）`;
    zyx_list.replaceChildren();
    zyx_items.forEach(function zyx_renderOne(zyx_item) {
      zyx_list.appendChild(zyx_createGalleryCard(zyx_item));
    });
  }

  function zyx_renderFilters() {
    const zyx_counter = new Map();
    zyx_allItems.forEach(function zyx_countOne(zyx_item) {
      zyx_counter.set(zyx_item.zyx_category, (zyx_counter.get(zyx_item.zyx_category) || 0) + 1);
    });

    const zyx_categories = ['全部'].concat(Array.from(zyx_counter.keys()));
    zyx_filters.replaceChildren();

    zyx_categories.forEach(function zyx_createChip(zyx_category) {
      const zyx_chip = document.createElement('button');
      zyx_chip.type = 'button';
      zyx_chip.className = 'zyx_gallery_chip';
      if (zyx_category === zyx_activeCategory) {
        zyx_chip.classList.add('zyx_gallery_chip--active');
      }
      const zyx_amount = zyx_category === '全部' ? zyx_allItems.length : zyx_counter.get(zyx_category);
      zyx_chip.textContent = `${zyx_category} (${zyx_amount})`;
      zyx_chip.addEventListener('click', function zyx_onChipClick() {
        zyx_activeCategory = zyx_category;
        zyx_renderFilters();
        zyx_renderCards();
      });
      zyx_filters.appendChild(zyx_chip);
    });
  }

  async function zyx_loadGallery() {
    try {
      const zyx_response = await fetch(zyx_apiPath);
      const zyx_result = await zyx_response.json();
      console.log('[zyx] 图文接口响应：', zyx_result);

      if (zyx_result.code !== 0) {
        console.error('[zyx] 图文列表加载失败：', zyx_result.msg);
        zyx_status.textContent = `数据加载失败：${zyx_result.msg}`;
        zyx_status.className = 'zyx_db_status zyx_db_status--error';
        return;
      }

      zyx_allItems = zyx_result.data.zyx_list || [];
      zyx_total.textContent = `共 ${zyx_result.data.zyx_total} 条`;
      zyx_status.textContent = zyx_result.msg;
      zyx_status.className = 'zyx_db_status zyx_db_status--success';

      zyx_renderFilters();
      zyx_renderCards();
      zyx_json.textContent = JSON.stringify(zyx_result, null, 2);
    } catch (zyx_error) {
      console.error('[zyx] 图文列表请求异常：', zyx_error);
      zyx_status.textContent = '数据加载失败：无法访问后端接口，请确认服务已启动';
      zyx_status.className = 'zyx_db_status zyx_db_status--error';
    }
  }

  zyx_loadGallery();
})();
