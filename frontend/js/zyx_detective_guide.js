/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：deepseek-flash

【文件职责】
  「AI 迷雾侦探社 · 跟做手册」页面的轻交互：
  1. 左侧目录随滚动高亮当前章节；
  2. 代码块一键复制（含顶部“复制整段提示词”）；
  3. 验收清单勾选后写入 localStorage，刷新不丢；
  4. 顶部阅读进度条与打印按钮。

【说明】
  本页是纯静态教程，不请求后端；所有函数、变量统一 zyx_guide_ 前缀。
*/
'use strict';

(function zyx_guide_init() {
  // 每份手册用各自的 localStorage 键，避免两个页面的勾选状态互相串台
  const zyx_guide_checklistKey = (document.body && document.body.dataset.zyxGuideKey) || 'zyx_guide_checklist_v1';

  /**
   * 复制一段文本到剪贴板。
   * 优先用 navigator.clipboard；非安全上下文（如 file://）回退到 textarea。
   */
  async function zyx_guide_copyText(zyx_text) {
    if (!zyx_text) {
      return false;
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(zyx_text);
        return true;
      }
    } catch (zyx_error) {
      console.warn('[zyx][guide] clipboard API 失败，尝试回退方案：', zyx_error);
    }

    try {
      const zyx_textarea = document.createElement('textarea');
      zyx_textarea.value = zyx_text;
      zyx_textarea.style.position = 'fixed';
      zyx_textarea.style.left = '-9999px';
      zyx_textarea.style.top = '0';
      document.body.appendChild(zyx_textarea);
      zyx_textarea.focus();
      zyx_textarea.select();
      const zyx_ok = document.execCommand('copy');
      document.body.removeChild(zyx_textarea);
      return zyx_ok;
    } catch (zyx_error) {
      console.error('[zyx][guide] 复制失败：', zyx_error);
      return false;
    }
  }

  /**
   * 给按钮一个短暂的“已复制 / 失败”反馈，然后恢复原文案。
   */
  function zyx_guide_flashButton(zyx_button, zyx_text, zyx_ok) {
    if (!zyx_button.dataset.zyxGuideOriginal) {
      zyx_button.dataset.zyxGuideOriginal = zyx_button.textContent;
    }
    zyx_button.textContent = zyx_text;
    zyx_button.classList.toggle('is-done', zyx_ok);
    window.setTimeout(function zyx_restore() {
      zyx_button.textContent = zyx_button.dataset.zyxGuideOriginal;
      zyx_button.classList.remove('is-done');
    }, 1300);
  }

  /**
   * 绑定两种复制按钮：
   * - data-zyx-guide-copy：复制同一代码块里的 <pre>；
   * - data-zyx-guide-copy-target：复制指定选择器的内容（顶部“复制整段提示词”）。
   */
  function zyx_guide_initCopy() {
    document.querySelectorAll('[data-zyx-guide-copy]').forEach(function zyx_bindCode(zyx_button) {
      zyx_button.addEventListener('click', async function zyx_onCopyCode() {
        const zyx_codeBox = zyx_button.closest('.zyx_guide_code');
        const zyx_pre = zyx_codeBox ? zyx_codeBox.querySelector('pre') : null;
        const zyx_ok = await zyx_guide_copyText(zyx_pre ? zyx_pre.innerText : '');
        zyx_guide_flashButton(zyx_button, zyx_ok ? '已复制' : '复制失败', zyx_ok);
      });
    });

    document.querySelectorAll('[data-zyx-guide-copy-target]').forEach(function zyx_bindTarget(zyx_button) {
      zyx_button.addEventListener('click', async function zyx_onCopyTarget() {
        const zyx_selector = zyx_button.dataset.zyxGuideCopyTarget;
        const zyx_target = zyx_selector ? document.querySelector(zyx_selector) : null;
        const zyx_ok = await zyx_guide_copyText(zyx_target ? zyx_target.innerText : '');
        zyx_guide_flashButton(zyx_button, zyx_ok ? '已复制整段提示词' : '复制失败', zyx_ok);
      });
    });
  }

  /**
   * 目录高亮：找最后一个“顶部已经滚过”的章节，给它对应的目录项加 is-active。
   */
  function zyx_guide_initToc() {
    const zyx_sections = Array.from(document.querySelectorAll('.zyx_guide_section[id]'));
    const zyx_links = Array.from(document.querySelectorAll('.zyx_guide_toc a[href^="#"]'));
    if (zyx_sections.length === 0 || zyx_links.length === 0) {
      return;
    }

    function zyx_refreshActive() {
      let zyx_currentId = zyx_sections[0].id;
      zyx_sections.forEach(function zyx_check(zyx_section) {
        if (zyx_section.getBoundingClientRect().top <= 120) {
          zyx_currentId = zyx_section.id;
        }
      });
      zyx_links.forEach(function zyx_sync(zyx_link) {
        const zyx_isActive = zyx_link.getAttribute('href') === '#' + zyx_currentId;
        zyx_link.classList.toggle('is-active', zyx_isActive);
      });
    }

    window.addEventListener('scroll', zyx_refreshActive, { passive: true });
    window.addEventListener('resize', zyx_refreshActive);
    zyx_refreshActive();
  }

  /**
   * 顶部阅读进度条：按“已滚动距离 / 可滚动总距离”计算宽度。
   */
  function zyx_guide_initProgress() {
    const zyx_bar = document.getElementById('zyx_guide_progress');
    if (!zyx_bar) {
      return;
    }
    function zyx_refreshProgress() {
      const zyx_total = document.documentElement.scrollHeight - window.innerHeight;
      const zyx_percent = zyx_total > 0 ? (window.scrollY / zyx_total) * 100 : 0;
      zyx_bar.style.width = Math.max(0, Math.min(100, zyx_percent)) + '%';
    }
    window.addEventListener('scroll', zyx_refreshProgress, { passive: true });
    window.addEventListener('resize', zyx_refreshProgress);
    zyx_refreshProgress();
  }

  /**
   * 验收清单：勾选状态写入 localStorage，刷新页面后恢复。
   */
  function zyx_guide_initChecklist() {
    const zyx_checkboxes = Array.from(document.querySelectorAll('[data-zyx-guide-check]'));
    const zyx_progress = document.getElementById('zyx_guide_check_progress');
    if (zyx_checkboxes.length === 0) {
      return;
    }

    let zyx_saved = [];
    try {
      zyx_saved = JSON.parse(localStorage.getItem(zyx_guide_checklistKey) || '[]');
    } catch (zyx_error) {
      zyx_saved = [];
    }

    function zyx_syncLabel(zyx_checkbox) {
      const zyx_label = zyx_checkbox.closest('label');
      if (zyx_label) {
        zyx_label.classList.toggle('is-done', zyx_checkbox.checked);
      }
    }

    function zyx_save() {
      const zyx_values = zyx_checkboxes.map(function zyx_value(zyx_checkbox) {
        return zyx_checkbox.checked;
      });
      const zyx_done = zyx_values.filter(Boolean).length;
      if (zyx_progress) {
        zyx_progress.textContent = `已完成 ${zyx_done}/${zyx_checkboxes.length}`;
      }
      try {
        localStorage.setItem(zyx_guide_checklistKey, JSON.stringify(zyx_values));
      } catch (zyx_error) {
        console.warn('[zyx][guide] 清单状态保存失败：', zyx_error);
      }
    }

    zyx_checkboxes.forEach(function zyx_restore(zyx_checkbox, zyx_index) {
      zyx_checkbox.checked = Boolean(zyx_saved[zyx_index]);
      zyx_syncLabel(zyx_checkbox);
      zyx_checkbox.addEventListener('change', function zyx_onChange() {
        zyx_syncLabel(zyx_checkbox);
        zyx_save();
      });
    });
    zyx_save();
  }

  /**
   * 打印 / 导出 PDF。
   */
  function zyx_guide_initPrint() {
    document.querySelectorAll('[data-zyx-guide-print]').forEach(function zyx_bind(zyx_button) {
      zyx_button.addEventListener('click', function zyx_onPrint() {
        window.print();
      });
    });
  }

  // 让目录锚点滚动更顺滑（只在手册页生效）
  document.documentElement.style.scrollBehavior = 'smooth';

  zyx_guide_initCopy();
  zyx_guide_initToc();
  zyx_guide_initProgress();
  zyx_guide_initChecklist();
  zyx_guide_initPrint();

  console.log('[zyx][guide] 跟做手册初始化完成：目录高亮、代码复制、验收清单、阅读进度已就绪。');
})();
