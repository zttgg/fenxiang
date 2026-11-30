/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash

【文件职责】
  AI 生成式界面工坊的前端渲染器：
  1. 把需求发给后端 /api/genui/generate，拿到"界面协议 JSON"；
  2. 按协议把 8 种区块渲染成真实 DOM（hero / stats / cards / form / list / chart / notice / cta）；
  3. 生成的表单可以真的填写并提交，提交结果输出成 JSON；
  4. 支持二次修改、导出独立 HTML 文件、复制协议 JSON。

【答辩要点】
  - 生成页面用的 CSS 放在 ZYX_PAGE_CSS 常量里，运行时注入页面；
    导出 HTML 时复用同一份 CSS，保证"预览所见 = 导出所得"；
  - 柱状图用纯 CSS 高度 + keyframes 动画，不用 canvas，所以导出后依然有图有动画；
  - 所有文案用 textContent 写入，模型返回的内容不会被当成 HTML 执行。
*/
'use strict';

(function zyxInitGenui() {
  /* ============ 生成页面自身的样式（预览与导出共用） ============ */
  const ZYX_PAGE_CSS = [
    '.zyx_gp{--zyx-accent:#6366f1;--zyx-accent-soft:#eef2ff;--zyx-ink:#0f172a;--zyx-muted:#64748b;--zyx-line:#e2e8f0;box-sizing:border-box;min-height:100%;padding:26px 22px 40px;background:#fff;color:var(--zyx-ink);font-family:"Microsoft YaHei","PingFang SC",system-ui,sans-serif;font-size:14px;line-height:1.7;}',
    '.zyx_gp *{box-sizing:border-box;}',
    '.zyx_gp--biz{--zyx-accent:#0f766e;--zyx-accent-soft:#ecfdf5;}',
    '.zyx_gp--fun{--zyx-accent:#f97316;--zyx-accent-soft:#fff7ed;}',
    '.zyx_gp--plain{--zyx-accent:#334155;--zyx-accent-soft:#f1f5f9;}',
    '.zyx_gp_inner{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:18px;}',
    '.zyx_gp_page-head{padding-bottom:14px;border-bottom:2px solid var(--zyx-accent-soft);}',
    '.zyx_gp_page-title{margin:0;font-size:22px;letter-spacing:.5px;}',
    '.zyx_gp_page-desc{margin:6px 0 0;font-size:13px;color:var(--zyx-muted);}',
    '.zyx_gp_section{display:flex;flex-direction:column;gap:10px;}',
    '.zyx_gp_sec-title{margin:0;padding-left:10px;font-size:15px;border-left:3px solid var(--zyx-accent);}',
    '.zyx_gp_hero{padding:22px;border-radius:16px;border:1px solid var(--zyx-line);background:linear-gradient(135deg,var(--zyx-accent-soft),#fff);}',
    '.zyx_gp_badge{display:inline-block;padding:2px 10px;border-radius:999px;background:var(--zyx-accent);color:#fff;font-size:11px;}',
    '.zyx_gp_hero-title{margin:10px 0 6px;font-size:20px;}',
    '.zyx_gp_hero-desc{margin:0;font-size:13px;color:var(--zyx-muted);}',
    '.zyx_gp_stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;}',
    '.zyx_gp_stat{padding:14px;border-radius:12px;border:1px solid var(--zyx-line);background:#f8fafc;}',
    '.zyx_gp_stat-value{font-size:20px;font-weight:700;color:var(--zyx-accent);}',
    '.zyx_gp_stat-label{font-size:12px;color:var(--zyx-muted);}',
    '.zyx_gp_stat-hint{font-size:11px;color:#94a3b8;}',
    '.zyx_gp_cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;}',
    '.zyx_gp_card{padding:14px;border-radius:12px;border:1px solid var(--zyx-line);background:#fff;transition:all .18s;}',
    '.zyx_gp_card:hover{border-color:var(--zyx-accent);transform:translateY(-2px);}',
    '.zyx_gp_card-tag{display:inline-block;padding:1px 8px;border-radius:999px;background:var(--zyx-accent-soft);color:var(--zyx-accent);font-size:11px;}',
    '.zyx_gp_card-title{margin:8px 0 4px;font-size:14px;font-weight:600;}',
    '.zyx_gp_card-desc{margin:0;font-size:12px;color:var(--zyx-muted);line-height:1.6;}',
    '.zyx_gp_card-price{margin-top:8px;font-size:16px;font-weight:700;color:var(--zyx-accent);}',
    '.zyx_gp_form{display:grid;gap:12px;padding:16px;border-radius:14px;border:1px solid var(--zyx-line);background:#fcfdff;}',
    '.zyx_gp_field{display:flex;flex-direction:column;gap:6px;}',
    '.zyx_gp_field-label{font-size:12.5px;color:#334155;}',
    '.zyx_gp_field-label b{color:#ef4444;}',
    '.zyx_gp_field input,.zyx_gp_field select,.zyx_gp_field textarea{width:100%;padding:9px 11px;border:1px solid var(--zyx-line);border-radius:9px;background:#fff;color:var(--zyx-ink);font-size:13px;font-family:inherit;outline:none;transition:all .15s;}',
    '.zyx_gp_field input:focus,.zyx_gp_field select:focus,.zyx_gp_field textarea:focus{border-color:var(--zyx-accent);box-shadow:0 0 0 3px rgba(99,102,241,.12);}',
    '.zyx_gp_field textarea{min-height:78px;resize:vertical;}',
    '.zyx_gp_radios{display:flex;flex-wrap:wrap;gap:14px;}',
    '.zyx_gp_radio{display:flex;align-items:center;gap:6px;font-size:13px;color:#334155;cursor:pointer;}',
    '.zyx_gp_form-submit{margin-top:4px;padding:11px;border:none;border-radius:10px;background:var(--zyx-accent);color:#fff;font-size:14px;font-family:inherit;cursor:pointer;}',
    '.zyx_gp_list{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:13px;color:#334155;}',
    '.zyx_gp_chart{display:flex;align-items:flex-end;gap:14px;height:190px;padding:14px 16px 0;border-radius:14px;border:1px solid var(--zyx-line);background:#fcfdff;}',
    '.zyx_gp_bar-item{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%;}',
    '.zyx_gp_bar-value{font-size:11px;color:var(--zyx-muted);}',
    '.zyx_gp_bar{width:100%;max-width:46px;height:var(--zyx-h);border-radius:8px 8px 0 0;background:linear-gradient(180deg,var(--zyx-accent),rgba(99,102,241,.55));transform-origin:bottom;animation:zyx_bar_grow .75s cubic-bezier(.2,.8,.2,1) both;}',
    '.zyx_gp_bar-label{font-size:11px;color:var(--zyx-muted);padding-bottom:8px;}',
    '@keyframes zyx_bar_grow{from{transform:scaleY(0);opacity:.4;}to{transform:scaleY(1);opacity:1;}}',
    '.zyx_gp_notice{padding:12px 14px;border-radius:12px;border:1px solid #fde68a;background:#fffbeb;}',
    '.zyx_gp_notice-title{margin:0 0 4px;font-size:13.5px;color:#92400e;}',
    '.zyx_gp_notice-desc{margin:0;font-size:12.5px;color:#a16207;line-height:1.6;}',
    '.zyx_gp_cta{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:16px;border-radius:14px;border:1px solid var(--zyx-line);background:var(--zyx-accent-soft);}',
    '.zyx_gp_cta-text{margin:0;font-size:14px;font-weight:600;}',
    '.zyx_gp_cta-desc{margin:2px 0 0;font-size:12px;color:var(--zyx-muted);}',
    '.zyx_gp_cta-btn{padding:10px 20px;border:none;border-radius:999px;background:var(--zyx-accent);color:#fff;font-size:13px;font-family:inherit;cursor:pointer;}'
  ].join('\n');

  /* ============ DOM ============ */
  const zyxNeedEl = document.getElementById('zyx_gu_need');
  const zyxPresetsEl = document.getElementById('zyx_gu_presets');
  const zyxStylesEl = document.getElementById('zyx_gu_styles');
  const zyxGenerateBtn = document.getElementById('zyx_gu_generate');
  const zyxModifyInput = document.getElementById('zyx_gu_modify');
  const zyxModifyBtn = document.getElementById('zyx_gu_modifyBtn');
  const zyxStatusEl = document.getElementById('zyx_gu_status');
  const zyxJsonEl = document.getElementById('zyx_gu_json');
  const zyxPreviewEl = document.getElementById('zyx_gu_preview');
  const zyxExportBtn = document.getElementById('zyx_gu_export');
  const zyxCopyBtn = document.getElementById('zyx_gu_copy');
  const zyxDataJsonEl = document.getElementById('zyx_gu_dataJson');
  const zyxDataCopyBtn = document.getElementById('zyx_gu_dataCopy');

  if (!zyxNeedEl || !zyxGenerateBtn || !zyxPreviewEl) {
    return;
  }

  let zyxCurrent = null;
  let zyxCurrentStyle = '清新';
  let zyxLastDataText = '';

  /* ============ 工具函数 ============ */
  function zyxInjectPageCss() {
    if (document.getElementById('zyx_gu_pageStyle')) {
      return;
    }
    const zyxStyleTag = document.createElement('style');
    zyxStyleTag.id = 'zyx_gu_pageStyle';
    zyxStyleTag.textContent = ZYX_PAGE_CSS;
    document.head.appendChild(zyxStyleTag);
  }

  function zyxEl(zyxTag, zyxClass, zyxTextValue) {
    const zyxNode = document.createElement(zyxTag);
    if (zyxClass) {
      zyxNode.className = zyxClass;
    }
    if (zyxTextValue !== undefined && zyxTextValue !== null) {
      zyxNode.textContent = zyxTextValue;
    }
    return zyxNode;
  }

  function zyxStyleClass() {
    if (zyxCurrentStyle === '商务') return ' zyx_gp--biz';
    if (zyxCurrentStyle === '活泼') return ' zyx_gp--fun';
    if (zyxCurrentStyle === '简约') return ' zyx_gp--plain';
    return '';
  }

  let zyxToastTimer = null;
  function zyxToast(zyxMsg) {
    let zyxBox = document.getElementById('zyx_gu_toastBox');
    if (!zyxBox) {
      zyxBox = zyxEl('div', 'zyx_gu_toast');
      zyxBox.id = 'zyx_gu_toastBox';
      document.body.appendChild(zyxBox);
    }
    zyxBox.textContent = zyxMsg;
    zyxBox.classList.add('is-show');
    if (zyxToastTimer) {
      clearTimeout(zyxToastTimer);
    }
    zyxToastTimer = setTimeout(function () {
      zyxBox.classList.remove('is-show');
    }, 1900);
  }

  /* ============ 各区块渲染 ============ */
  function zyxRenderHero(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_hero');
    if (zyxBlock.zyx_badge) {
      zyxSec.appendChild(zyxEl('span', 'zyx_gp_badge', zyxBlock.zyx_badge));
    }
    zyxSec.appendChild(zyxEl('h2', 'zyx_gp_hero-title', zyxBlock.zyx_title));
    if (zyxBlock.zyx_desc) {
      zyxSec.appendChild(zyxEl('p', 'zyx_gp_hero-desc', zyxBlock.zyx_desc));
    }
    return zyxSec;
  }

  function zyxRenderStats(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_section');
    if (zyxBlock.zyx_title) {
      zyxSec.appendChild(zyxEl('h3', 'zyx_gp_sec-title', zyxBlock.zyx_title));
    }
    const zyxGrid = zyxEl('div', 'zyx_gp_stats');
    zyxBlock.zyx_items.forEach(function (zyxItem) {
      const zyxCard = zyxEl('div', 'zyx_gp_stat');
      zyxCard.appendChild(zyxEl('div', 'zyx_gp_stat-value', zyxItem.zyx_value));
      zyxCard.appendChild(zyxEl('div', 'zyx_gp_stat-label', zyxItem.zyx_label));
      if (zyxItem.zyx_hint) {
        zyxCard.appendChild(zyxEl('div', 'zyx_gp_stat-hint', zyxItem.zyx_hint));
      }
      zyxGrid.appendChild(zyxCard);
    });
    zyxSec.appendChild(zyxGrid);
    return zyxSec;
  }

  function zyxRenderCards(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_section');
    if (zyxBlock.zyx_title) {
      zyxSec.appendChild(zyxEl('h3', 'zyx_gp_sec-title', zyxBlock.zyx_title));
    }
    const zyxGrid = zyxEl('div', 'zyx_gp_cards');
    zyxBlock.zyx_items.forEach(function (zyxItem) {
      const zyxCard = zyxEl('div', 'zyx_gp_card');
      if (zyxItem.zyx_tag) {
        zyxCard.appendChild(zyxEl('span', 'zyx_gp_card-tag', zyxItem.zyx_tag));
      }
      zyxCard.appendChild(zyxEl('h4', 'zyx_gp_card-title', zyxItem.zyx_title));
      if (zyxItem.zyx_desc) {
        zyxCard.appendChild(zyxEl('p', 'zyx_gp_card-desc', zyxItem.zyx_desc));
      }
      if (zyxItem.zyx_price) {
        zyxCard.appendChild(zyxEl('div', 'zyx_gp_card-price', zyxItem.zyx_price));
      }
      zyxGrid.appendChild(zyxCard);
    });
    zyxSec.appendChild(zyxGrid);
    return zyxSec;
  }

  function zyxRenderField(zyxField) {
    if (zyxField.zyx_input === 'radio') {
      const zyxWrap = zyxEl('div', 'zyx_gp_field');
      const zyxLabel = zyxEl('label', 'zyx_gp_field-label', zyxField.zyx_label);
      if (zyxField.zyx_required) {
        zyxLabel.appendChild(zyxEl('b', '', ' *'));
      }
      zyxWrap.appendChild(zyxLabel);
      const zyxRadios = zyxEl('div', 'zyx_gp_radios');
      const zyxOptions = zyxField.zyx_options.length ? zyxField.zyx_options : ['是', '否'];
      zyxOptions.forEach(function (zyxOpt, zyxIdx) {
        const zyxItem = zyxEl('label', 'zyx_gp_radio');
        const zyxInput = document.createElement('input');
        zyxInput.type = 'radio';
        zyxInput.name = zyxField.zyx_name;
        zyxInput.value = zyxOpt;
        if (zyxIdx === 0) {
          zyxInput.checked = true;
        }
        zyxItem.appendChild(zyxInput);
        zyxItem.appendChild(document.createTextNode(zyxOpt));
        zyxRadios.appendChild(zyxItem);
      });
      zyxWrap.appendChild(zyxRadios);
      return zyxWrap;
    }

    const zyxWrap = zyxEl('div', 'zyx_gp_field');
    const zyxLabel = zyxEl('label', 'zyx_gp_field-label', zyxField.zyx_label);
    if (zyxField.zyx_required) {
      zyxLabel.appendChild(zyxEl('b', '', ' *'));
    }
    zyxWrap.appendChild(zyxLabel);

    let zyxInput;
    if (zyxField.zyx_input === 'select') {
      zyxInput = document.createElement('select');
      const zyxOptions = zyxField.zyx_options.length ? zyxField.zyx_options : ['请选择'];
      zyxOptions.forEach(function (zyxOpt) {
        const zyxOptEl = document.createElement('option');
        zyxOptEl.value = zyxOpt;
        zyxOptEl.textContent = zyxOpt;
        zyxInput.appendChild(zyxOptEl);
      });
    } else if (zyxField.zyx_input === 'textarea') {
      zyxInput = document.createElement('textarea');
    } else {
      zyxInput = document.createElement('input');
      zyxInput.type = zyxField.zyx_input;
    }
    zyxInput.name = zyxField.zyx_name;
    if (zyxField.zyx_placeholder) {
      zyxInput.placeholder = zyxField.zyx_placeholder;
    }
    if (zyxField.zyx_required) {
      zyxInput.required = true;
    }
    zyxWrap.appendChild(zyxInput);
    return zyxWrap;
  }

  function zyxRenderForm(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_section');
    if (zyxBlock.zyx_title) {
      zyxSec.appendChild(zyxEl('h3', 'zyx_gp_sec-title', zyxBlock.zyx_title));
    }
    if (zyxBlock.zyx_desc) {
      zyxSec.appendChild(zyxEl('p', 'zyx_gp_page-desc', zyxBlock.zyx_desc));
    }

    const zyxForm = document.createElement('form');
    zyxForm.className = 'zyx_gp_form';
    zyxBlock.zyx_fields.forEach(function (zyxField) {
      zyxForm.appendChild(zyxRenderField(zyxField));
    });

    const zyxSubmit = document.createElement('button');
    zyxSubmit.type = 'submit';
    zyxSubmit.className = 'zyx_gp_form-submit';
    zyxSubmit.textContent = zyxBlock.zyx_submit || '提交';
    zyxForm.appendChild(zyxSubmit);

    zyxForm.addEventListener('submit', function (zyxEvent) {
      zyxEvent.preventDefault();
      const zyxFormData = {};
      zyxBlock.zyx_fields.forEach(function (zyxField) {
        if (zyxField.zyx_input === 'radio') {
          const zyxChecked = zyxForm.querySelector('input[name="' + zyxField.zyx_name + '"]:checked');
          zyxFormData[zyxField.zyx_name] = zyxChecked ? zyxChecked.value : '';
          return;
        }
        const zyxInput = zyxForm.querySelector('[name="' + zyxField.zyx_name + '"]');
        zyxFormData[zyxField.zyx_name] = zyxInput ? zyxInput.value : '';
      });
      zyxLastDataText = JSON.stringify(zyxFormData, null, 2);
      zyxDataJsonEl.textContent = zyxLastDataText;
      zyxDataCopyBtn.disabled = false;
      console.log('[zyx][生成式界面] 表单提交数据：', zyxFormData);
      zyxToast('提交成功，数据已输出到下方数据面板');
    });

    zyxSec.appendChild(zyxForm);
    return zyxSec;
  }

  function zyxRenderList(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_section');
    if (zyxBlock.zyx_title) {
      zyxSec.appendChild(zyxEl('h3', 'zyx_gp_sec-title', zyxBlock.zyx_title));
    }
    const zyxList = zyxEl('ol', 'zyx_gp_list');
    zyxBlock.zyx_items.forEach(function (zyxItem) {
      zyxList.appendChild(zyxEl('li', '', zyxItem));
    });
    zyxSec.appendChild(zyxList);
    return zyxSec;
  }

  /* 柱状图：纯 CSS 高度，导出后依然有动画 */
  function zyxRenderChart(zyxBlock) {
    const zyxSec = zyxEl('section', 'zyx_gp_section');
    if (zyxBlock.zyx_title) {
      zyxSec.appendChild(zyxEl('h3', 'zyx_gp_sec-title', zyxBlock.zyx_title));
    }
    const zyxChart = zyxEl('div', 'zyx_gp_chart');
    const zyxMax = Math.max.apply(null, zyxBlock.zyx_values.concat([1]));
    zyxBlock.zyx_labels.forEach(function (zyxLabel, zyxIndex) {
      const zyxValue = zyxBlock.zyx_values[zyxIndex] || 0;
      const zyxPct = Math.max(6, Math.round((zyxValue / zyxMax) * 72) + 4);

      const zyxItem = zyxEl('div', 'zyx_gp_bar-item');
      zyxItem.appendChild(zyxEl('span', 'zyx_gp_bar-value', String(zyxValue)));
      const zyxBar = zyxEl('div', 'zyx_gp_bar');
      zyxBar.style.setProperty('--zyx-h', zyxPct + '%');
      zyxItem.appendChild(zyxBar);
      zyxItem.appendChild(zyxEl('span', 'zyx_gp_bar-label', zyxLabel));
      zyxChart.appendChild(zyxItem);
    });
    zyxSec.appendChild(zyxChart);
    return zyxSec;
  }

  function zyxRenderNotice(zyxBlock) {
    const zyxBox = zyxEl('section', 'zyx_gp_notice');
    if (zyxBlock.zyx_title) {
      zyxBox.appendChild(zyxEl('h3', 'zyx_gp_notice-title', zyxBlock.zyx_title));
    }
    if (zyxBlock.zyx_desc) {
      zyxBox.appendChild(zyxEl('p', 'zyx_gp_notice-desc', zyxBlock.zyx_desc));
    }
    return zyxBox;
  }

  function zyxRenderCta(zyxBlock) {
    const zyxBox = zyxEl('section', 'zyx_gp_cta');
    const zyxTextWrap = zyxEl('div', '');
    zyxTextWrap.appendChild(zyxEl('p', 'zyx_gp_cta-text', zyxBlock.zyx_text));
    if (zyxBlock.zyx_desc) {
      zyxTextWrap.appendChild(zyxEl('p', 'zyx_gp_cta-desc', zyxBlock.zyx_desc));
    }
    zyxBox.appendChild(zyxTextWrap);
    const zyxBtn = document.createElement('button');
    zyxBtn.type = 'button';
    zyxBtn.className = 'zyx_gp_cta-btn';
    zyxBtn.textContent = zyxBlock.zyx_text;
    zyxBtn.addEventListener('click', function () {
      zyxToast('这是生成的按钮，点击事件已经生效');
    });
    zyxBox.appendChild(zyxBtn);
    return zyxBox;
  }

  /* ============ 整页渲染 ============ */
  function zyxRenderSchema(zyxSchema) {
    zyxInjectPageCss();
    zyxPreviewEl.replaceChildren();

    const zyxPage = zyxEl('div', 'zyx_gp' + zyxStyleClass());
    const zyxInner = zyxEl('div', 'zyx_gp_inner');

    const zyxHead = zyxEl('header', 'zyx_gp_page-head');
    zyxHead.appendChild(zyxEl('h1', 'zyx_gp_page-title', zyxSchema.zyx_page_title));
    if (zyxSchema.zyx_page_desc) {
      zyxHead.appendChild(zyxEl('p', 'zyx_gp_page-desc', zyxSchema.zyx_page_desc));
    }
    zyxInner.appendChild(zyxHead);

    zyxSchema.zyx_blocks.forEach(function (zyxBlock) {
      let zyxNode = null;
      if (zyxBlock.zyx_type === 'hero') zyxNode = zyxRenderHero(zyxBlock);
      else if (zyxBlock.zyx_type === 'stats') zyxNode = zyxRenderStats(zyxBlock);
      else if (zyxBlock.zyx_type === 'cards') zyxNode = zyxRenderCards(zyxBlock);
      else if (zyxBlock.zyx_type === 'form') zyxNode = zyxRenderForm(zyxBlock);
      else if (zyxBlock.zyx_type === 'list') zyxNode = zyxRenderList(zyxBlock);
      else if (zyxBlock.zyx_type === 'chart') zyxNode = zyxRenderChart(zyxBlock);
      else if (zyxBlock.zyx_type === 'notice') zyxNode = zyxRenderNotice(zyxBlock);
      else if (zyxBlock.zyx_type === 'cta') zyxNode = zyxRenderCta(zyxBlock);
      if (zyxNode) {
        zyxInner.appendChild(zyxNode);
      }
    });

    zyxPage.appendChild(zyxInner);
    zyxPreviewEl.appendChild(zyxPage);
  }

  /* ============ 调用后端生成 ============ */
  async function zyxRequestGenerate(zyxNeed, zyxIsModify) {
    const zyxBtn = zyxIsModify ? zyxModifyBtn : zyxGenerateBtn;
    const zyxOldText = zyxBtn.textContent;
    zyxBtn.disabled = true;
    zyxBtn.textContent = '生成中...';
    zyxStatusEl.textContent = '模型思考中';

    const zyxPayload = {
      zyx_need: zyxNeed,
      zyx_style: zyxCurrentStyle
    };
    if (zyxIsModify && zyxCurrent) {
      zyxPayload.zyx_schema = zyxCurrent;
    }

    try {
      const zyxResp = await fetch('/api/genui/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyxPayload)
      });
      const zyxResult = await zyxResp.json();
      console.log('[zyx][生成式界面] 后端返回：', zyxResult);

      if (zyxResult.code !== 0) {
        zyxStatusEl.textContent = '生成失败';
        zyxToast('生成失败：' + (zyxResult.msg || '未知错误'));
        return;
      }

      const zyxData = zyxResult.data || {};
      zyxCurrent = {
        zyx_page_title: zyxData.zyx_page_title,
        zyx_page_desc: zyxData.zyx_page_desc,
        zyx_blocks: zyxData.zyx_blocks
      };

      zyxRenderSchema(zyxCurrent);
      zyxJsonEl.textContent = JSON.stringify(zyxCurrent, null, 2);
      zyxStatusEl.textContent = '已生成 ' + (zyxData.zyx_block_count || zyxData.zyx_blocks.length) + ' 个区块';
      zyxExportBtn.disabled = false;
      zyxCopyBtn.disabled = false;
      zyxModifyBtn.disabled = false;
      zyxDataJsonEl.textContent = '还没有提交数据。';
      zyxDataCopyBtn.disabled = true;
      zyxToast('页面生成成功，右侧可直接操作');
    } catch (zyxError) {
      console.error('[zyx][生成式界面] 请求异常：', zyxError);
      zyxStatusEl.textContent = '网络异常';
      zyxToast('请求失败：' + zyxError.message);
    } finally {
      zyxBtn.disabled = false;
      zyxBtn.textContent = zyxOldText;
    }
  }

  function zyxHandleGenerate() {
    const zyxNeed = zyxNeedEl.value.trim();
    if (!zyxNeed) {
      zyxToast('先写一句页面需求，或点上面的快捷模板');
      return;
    }
    zyxRequestGenerate(zyxNeed, false);
  }

  function zyxHandleModify() {
    const zyxInstruction = zyxModifyInput.value.trim();
    if (!zyxCurrent) {
      zyxToast('请先生成一个页面，再做二次修改');
      return;
    }
    if (!zyxInstruction) {
      zyxToast('说说想怎么改，例如"标题换成夜猫奶茶"');
      return;
    }
    zyxRequestGenerate(zyxInstruction, true);
  }

  /* ============ 复制 / 导出 ============ */
  async function zyxCopyText(zyxText, zyxOkMsg) {
    try {
      await navigator.clipboard.writeText(zyxText);
      zyxToast(zyxOkMsg);
    } catch (zyxError) {
      const zyxArea = document.createElement('textarea');
      zyxArea.value = zyxText;
      document.body.appendChild(zyxArea);
      zyxArea.select();
      try {
        document.execCommand('copy');
        zyxToast(zyxOkMsg);
      } catch (zyxError2) {
        zyxToast('复制失败，请手动选择文本');
      }
      document.body.removeChild(zyxArea);
    }
  }

  function zyxEscapeHtml(zyxText) {
    return String(zyxText).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function zyxExportHtml() {
    if (!zyxCurrent) {
      return;
    }
    const zyxBodyHtml = zyxPreviewEl.innerHTML;
    const zyxHtml = [
      '<!DOCTYPE html>',
      '<html lang="zh-CN">',
      '<head>',
      '<meta charset="UTF-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      '<title>' + zyxEscapeHtml(zyxCurrent.zyx_page_title) + '</title>',
      '<style>',
      'body{margin:0;background:#f1f5f9;}',
      ZYX_PAGE_CSS,
      '</style>',
      '</head>',
      '<body>',
      zyxBodyHtml,
      '</body>',
      '</html>'
    ].join('\n');

    const zyxBlob = new Blob([zyxHtml], { type: 'text/html;charset=utf-8' });
    const zyxUrl = URL.createObjectURL(zyxBlob);
    const zyxLink = document.createElement('a');
    zyxLink.href = zyxUrl;
    zyxLink.download = 'zyx-genui-' + Date.now() + '.html';
    document.body.appendChild(zyxLink);
    zyxLink.click();
    document.body.removeChild(zyxLink);
    setTimeout(function () {
      URL.revokeObjectURL(zyxUrl);
    }, 1000);
    zyxToast('已导出独立 HTML 文件');
  }

  /* ============ 事件绑定 ============ */
  zyxPresetsEl.addEventListener('click', function (zyxEvent) {
    const zyxChip = zyxEvent.target.closest('.zyx_gu_chip');
    if (!zyxChip) {
      return;
    }
    zyxNeedEl.value = zyxChip.getAttribute('data-need') || '';
    zyxNeedEl.focus();
  });

  zyxStylesEl.addEventListener('click', function (zyxEvent) {
    const zyxBtn = zyxEvent.target.closest('.zyx_gu_style');
    if (!zyxBtn) {
      return;
    }
    Array.prototype.forEach.call(zyxStylesEl.children, function (zyxChild) {
      zyxChild.classList.remove('is-active');
    });
    zyxBtn.classList.add('is-active');
    zyxCurrentStyle = zyxBtn.getAttribute('data-style') || '清新';
    if (zyxCurrent) {
      zyxRenderSchema(zyxCurrent);
    }
  });

  zyxGenerateBtn.addEventListener('click', zyxHandleGenerate);
  zyxModifyBtn.addEventListener('click', zyxHandleModify);
  zyxModifyInput.addEventListener('keydown', function (zyxEvent) {
    if (zyxEvent.key === 'Enter') {
      zyxHandleModify();
    }
  });

  zyxExportBtn.addEventListener('click', zyxExportHtml);
  zyxCopyBtn.addEventListener('click', function () {
    if (zyxCurrent) {
      zyxCopyText(JSON.stringify(zyxCurrent, null, 2), '界面协议 JSON 已复制');
    }
  });
  zyxDataCopyBtn.addEventListener('click', function () {
    if (zyxLastDataText) {
      zyxCopyText(zyxLastDataText, '表单数据已复制');
    }
  });

  zyxInjectPageCss();
})();
