/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_fs = require('fs');
const zyx_path = require('path');
const JSZip = require('jszip');

const zyx_outputDir = zyx_path.join(__dirname, '..', 'knowledge_files');

function zyx_escapeXml(zyx_text) {
  return String(zyx_text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function zyx_buildDocx(zyx_paragraphs) {
  const zyx_zip = new JSZip();
  const zyx_body = zyx_paragraphs.map(function zyx_wrap(zyx_line) {
    return `<w:p><w:r><w:t xml:space="preserve">${zyx_escapeXml(zyx_line)}</w:t></w:r></w:p>`;
  }).join('');

  zyx_zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '</Types>');

  zyx_zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '</Relationships>');

  zyx_zip.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:body>${zyx_body}</w:body></w:document>`);

  return zyx_zip.generateAsync({ type: 'nodebuffer' });
}

function zyx_buildPptx(zyx_slides) {
  const zyx_zip = new JSZip();
  const zyx_slideOverrides = zyx_slides.map(function zyx_wrap(zyx_item, zyx_index) {
    return `<Override PartName="/ppt/slides/slide${zyx_index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
  }).join('');
  const zyx_slideRels = zyx_slides.map(function zyx_wrap(zyx_item, zyx_index) {
    return `<Relationship Id="rId${zyx_index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${zyx_index + 1}.xml"/>`;
  }).join('');
  const zyx_slideIds = zyx_slides.map(function zyx_wrap(zyx_item, zyx_index) {
    return `<p:sldId id="${256 + zyx_index}" r:id="rId${zyx_index + 1}"/>`;
  }).join('');

  zyx_zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>' +
    zyx_slideOverrides +
    '</Types>');

  zyx_zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
    '</Relationships>');

  zyx_zip.file('ppt/presentation.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
    `<p:sldIdLst>${zyx_slideIds}</p:sldIdLst>` +
    '<p:sldSz cx="9144000" cy="6858000"/></p:presentation>');

  zyx_zip.file('ppt/_rels/presentation.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    zyx_slideRels +
    '</Relationships>');

  zyx_slides.forEach(function zyx_writeSlide(zyx_lines, zyx_index) {
    const zyx_paragraphs = zyx_lines.map(function zyx_wrap(zyx_line) {
      return `<a:p><a:r><a:t>${zyx_escapeXml(zyx_line)}</a:t></a:r></a:p>`;
    }).join('');
    zyx_zip.file(`ppt/slides/slide${zyx_index + 1}.xml`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
      'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">' +
      '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>' +
      '<p:sp><p:nvSpPr><p:cNvPr id="2" name="TextBox 1"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
      '<p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="7315200" cy="4572000"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>' +
      `<p:txBody><a:bodyPr/><a:lstStyle/>${zyx_paragraphs}</p:txBody></p:sp>` +
      '</p:spTree></p:cSld></p:sld>');
  });

  return zyx_zip.generateAsync({ type: 'nodebuffer' });
}

async function zyx_createSamples() {
  if (!zyx_fs.existsSync(zyx_outputDir)) {
    zyx_fs.mkdirSync(zyx_outputDir, { recursive: true });
  }

  const zyx_docxParagraphs = [
    '中华美食街在线客服知识库（示例文件一）',
    '营业时间：每天 10:00 至 22:00，节假日照常营业，春节期间营业时间会提前一周在店门口公告。',
    '招牌菜：糖醋里脊、麻辣香锅、扬州炒饭、宫保鸡丁。所有招牌菜都可以提供少油少盐版本，点餐时备注即可。',
    '配送范围：学校周边 3 公里内免费配送，超过 3 公里按距离加收配送费，最远配送至 8 公里。',
    '配送时效：下单后 30 分钟内送达，高峰期可能延迟 10 分钟左右。',
    '留言方式：如果遇到营业时间、招牌菜、配送范围之外的问题，请留下联系方式，客服会在 24 小时内回复。',
    '客服电话：400-029-1029（仅用于课程演示，非真实号码）。'
  ];

  const zyx_pptxSlides = [
    ['LLM 实践常见问题（示例文件二）', '项目名称：智享校园生活助手', '学号：24001011029'],
    ['问题一：如何切换大模型平台？', '在页面下拉框选择硅基流动或七牛即可。', '后端根据 provider 读取 .env 中对应的 Key、BaseURL 和模型，前端代码不需要修改。'],
    ['问题二：知识库是如何实现的？', '上传 TXT、DOC、DOCX、PPT、PDF 文件后，后端解析文本并切块存入 MySQL 的 zyx_knowledge_chunk 表。', '提问时检索相关片段作为参考资料交给大模型回答，这就是 RAG 检索增强生成。'],
    ['问题三：图像识别用的是什么模型？', '使用硅基流动的 Qwen/Qwen3-VL-32B-Instruct 视觉模型。', '前端把图片转成 Base64 Data URL 传给后端，后端调用视觉模型返回图片描述。'],
    ['问题四：语音识别如何实现？', '使用浏览器内置的 Web Speech API，识别结果自动填入提问框。', '该方案不需要后端接口，也没有引入第三方库。'],
    ['问题五：如何保证 API Key 安全？', 'Key 只写在 backend/.env 中并加入 .gitignore。', '前端只调用 /api 代理接口，源码、AGENTS.md 与 Git 历史中都不保存密钥。']
  ];

  const zyx_docxBuffer = await zyx_buildDocx(zyx_docxParagraphs);
  const zyx_pptxBuffer = await zyx_buildPptx(zyx_pptxSlides);

  zyx_fs.writeFileSync(zyx_path.join(zyx_outputDir, '中华美食街服务手册.docx'), zyx_docxBuffer);
  zyx_fs.writeFileSync(zyx_path.join(zyx_outputDir, 'LLM实践FAQ.pptx'), zyx_pptxBuffer);

  console.log('[zyx] 示例知识库文件已生成：中华美食街服务手册.docx、LLM实践FAQ.pptx');
}

zyx_createSamples().catch(function zyx_onError(zyx_error) {
  console.error('[zyx] 示例知识库文件生成失败：', zyx_error);
  process.exitCode = 1;
});
