/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash

【文件职责】
  AI 生成式界面工坊（Generative UI）的后端：
  把用户的一句中文需求交给大模型，让模型输出一份"界面描述 JSON"（不是自然语言），
  前端再把这份 JSON 渲染成可以真实点击、填写的页面。

【答辩要点】
  1. 与"客服 / 知识库 / 语音 / 图片"完全不同：模型产出的是结构化界面协议，不是聊天文本；
  2. 后端做白名单兜底：只允许 8 种区块类型、字段长度截断，避免模型乱输出把前端渲染搞崩；
  3. 支持二次修改：带上上一版 schema，让模型做增量修改而不是从零重写。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

const zyx_baseUrl = (process.env.QINIU_BASE_URL || 'https://api.qnaigc.com/v1').replace(/\/$/, '');
const zyx_apiUrl = `${zyx_baseUrl}/chat/completions`;
const zyx_maxBlocks = 7;

/* 只有这 8 种区块能被前端渲染，其余一律丢弃 */
const zyx_blockTypes = ['hero', 'stats', 'cards', 'form', 'list', 'chart', 'notice', 'cta'];
const zyx_inputTypes = ['text', 'number', 'email', 'tel', 'date', 'select', 'textarea', 'radio'];

const zyx_systemPrompt = [
  '你是"生成式界面"引擎：把用户的一句中文需求，转换成一个可以直接渲染成网页的界面描述。',
  '只输出一个 JSON 对象，不要输出 Markdown 代码块、注释或任何解释文字。',
  'JSON 顶层字段：',
  '  zyx_page_title：页面标题（不超过 16 字）；',
  '  zyx_page_desc：一句话说明（不超过 40 字）；',
  '  zyx_blocks：区块数组，最多 7 个，按页面从上到下的顺序排列。',
  'zyx_blocks 中每个区块必须包含 zyx_type，取值只能是：hero、stats、cards、form、list、chart、notice、cta。各类型字段如下：',
  '  hero：{ zyx_type, zyx_badge, zyx_title, zyx_desc }',
  '  stats：{ zyx_type, zyx_title, zyx_items:[{ zyx_label, zyx_value, zyx_hint }] }，2~4 项',
  '  cards：{ zyx_type, zyx_title, zyx_items:[{ zyx_title, zyx_desc, zyx_tag, zyx_price }] }，2~6 项，zyx_price 可留空',
  '  form：{ zyx_type, zyx_title, zyx_desc, zyx_submit, zyx_fields:[{ zyx_label, zyx_name, zyx_input, zyx_placeholder, zyx_options, zyx_required }] }，',
  '        zyx_input 只能是 text、number、email、tel、date、select、textarea、radio 之一；zyx_options 只在 select 或 radio 时给出，是字符串数组；zyx_name 用英文小写加下划线',
  '  list：{ zyx_type, zyx_title, zyx_items:["条目文本"] }，3~6 条',
  '  chart：{ zyx_type, zyx_title, zyx_labels:["标签"], zyx_values:[数字] }，3~5 组，标签与数值一一对应，数值要符合业务含义',
  '  notice：{ zyx_type, zyx_title, zyx_desc }',
  '  cta：{ zyx_text, zyx_desc }',
  '硬性要求：所有文案使用简体中文；数字合理；不要编造真实品牌名；不要输出 JSON 以外的任何字符；至少包含一个 form 或 chart 区块，保证页面可交互。'
].join('\n');

/* 把任意值安全转成截断后的字符串 */
function zyx_text(zyx_value, zyx_max) {
  let zyx_s = '';
  if (typeof zyx_value === 'string') {
    zyx_s = zyx_value.trim();
  } else if (typeof zyx_value === 'number' && Number.isFinite(zyx_value)) {
    zyx_s = String(zyx_value);
  }
  if (zyx_max && zyx_s.length > zyx_max) {
    zyx_s = zyx_s.slice(0, zyx_max);
  }
  return zyx_s;
}

