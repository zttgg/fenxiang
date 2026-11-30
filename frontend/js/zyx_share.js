/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  分享页（share.html）的全部前端交互，分两个独立模块：
   模块一 zyx_initShareNav  —— 左侧目录平滑滚动 + 滚动时自动高亮当前章节；
   模块二 zyx_initShareDemo —— 第 6 节的真实聊天演示区（调用 /api/chat，与 tutor.html 同源）。

【答辩要点】
  - 模块一是纯前端交互，没有后端参与；模块二才真正请求大模型；
  - 两个模块都用 IIFE 包裹，互不污染全局变量。
*/
'use strict';

// ===== 模块一：左侧目录导航 =====
(function zyx_initShareNav() {
  const zyx_links = document.querySelectorAll('.zyx_share_nav_item');
  const zyx_sections = document.querySelectorAll('.zyx_share_card');

  if (!zyx_links.length || !zyx_sections.length) {
    return;
  }

  // 【高亮联动】把 href 指向当前章节 id 的目录项设为 active，其余移除。
  // 点击目录和滚动页面都会调用它，保证两种操作下高亮状态一致。
  function zyx_setActive(zyx_id) {
    zyx_links.forEach(function zyx_updateOne(zyx_link) {
      const zyx_target = zyx_link.getAttribute('href') || '';
      zyx_link.classList.toggle('zyx_share_nav_item--active', zyx_target === `#${zyx_id}`);
    });
  }

  zyx_links.forEach(function zyx_bindOne(zyx_link) {
    zyx_link.addEventListener('click', function zyx_scrollToSection(zyx_event) {
      zyx_event.preventDefault();
      const zyx_targetId = (zyx_link.getAttribute('href') || '').replace('#', '');
      const zyx_target = document.getElementById(zyx_targetId);
      if (zyx_target) {
        zyx_target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        zyx_setActive(zyx_targetId);
      }
    });
  });

  // 【滚动联动】IntersectionObserver 监听各章节是否进入视口上部区域。
  // rootMargin '-15% 0px -70% 0px' 把"视口"收窄成上方约 15% 的横带，
  // 章节滚到这条带里就高亮对应目录项——比监听 scroll 事件更省性能。
  if ('IntersectionObserver' in window) {
    const zyx_observer = new IntersectionObserver(function zyx_onIntersect(zyx_entries) {
      zyx_entries.forEach(function zyx_checkOne(zyx_entry) {
        if (zyx_entry.isIntersecting) {
          zyx_setActive(zyx_entry.target.id);
        }
      });
    }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });

    zyx_sections.forEach(function zyx_observeOne(zyx_section) {
      zyx_observer.observe(zyx_section);
    });
  }
})();

