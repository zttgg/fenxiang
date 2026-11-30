/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

(function zyx_initSentiment() {
  const zyx_input = document.getElementById('zyx_senti_input');
  const zyx_count = document.getElementById('zyx_senti_count');
  const zyx_submit = document.getElementById('zyx_senti_submit');
  const zyx_result = document.getElementById('zyx_senti_result');
  const zyx_raw = document.getElementById('zyx_senti_raw');
  const zyx_status = document.getElementById('zyx_senti_status');
  const zyx_quickButtons = document.querySelectorAll('.zyx_chat_quick_item');

  if (!zyx_input || !zyx_submit || !zyx_result) {
    return;
  }

  const zyx_sentimentMap = {
    positive: { label: '正面', cls: 'zyx_senti_badge--positive' },
    neutral: { label: '中性', cls: 'zyx_senti_badge--neutral' },
    negative: { label: '负面', cls: 'zyx_senti_badge--negative' }
  };

  function zyx_setStatus(zyx_text) {
    zyx_status.textContent = zyx_text;
  }

  function zyx_updateCount() {
    zyx_count.textContent = `${zyx_input.value.length} / 500`;
  }

  function zyx_escapeHtml(zyx_text) {
    return String(zyx_text == null ? '' : zyx_text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function zyx_renderResult(zyx_data) {
    const zyx_sentiment = zyx_data.zyx_sentiment || 'neutral';
    const zyx_info = zyx_sentimentMap[zyx_sentiment] || zyx_sentimentMap.neutral;
    const zyx_score = Number.isFinite(Number(zyx_data.zyx_score)) ? Number(zyx_data.zyx_score) : 0;
    const zyx_percent = Math.round(zyx_score * 100);
    const zyx_keywords = Array.isArray(zyx_data.zyx_keywords) ? zyx_data.zyx_keywords : [];
    const zyx_summary = zyx_data.zyx_summary || '';

    let zyx_html = '';
    zyx_html += '<div class="zyx_senti_card">';
    zyx_html += '<div class="zyx_senti_head">';
    zyx_html += `<span class="zyx_senti_badge ${zyx_info.cls}">${zyx_info.label}</span>`;
    zyx_html += `<span class="zyx_senti_score">置信度 ${zyx_percent}%</span>`;
    zyx_html += '</div>';
    zyx_html += '<div class="zyx_senti_bar"><span class="zyx_senti_bar_fill" style="width:' + zyx_percent + '%"></span></div>';

    if (zyx_keywords.length > 0) {
      zyx_html += '<div class="zyx_senti_keywords">';
      zyx_keywords.forEach(function zyx_addKeyword(zyx_word) {
        zyx_html += `<span class="zyx_senti_keyword">${zyx_escapeHtml(zyx_word)}</span>`;
      });
      zyx_html += '</div>';
    }

    if (zyx_summary) {
      zyx_html += `<p class="zyx_senti_summary">${zyx_escapeHtml(zyx_summary)}</p>`;
    }
    zyx_html += '</div>';

    zyx_result.innerHTML = zyx_html;
    zyx_result.classList.add('zyx_senti_result--has');
    zyx_raw.textContent = JSON.stringify(zyx_data, null, 2);
  }

  function zyx_renderError(zyx_text) {
    zyx_result.innerHTML = `<div class="zyx_senti_placeholder">${zyx_escapeHtml(zyx_text)}</div>`;
    zyx_result.classList.remove('zyx_senti_result--has');
    zyx_raw.textContent = '';
  }

  async function zyx_analyze(zyx_review) {
    zyx_setStatus('正在分析…');
    zyx_submit.disabled = true;
    zyx_submit.textContent = '分析中...';

    console.log('[zyx] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify({ review: zyx_review }, null, 2));
    console.log('[zyx] ===== 发送给大模型的数据 END =====');

    try {
      const zyx_response = await fetch('/api/sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ review: zyx_review })
      });
      const zyx_result = await zyx_response.json();

      console.log('[zyx] ===== 接收自大模型的数据 START =====');
      console.log(JSON.stringify(zyx_result, null, 2));
      console.log('[zyx] ===== 接收自大模型的数据 END =====');

      if (zyx_result.code === 0 && zyx_result.data.zyx_structured) {
        zyx_renderResult(zyx_result.data);
        zyx_setStatus('分析完成');
      } else if (zyx_result.code === 0) {
        zyx_result.innerHTML = '<div class="zyx_senti_placeholder">模型未返回标准 JSON，原始文本如下：</div><pre class="zyx_senti_raw">' +
          zyx_escapeHtml(zyx_result.data.zyx_raw_reply || '') + '</pre>';
        zyx_raw.textContent = JSON.stringify(zyx_result.data, null, 2);
        zyx_setStatus('模型未返回 JSON');
      } else {
        zyx_renderError(`分析失败：${zyx_result.msg}`);
        zyx_setStatus('分析失败');
      }
    } catch (zyx_error) {
      console.error('[zyx] 情感分析请求异常：', zyx_error);
      zyx_renderError('请求失败：无法连接后端服务，请确认服务已启动');
      zyx_setStatus('连接失败');
    } finally {
      zyx_submit.disabled = false;
      zyx_submit.textContent = '分析情感 →';
    }
  }

  function zyx_submitReview() {
    const zyx_text = zyx_input.value.trim();
    if (!zyx_text) {
      zyx_setStatus('请输入评论内容');
      return;
    }
    zyx_analyze(zyx_text);
  }

  zyx_submit.addEventListener('click', zyx_submitReview);
  zyx_input.addEventListener('input', zyx_updateCount);
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_useQuick() {
      zyx_input.value = zyx_button.dataset.zyxReview || zyx_button.textContent.trim();
      zyx_updateCount();
      zyx_submitReview();
    });
  });

  zyx_updateCount();
})();
