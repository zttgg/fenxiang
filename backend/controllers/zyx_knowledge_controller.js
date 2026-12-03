/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_fs = require('fs');
const zyx_os = require('os');
const zyx_path = require('path');
const zyx_multer = require('multer');
const zyx_mammoth = require('mammoth');
const zyx_JSZip = require('jszip');
const zyx_WordExtractor = require('word-extractor');
const zyx_pdfParse = require('pdf-parse');
const zyx_pool = require('../models/zyx_db');
const zyx_response = require('../utils/zyx_response');
const zyx_llm = require('./zyx_llm_controller');

const zyx_uploadMiddleware = zyx_multer({
  storage: zyx_multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
}).single('file');

const zyx_supportedExt = /\.(txt|md|csv|doc|docx|ppt|pptx|pdf)$/i;

function zyx_decodeXml(zyx_text) {
  return String(zyx_text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function zyx_fixFileName(zyx_name) {
  if (/[\u00c0-\u00ff]/.test(zyx_name)) {
    const zyx_fixed = Buffer.from(zyx_name, 'latin1').toString('utf8');
    if (!zyx_fixed.includes('\ufffd')) {
      return zyx_fixed;
    }
  }
  return zyx_name;
}

function zyx_cleanText(zyx_text) {
  return String(zyx_text || '')
    .replace(/\r/g, '')
    .replace(/[\t ]+/g, ' ')
    .split('\n')
    .map(function zyx_trimLine(zyx_line) { return zyx_line.trim(); })
    .filter(Boolean)
    .join('\n');
}

async function zyx_parseDocx(zyx_buffer) {
  const zyx_parsed = await zyx_mammoth.extractRawText({ buffer: zyx_buffer });
  return zyx_parsed.value || '';
}

async function zyx_parseDoc(zyx_buffer) {
  const zyx_tempDir = zyx_fs.mkdtempSync(zyx_path.join(zyx_os.tmpdir(), 'zyx-doc-'));
  const zyx_tempFile = zyx_path.join(zyx_tempDir, 'zyx_upload.doc');
  try {
    zyx_fs.writeFileSync(zyx_tempFile, zyx_buffer);
    const zyx_extractor = new zyx_WordExtractor();
    const zyx_document = await zyx_extractor.extract(zyx_tempFile);
    return zyx_document.getBody() || '';
  } finally {
    zyx_fs.rmSync(zyx_tempDir, { recursive: true, force: true });
  }
}

async function zyx_parsePptx(zyx_buffer) {
  const zyx_zip = await zyx_JSZip.loadAsync(zyx_buffer);
  const zyx_slideNames = Object.keys(zyx_zip.files)
    .filter(function zyx_isSlide(zyx_name) { return /^ppt\/slides\/slide\d+\.xml$/i.test(zyx_name); })
    .sort(function zyx_compare(zyx_left, zyx_right) {
      return Number(zyx_left.match(/slide(\d+)/i)[1]) - Number(zyx_right.match(/slide(\d+)/i)[1]);
    });

  const zyx_lines = [];
  for (const zyx_slideName of zyx_slideNames) {
    const zyx_xml = await zyx_zip.files[zyx_slideName].async('string');
    const zyx_textNodes = zyx_xml.match(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/gi) || [];
    zyx_textNodes.forEach(function zyx_collect(zyx_node) {
      const zyx_value = zyx_decodeXml(zyx_node.replace(/^<a:t(?:\s[^>]*)?>/i, '').replace(/<\/a:t>$/i, '')).trim();
      if (zyx_value) {
        zyx_lines.push(zyx_value);
      }
    });
  }
  return zyx_lines.join('\n');
}

async function zyx_parsePpt(zyx_buffer) {
  if (zyx_buffer.slice(0, 2).toString() === 'PK') {
    return zyx_parsePptx(zyx_buffer);
  }
  const zyx_text = zyx_buffer.toString('utf16le');
  const zyx_matches = zyx_text.match(/[\u4e00-\u9fa5A-Za-z0-9，。：、；！？（）()\-\s]{4,}/g) || [];
  return zyx_matches
    .map(function zyx_trim(zyx_item) { return zyx_item.trim(); })
    .filter(function zyx_valid(zyx_item) { return zyx_item.replace(/\s/g, '').length >= 4; })
    .slice(0, 200)
    .join('\n');
}

async function zyx_parsePdf(zyx_buffer) {
  const zyx_pdf = await zyx_pdfParse(zyx_buffer);
  return zyx_pdf.text || '';
}

async function zyx_extractText(zyx_buffer, zyx_fileName) {
  const zyx_ext = zyx_path.extname(zyx_fileName).toLowerCase();
  console.log(`[zyx][RAG] 开始解析文档：${zyx_fileName}（类型 ${zyx_ext}，${zyx_buffer.length} 字节）`);

  if (zyx_ext === '.docx') {
    return zyx_parseDocx(zyx_buffer);
  }
  if (zyx_ext === '.doc') {
    return zyx_parseDoc(zyx_buffer);
  }
  if (zyx_ext === '.pptx') {
    return zyx_parsePptx(zyx_buffer);
  }
  if (zyx_ext === '.ppt') {
    return zyx_parsePpt(zyx_buffer);
  }
  if (zyx_ext === '.pdf') {
    return zyx_parsePdf(zyx_buffer);
  }
  return zyx_buffer.toString('utf8');
}

function zyx_splitChunks(zyx_text, zyx_size = 300) {
  const zyx_paragraphs = zyx_text.split(/\n\s*\n/).map(function zyx_trim(zyx_part) { return zyx_part.trim(); }).filter(Boolean);
  const zyx_lines = zyx_paragraphs.length > 1 ? zyx_paragraphs : zyx_text.split('\n').map(function zyx_trim(zyx_part) { return zyx_part.trim(); }).filter(Boolean);
  const zyx_chunks = [];
  let zyx_buffer = '';

  zyx_lines.forEach(function zyx_collect(zyx_paragraph) {
    if (zyx_paragraph.length > zyx_size) {
      if (zyx_buffer) {
        zyx_chunks.push(zyx_buffer);
        zyx_buffer = '';
      }
      for (let zyx_index = 0; zyx_index < zyx_paragraph.length; zyx_index += zyx_size) {
        zyx_chunks.push(zyx_paragraph.slice(zyx_index, zyx_index + zyx_size));
      }
      return;
    }
    if (zyx_buffer.length + zyx_paragraph.length + 1 > zyx_size) {
      zyx_chunks.push(zyx_buffer);
      zyx_buffer = zyx_paragraph;
    } else {
      zyx_buffer += (zyx_buffer ? '\n' : '') + zyx_paragraph;
    }
  });

  if (zyx_buffer) {
    zyx_chunks.push(zyx_buffer);
  }
  return zyx_chunks.slice(0, 50);
}

async function zyx_uploadDoc(zyx_req, zyx_res) {
  if (!zyx_req.file) {
    zyx_response.zyx_fail(zyx_res, '请选择文件上传', 400);
    return;
  }

  const zyx_docName = zyx_fixFileName(zyx_req.file.originalname);
  if (!zyx_supportedExt.test(zyx_docName)) {
    zyx_response.zyx_fail(zyx_res, '仅支持 txt / md / csv / doc / docx / ppt / pptx / pdf 文件', 400);
    return;
  }

  try {
    const zyx_rawText = await zyx_extractText(zyx_req.file.buffer, zyx_docName);
    const zyx_text = zyx_cleanText(zyx_rawText);
    const zyx_chunks = zyx_splitChunks(zyx_text);
    if (zyx_chunks.length === 0) {
      zyx_response.zyx_fail(zyx_res, '文件内容为空或无法解析出文字', 400);
      return;
    }

    // Supabase：先删旧片段，再批量插入新片段
    const zyx_del = await zyx_pool.from('zyx_knowledge_chunk').delete().eq('zyx_doc_name', zyx_docName);
    if (zyx_del.error) {
      throw new Error(zyx_del.error.message);
    }
    const zyx_rowsToInsert = zyx_chunks.map(function zyx_mapOne(zyx_text, zyx_index) {
      return { zyx_doc_name: zyx_docName, zyx_chunk_index: zyx_index + 1, zyx_content: zyx_text };
    });
    const zyx_ins = await zyx_pool.from('zyx_knowledge_chunk').insert(zyx_rowsToInsert);
    if (zyx_ins.error) {
      throw new Error(zyx_ins.error.message);
    }

    console.log(`[zyx][RAG] 文档入库完成：${zyx_docName}，共 ${zyx_chunks.length} 个片段，${zyx_text.length} 个字符`);
    zyx_response.zyx_success(zyx_res, {
      zyx_doc_name: zyx_docName,
      zyx_chunk_count: zyx_chunks.length,
      zyx_char_count: zyx_text.length
    }, '知识库文件上传并解析成功');
  } catch (zyx_error) {
    console.error('[zyx] 知识库上传失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `知识库上传失败：${zyx_error.message}`, 1);
  }
}

async function zyx_listDocs(zyx_req, zyx_res) {
  try {
    const { data: zyx_rows, error: zyx_error } = await zyx_pool
      .from('zyx_knowledge_chunk')
      .select('zyx_doc_name, zyx_chunk_index, zyx_created_at');
    if (zyx_error) {
      throw new Error(zyx_error.message);
    }
    // JS 端聚合：按文档名统计片段数与最近更新时间
    const zyx_groupMap = new Map();
    (zyx_rows || []).forEach(function zyx_groupOne(zyx_row) {
      const zyx_name = zyx_row.zyx_doc_name;
      const zyx_current = zyx_groupMap.get(zyx_name) || { zyx_doc_name: zyx_name, zyx_chunk_count: 0, zyx_updated_at: '' };
      zyx_current.zyx_chunk_count += 1;
      if (String(zyx_row.zyx_created_at || '') > zyx_current.zyx_updated_at) {
        zyx_current.zyx_updated_at = String(zyx_row.zyx_created_at || '');
      }
      zyx_groupMap.set(zyx_name, zyx_current);
    });
    const zyx_list = Array.from(zyx_groupMap.values()).sort(function zyx_compare(a, b) {
      return String(b.zyx_updated_at).localeCompare(String(a.zyx_updated_at));
    });
    zyx_response.zyx_success(zyx_res, {
      zyx_list: zyx_list,
      zyx_total_docs: zyx_list.length,
      zyx_total_chunks: (zyx_rows || []).length
    }, '知识库文档加载成功');
  } catch (zyx_error) {
    console.error('[zyx] 知识库列表查询失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `知识库列表查询失败：${zyx_error.message}`, 1);
  }
}

async function zyx_deleteDoc(zyx_req, zyx_res) {
  const zyx_docName = zyx_req.body && (zyx_req.body.zyx_doc_name || zyx_req.body.doc_name);
  if (!zyx_docName || typeof zyx_docName !== 'string') {
    zyx_response.zyx_fail(zyx_res, '请指定要删除的文档名', 400);
    return;
  }
  try {
    // Supabase：先统计将删除的片段数，再删除
    const zyx_check = await zyx_pool
      .from('zyx_knowledge_chunk')
      .select('zyx_id', { count: 'exact' })
      .eq('zyx_doc_name', zyx_docName);
    if (zyx_check.error) {
      throw new Error(zyx_check.error.message);
    }
    const zyx_deleted = zyx_check.count || 0;
    const zyx_del = await zyx_pool.from('zyx_knowledge_chunk').delete().eq('zyx_doc_name', zyx_docName);
    if (zyx_del.error) {
      throw new Error(zyx_del.error.message);
    }
    console.log(`[zyx][RAG] 删除文档：${zyx_docName}，影响片段 ${zyx_deleted} 条`);
    zyx_response.zyx_success(zyx_res, { zyx_doc_name: zyx_docName, zyx_deleted: zyx_deleted }, '文档已从知识库删除');
  } catch (zyx_error) {
    console.error('[zyx] 知识库删除失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `知识库删除失败：${zyx_error.message}`, 1);
  }
}

function zyx_extractKeywords(zyx_question) {
  const zyx_matches = zyx_question.match(/[\u4e00-\u9fa5]{2,}|[A-Za-z0-9]{2,}/g) || [];
  const zyx_keywords = [];
  zyx_matches.forEach(function zyx_collect(zyx_word) {
    if (zyx_word.length <= 4) {
      zyx_keywords.push(zyx_word);
      return;
    }
    for (let zyx_index = 0; zyx_index < zyx_word.length - 1; zyx_index += 1) {
      zyx_keywords.push(zyx_word.slice(zyx_index, zyx_index + 2));
    }
  });
  return Array.from(new Set(zyx_keywords)).slice(0, 12);
}

async function zyx_searchChunks(zyx_question) {
  const zyx_keywords = zyx_extractKeywords(zyx_question);
  // Supabase 不支持 MySQL 的 LIKE OR 拼接；课程作业数据量小，拉全量后 JS 关键词打分
  const zyx_result = await zyx_pool
    .from('zyx_knowledge_chunk')
    .select('zyx_doc_name, zyx_chunk_index, zyx_content')
    .order('zyx_id', { ascending: true });
  if (zyx_result.error) {
    throw new Error(zyx_result.error.message);
  }
  const zyx_all = zyx_result.data || [];
  if (zyx_keywords.length > 0) {
    const zyx_scored = zyx_all
      .map(function zyx_score(zyx_chunk) {
        return {
          zyx_doc_name: zyx_chunk.zyx_doc_name,
          zyx_chunk_index: zyx_chunk.zyx_chunk_index,
          zyx_content: zyx_chunk.zyx_content,
          zyx_score: zyx_keywords.filter(function zyx_hit(zyx_word) {
            return zyx_chunk.zyx_content.includes(zyx_word);
          }).length
        };
      })
      .filter(function zyx_hasHit(zyx_chunk) { return zyx_chunk.zyx_score > 0; })
      .sort(function zyx_compare(zyx_left, zyx_right) { return zyx_right.zyx_score - zyx_left.zyx_score; })
      .slice(0, 5);
    if (zyx_scored.length > 0) {
      return zyx_scored;
    }
  }
  return zyx_all.slice(0, 3);
}

async function zyx_askKnowledge(zyx_req, zyx_res) {
  const zyx_question = zyx_req.body && zyx_req.body.question;
  const zyx_provider = (zyx_req.body && zyx_req.body.provider) || 'siliconflow';
  if (!zyx_question || typeof zyx_question !== 'string') {
    zyx_response.zyx_fail(zyx_res, '请输入问题', 400);
    return;
  }

  try {
    const zyx_sources = await zyx_searchChunks(zyx_question);
    const zyx_context = zyx_sources.map(function zyx_format(zyx_source, zyx_index) {
      return `[${zyx_index + 1}] ${zyx_source.zyx_doc_name}：${zyx_source.zyx_content}`;
    }).join('\n').slice(0, 4000);

    const zyx_messages = [
      {
        role: 'system',
        content: '你是「智享校园生活助手」项目的专属知识库客服。只能依据下面的参考资料回答问题；资料未说明的内容，请明确回答“知识库中未找到相关说明”，不要编造。回答使用简洁清晰的中文。'
      },
      { role: 'user', content: `参考资料：\n${zyx_context}\n\n问题：${zyx_question}` }
    ];

    console.log('[zyx][RAG] ===== 发送给大模型的数据 START =====');
    console.log(JSON.stringify({ zyx_provider: zyx_provider, zyx_question: zyx_question, zyx_messages: zyx_messages }, null, 2));
    console.log('[zyx][RAG] ===== 发送给大模型的数据 END =====');

    const zyx_result = await zyx_llm.zyx_callLlm(zyx_provider, zyx_messages, { temperature: 0.2, max_tokens: 1024 });

    console.log('[zyx][RAG] ===== 接收自大模型的数据 START =====');
    console.log(JSON.stringify({
      zyx_provider: zyx_result.zyx_provider,
      zyx_model: zyx_result.zyx_model,
      zyx_reply: zyx_result.zyx_reply,
      zyx_raw: zyx_result.zyx_raw
    }, null, 2));
    console.log('[zyx][RAG] ===== 接收自大模型的数据 END =====');

    zyx_response.zyx_success(zyx_res, {
      zyx_reply: zyx_result.zyx_reply,
      zyx_provider: zyx_result.zyx_provider,
      zyx_model: zyx_result.zyx_model,
      zyx_sources: zyx_sources.map(function zyx_pick(zyx_source) {
        return {
          zyx_doc_name: zyx_source.zyx_doc_name,
          zyx_chunk_index: zyx_source.zyx_chunk_index,
          zyx_content: zyx_source.zyx_content.slice(0, 120)
        };
      })
    }, '知识库问答成功');
  } catch (zyx_error) {
    console.error('[zyx] 知识库问答失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `知识库问答失败：${zyx_error.message}`, 1);
  }
}

module.exports = {
  zyx_uploadMiddleware,
  zyx_uploadDoc,
  zyx_listDocs,
  zyx_deleteDoc,
  zyx_askKnowledge
};