/* 兼容模型返回 Markdown 代码块的情况 */
function zyx_parseJson(zyx_reply) {
  if (!zyx_reply || typeof zyx_reply !== 'string') {
    return null;
  }
  try {
    return JSON.parse(zyx_reply);
  } catch (zyx_ignore) { /* 继续尝试剥离代码块 */ }
  const zyx_match = zyx_reply.match(/\{[\s\S]*\}/);
  if (zyx_match) {
    try {
      return JSON.parse(zyx_match[0]);
    } catch (zyx_ignore) { /* 仍然失败 */ }
  }
  return null;
}

/* 把模型给的一条条目数组规范化 */
function zyx_normalizeStats(zyx_items) {
  const zyx_list = Array.isArray(zyx_items) ? zyx_items.slice(0, 4) : [];
  return zyx_list.map(function (zyx_item) {
    return {
      zyx_label: zyx_text(zyx_item && zyx_item.zyx_label, 12),
      zyx_value: zyx_text(zyx_item && zyx_item.zyx_value, 12),
      zyx_hint: zyx_text(zyx_item && zyx_item.zyx_hint, 18)
    };
  }).filter(function (zyx_item) {
    return zyx_item.zyx_label && zyx_item.zyx_value;
  });
}

function zyx_normalizeCards(zyx_items) {
  const zyx_list = Array.isArray(zyx_items) ? zyx_items.slice(0, 6) : [];
  return zyx_list.map(function (zyx_item) {
    return {
      zyx_title: zyx_text(zyx_item && zyx_item.zyx_title, 20),
      zyx_desc: zyx_text(zyx_item && zyx_item.zyx_desc, 60),
      zyx_tag: zyx_text(zyx_item && zyx_item.zyx_tag, 8),
      zyx_price: zyx_text(zyx_item && zyx_item.zyx_price, 12)
    };
  }).filter(function (zyx_item) {
    return zyx_item.zyx_title;
  });
}

function zyx_normalizeFields(zyx_fields) {
  const zyx_list = Array.isArray(zyx_fields) ? zyx_fields.slice(0, 8) : [];
  return zyx_list.map(function (zyx_field, zyx_index) {
    const zyx_input = zyx_text(zyx_field && zyx_field.zyx_input, 12).toLowerCase();
    const zyx_options = Array.isArray(zyx_field && zyx_field.zyx_options)
      ? zyx_field.zyx_options.slice(0, 8).map(function (zyx_opt) { return zyx_text(zyx_opt, 20); }).filter(Boolean)
      : [];
    return {
      zyx_label: zyx_text(zyx_field && zyx_field.zyx_label, 20),
      zyx_name: zyx_text(zyx_field && zyx_field.zyx_name, 24) || `zyx_field_${zyx_index + 1}`,
      zyx_input: zyx_inputTypes.indexOf(zyx_input) === -1 ? 'text' : zyx_input,
      zyx_placeholder: zyx_text(zyx_field && zyx_field.zyx_placeholder, 30),
      zyx_options: zyx_options,
      zyx_required: Boolean(zyx_field && zyx_field.zyx_required)
    };
  }).filter(function (zyx_field) {
    return zyx_field.zyx_label;
  });
}

function zyx_normalizeChart(zyx_block) {
  const zyx_labels = (Array.isArray(zyx_block.zyx_labels) ? zyx_block.zyx_labels : []).slice(0, 6)
    .map(function (zyx_label) { return zyx_text(zyx_label, 10); });
  const zyx_values = (Array.isArray(zyx_block.zyx_values) ? zyx_block.zyx_values : []).slice(0, 6)
    .map(function (zyx_value) {
      const zyx_num = Number(zyx_value);
      return Number.isFinite(zyx_num) ? zyx_num : 0;
    });
  const zyx_len = Math.min(zyx_labels.length, zyx_values.length);
  if (zyx_len < 2) {
    return null;
  }
  return {
    zyx_type: 'chart',
    zyx_title: zyx_text(zyx_block.zyx_title, 20),
    zyx_labels: zyx_labels.slice(0, zyx_len),
    zyx_values: zyx_values.slice(0, zyx_len)
  };
}