// ===== 模块二：第 6 节真实聊天演示区 =====
(function zyx_initShareDemo() {
  // 如果演示区元素不存在（比如页面结构改了），直接退出，不报错
  const zyx_form = document.getElementById('zyx_demo_form');
  const zyx_input = document.getElementById('zyx_demo_input');
  const zyx_boxes = document.getElementById('zyx_demo_messages');
  const zyx_status = document.getElementById('zyx_demo_status');
  const zyx_quickButtons = document.querySelectorAll('.zyx_share_demo_quick button');

  if (!zyx_form || !zyx_input || !zyx_boxes || !zyx_status) {
    return;
  }

  // 和 tutor.html 一样维护完整 messages 数组，让演示区的多轮对话也是真的
  let zyx_messages = [];
  let zyx_loading = false;
  let zyx_waitTimer = null;

  /** 极简 Markdown 渲染：与 tutor.js 同款，先转义再按行解析，杜绝 XSS */
  function zyx_renderMarkdown(zyx_text) {
    function zyx_escape(zyx_value) {
      return String(zyx_value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
    const zyx_lines = String(zyx_text).split('\n');
    let zyx_html = '';
    let zyx_inList = false;
    zyx_lines.forEach(function zyx_eachLine(zyx_line) {
      const zyx_raw = zyx_line.trim();
      const zyx_isListItem = /^[-*]\s+/.test(zyx_raw);
      if (!zyx_isListItem && zyx_inList) {
        zyx_html += '</ul>';
        zyx_inList = false;
      }
      if (/^#{1,6}\s+/.test(zyx_raw)) {
        const zyx_title = zyx_escape(zyx_raw.replace(/^#{1,6}\s+/, ''));
        zyx_html += `<div class="zyx_md_h">${zyx_title}</div>`;
      } else if (/^\d+\.\s+/.test(zyx_raw)) {
        const zyx_item = zyx_escape(zyx_raw.replace(/^\d+\.\s+/, ''));
        zyx_html += `<div class="zyx_md_num">${zyx_item}</div>`;
      } else if (zyx_isListItem) {
        if (!zyx_inList) {
          zyx_html += '<ul class="zyx_md_ul">';
          zyx_inList = true;
        }
        const zyx_item = zyx_escape(zyx_raw.replace(/^[-*]\s+/, ''));
        zyx_html += `<li>${zyx_item}</li>`;
      } else if (zyx_raw === '') {
        zyx_html += '<div class="zyx_md_gap"></div>';
      } else {
        zyx_html += `<div class="zyx_md_p">${zyx_escape(zyx_raw)}</div>`;
      }
    });
    if (zyx_inList) {
      zyx_html += '</ul>';
    }
    zyx_html = zyx_html
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="zyx_md_code">$1</code>');
    return zyx_html;
  }

  /** 往消息区追加一个气泡；AI 的走 Markdown 渲染，用户/系统的原样显示 */
  function zyx_addBubble(zyx_role, zyx_text) {
    const zyx_bubble = document.createElement('div');
    zyx_bubble.className = `zyx_share_demo_msg zyx_share_demo_msg--${zyx_role}`;
    if (zyx_role === 'ai') {
      zyx_bubble.innerHTML = zyx_renderMarkdown(zyx_text);
    } else {
      zyx_bubble.textContent = zyx_text;
    }
    zyx_boxes.appendChild(zyx_bubble);
    zyx_boxes.scrollTop = zyx_boxes.scrollHeight;
    return zyx_bubble;
  }

  /**
   * 【演示区提问】和 tutor.html 走完全相同的后端接口 /api/chat，
   * 保证分享页上现场演示的就是真实豆包回答，不是写死的假数据。
   */
  async function zyx_ask(zyx_text) {
    if (!zyx_text || zyx_loading) {
      return;
    }
    zyx_addBubble('me', zyx_text);
    zyx_messages.push({ role: 'user', content: zyx_text });
    zyx_loading = true;
    zyx_status.textContent = '正在思考…';

    let zyx_seconds = 0;
    zyx_waitTimer = setInterval(function zyx_tick() {
      zyx_seconds += 1;
      zyx_status.textContent = `正在思考…（${zyx_seconds} 秒）`;
    }, 1000);

    // 按项目规范：发给模型的数据和收到的响应都打印到浏览器控制台（F12 可见）
    console.log('[zyx][demo] 发送给 /api/chat：', JSON.stringify(zyx_messages));
    try {
      const zyx_response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: zyx_messages })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][demo] 接收自 /api/chat：', JSON.stringify(zyx_result));
      if (zyx_result.code === 0) {
        const zyx_reply = zyx_result.data.zyx_reply || '';
        zyx_addBubble('ai', zyx_reply);
        zyx_messages.push({ role: 'assistant', content: zyx_reply });
        zyx_status.textContent = '回复完成，可继续追问';
      } else {
        zyx_addBubble('sys', `请求失败：${zyx_result.msg}`);
        zyx_status.textContent = '请求失败';
      }
    } catch (zyx_error) {
      console.error('[zyx][demo] 请求异常：', zyx_error);
      zyx_addBubble('sys', '请求失败：无法连接后端服务，请先启动后端');
      zyx_status.textContent = '连接失败';
    } finally {
      // 成功失败都要清定时器、解锁，避免"正在思考"永远转圈
      clearInterval(zyx_waitTimer);
      zyx_waitTimer = null;
      zyx_loading = false;
      zyx_input.focus();
    }
  }

  // 输入框回车/点发送 → 提交表单（preventDefault 阻止页面刷新）
  zyx_form.addEventListener('submit', function zyx_onSubmit(zyx_event) {
    zyx_event.preventDefault();
    const zyx_text = zyx_input.value.trim();
    zyx_input.value = '';
    zyx_ask(zyx_text);
  });

  // 5 个快捷问题按钮：点一下直接把 data-zyx-q 里的问题发出去，现场演示不用手打字
  zyx_quickButtons.forEach(function zyx_bindQuick(zyx_button) {
    zyx_button.addEventListener('click', function zyx_onQuick() {
      zyx_ask(zyx_button.dataset.zyxQ || '');
    });
  });
})();