/* 单个区块规范化，类型不在白名单直接丢弃 */
function zyx_normalizeBlock(zyx_block) {
  if (!zyx_block || typeof zyx_block !== 'object') {
    return null;
  }
  const zyx_type = zyx_text(zyx_block.zyx_type, 12).toLowerCase();
  if (zyx_blockTypes.indexOf(zyx_type) === -1) {
    return null;
  }

  if (zyx_type === 'hero') {
    const zyx_title = zyx_text(zyx_block.zyx_title, 24);
    if (!zyx_title) return null;
    return {
      zyx_type: 'hero',
      zyx_badge: zyx_text(zyx_block.zyx_badge, 16),
      zyx_title: zyx_title,
      zyx_desc: zyx_text(zyx_block.zyx_desc, 80)
    };
  }

  if (zyx_type === 'stats') {
    const zyx_items = zyx_normalizeStats(zyx_block.zyx_items);
    if (!zyx_items.length) return null;
    return { zyx_type: 'stats', zyx_title: zyx_text(zyx_block.zyx_title, 20), zyx_items: zyx_items };
  }

  if (zyx_type === 'cards') {
    const zyx_items = zyx_normalizeCards(zyx_block.zyx_items);
    if (!zyx_items.length) return null;
    return { zyx_type: 'cards', zyx_title: zyx_text(zyx_block.zyx_title, 20), zyx_items: zyx_items };
  }

  if (zyx_type === 'form') {
    const zyx_fields = zyx_normalizeFields(zyx_block.zyx_fields);
    if (!zyx_fields.length) return null;
    return {
      zyx_type: 'form',
      zyx_title: zyx_text(zyx_block.zyx_title, 20),
      zyx_desc: zyx_text(zyx_block.zyx_desc, 60),
      zyx_submit: zyx_text(zyx_block.zyx_submit, 12) || '提交',
      zyx_fields: zyx_fields
    };
  }

  if (zyx_type === 'list') {
    const zyx_items = (Array.isArray(zyx_block.zyx_items) ? zyx_block.zyx_items : []).slice(0, 6)
      .map(function (zyx_item) { return zyx_text(zyx_item, 60); })
      .filter(Boolean);
    if (!zyx_items.length) return null;
    return { zyx_type: 'list', zyx_title: zyx_text(zyx_block.zyx_title, 20), zyx_items: zyx_items };
  }

  if (zyx_type === 'chart') {
    return zyx_normalizeChart(zyx_block);
  }

  if (zyx_type === 'notice') {
    const zyx_title = zyx_text(zyx_block.zyx_title, 24);
    const zyx_desc = zyx_text(zyx_block.zyx_desc, 100);
    if (!zyx_title && !zyx_desc) return null;
    return { zyx_type: 'notice', zyx_title: zyx_title, zyx_desc: zyx_desc };
  }

  if (zyx_type === 'cta') {
    const zyx_textValue = zyx_text(zyx_block.zyx_text, 16);
    if (!zyx_textValue) return null;
    return { zyx_type: 'cta', zyx_text: zyx_textValue, zyx_desc: zyx_text(zyx_block.zyx_desc, 40) };
  }

  return null;
}

function zyx_normalizePage(zyx_json) {
  const zyx_blocksRaw = Array.isArray(zyx_json.zyx_blocks) ? zyx_json.zyx_blocks : [];
  const zyx_blocks = [];
  for (let zyx_i = 0; zyx_i < zyx_blocksRaw.length && zyx_blocks.length < zyx_maxBlocks; zyx_i += 1) {
    const zyx_block = zyx_normalizeBlock(zyx_blocksRaw[zyx_i]);
    if (zyx_block) {
      zyx_blocks.push(zyx_block);
    }
  }
  return {
    zyx_page_title: zyx_text(zyx_json.zyx_page_title, 20) || 'AI 生成的页面',
    zyx_page_desc: zyx_text(zyx_json.zyx_page_desc, 60),
    zyx_blocks: zyx_blocks
  };
}

async function zyx_generate(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_need = zyx_text(zyx_body.zyx_need || zyx_body.need, 300);
  const zyx_style = zyx_text(zyx_body.zyx_style, 10);
  const zyx_schema = zyx_body.zyx_schema;

  if (!zyx_need) {
    zyx_response.zyx_fail(zyx_res, '请先描述你想要的页面，例如"一个奶茶店点单页"', 400);
    return;
  }

  const zyx_apiKey = process.env.QINIU_API_KEY;
  if (!zyx_apiKey) {
    console.error('[zyx][生成式界面] 未配置 QINIU_API_KEY');
    zyx_response.zyx_fail(zyx_res, '服务端未配置 AI 密钥，请联系管理员', 500);
    return;
  }

  const zyx_userParts = [];
  if (zyx_style) {
    zyx_userParts.push(`视觉风格偏好：${zyx_style}`);
  }
  zyx_userParts.push(`需求：${zyx_need}`);
  if (zyx_schema && typeof zyx_schema === 'object') {
    zyx_userParts.push(`上一版界面描述（JSON）：${JSON.stringify(zyx_schema)}`);
    zyx_userParts.push('请在上一版基础上按新需求修改，保留仍然适用的区块，输出完整的新 JSON。');
  }

  const zyx_messages = [
    { role: 'system', content: zyx_systemPrompt },
    { role: 'user', content: zyx_userParts.join('\n') }
  ];

  try {
    console.log('[zyx][生成式界面] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify({ zyx_need: zyx_need, zyx_style: zyx_style, zyx_hasSchema: Boolean(zyx_schema) }, null, 2));
    console.log('[zyx][生成式界面] ===== 发送给大模型的数据 END =====');

    const zyx_upstream = await fetch(zyx_apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.QINIU_MODEL || 'qwen/qwen3.8-flash-next',
        messages: zyx_messages,
        temperature: 0.5,
        max_tokens: 2400,
        stream: false,
        response_format: { type: 'json_object' }
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx][生成式界面] 上游返回错误：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, `AI 服务请求失败：${zyx_errorMsg}`, 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    const zyx_reply = zyx_choice && zyx_choice.message && zyx_choice.message.content;

    console.log('[zyx][生成式界面] ===== 接收自大模型的数据 START =====');
    console.log(zyx_reply);
    console.log('[zyx][生成式界面] ===== 接收自大模型的数据 END =====');

    const zyx_json = zyx_parseJson(zyx_reply);
    if (!zyx_json) {
      zyx_response.zyx_fail(zyx_res, '模型没有返回合法的界面 JSON，请重试', 1, {
        zyx_raw_reply: zyx_reply
      });
      return;
    }

    const zyx_page = zyx_normalizePage(zyx_json);
    if (!zyx_page.zyx_blocks.length) {
      zyx_response.zyx_fail(zyx_res, '模型返回的区块全部不合法，请换个说法重试', 1, {
        zyx_raw_reply: zyx_reply
      });
      return;
    }

    zyx_response.zyx_success(zyx_res, {
      zyx_page_title: zyx_page.zyx_page_title,
      zyx_page_desc: zyx_page.zyx_page_desc,
      zyx_blocks: zyx_page.zyx_blocks,
      zyx_block_count: zyx_page.zyx_blocks.length,
      zyx_model: process.env.QINIU_MODEL || 'qwen/qwen3.8-flash-next',
      zyx_raw_reply: zyx_reply
    }, '界面生成成功');
  } catch (zyx_error) {
    console.error('[zyx][生成式界面] 请求异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `AI 服务异常：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_generate };
