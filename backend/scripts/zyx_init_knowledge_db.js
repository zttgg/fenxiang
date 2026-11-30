/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_path = require('path');
require('dotenv').config({ path: zyx_path.join(__dirname, '..', '.env') });
const zyx_mysql = require('mysql2/promise');

const zyx_dbName = process.env.DB_NAME || 'zyx_campus_db';

const zyx_statements = [
  `USE ${zyx_dbName}`,
  `CREATE TABLE IF NOT EXISTS zyx_knowledge_chunk (
    zyx_id INT AUTO_INCREMENT PRIMARY KEY,
    zyx_doc_name VARCHAR(120) NOT NULL,
    zyx_chunk_index INT NOT NULL,
    zyx_content TEXT NOT NULL,
    zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `INSERT INTO zyx_knowledge_chunk (zyx_id, zyx_doc_name, zyx_chunk_index, zyx_content) VALUES
    (1, '课程项目说明.md', 1, '项目名称：智享校园生活助手。这是一个全栈 Web 课程设计作品，前端使用原生 HTML、CSS、JavaScript，后端使用 Node.js 与 Express，数据库使用 MySQL。'),
    (2, '课程项目说明.md', 2, '技术栈说明：前端禁止使用第三方框架和 CDN，所有样式与脚本均放在 frontend 目录；后端采用 RESTful 与 MVC 风格，所有接口以 /api/ 为前缀，端口固定为 8029。'),
    (3, '课程项目说明.md', 3, '数据库配置：数据库名为 zyx_campus_db，凭据保存在 backend/.env。已有科技新闻表 zyx_tech_news、图文表 zyx_image_article 和知识库表 zyx_knowledge_chunk。'),
    (4, '课程项目说明.md', 4, 'AI 客服功能：页面可以在硅基流动与七牛之间切换。后端根据 provider 读取对应 Key、BaseURL 和模型配置，再把用户消息转发给大模型。'),
    (5, '课程项目说明.md', 5, '知识库功能：用户可以上传 txt、md、csv 文件，后端将文本切分为片段存入 zyx_knowledge_chunk。提问时检索相关片段作为参考资料，交给大模型生成回答。'),
    (6, '课程项目说明.md', 6, '图像识别功能：前端把图片读取为 Base64 Data URL 发给后端，后端调用硅基流动视觉模型 Qwen/Qwen3-VL-32B-Instruct 进行图片描述与文字识别。'),
    (7, '课程项目说明.md', 7, '语音识别功能：使用浏览器内置的 Web Speech API，识别结果自动填入提问框，不需要额外安装第三方库。'),
    (8, '课程项目说明.md', 8, '统一响应格式：所有接口返回 code、msg、data 三个字段。code 为 0 表示成功，非 0 表示失败；data 中存放业务数据。')
  ON DUPLICATE KEY UPDATE zyx_id = zyx_id`
];

async function zyx_initKnowledgeDatabase() {
  let zyx_connection = null;
  try {
    zyx_connection = await zyx_mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD
    });
    for (const zyx_statement of zyx_statements) {
      await zyx_connection.query(zyx_statement);
    }
    const zyx_rows = await zyx_connection.query(`SELECT COUNT(*) AS zyx_total FROM ${zyx_dbName}.zyx_knowledge_chunk`);
    console.log('[zyx] 知识库初始化完成，片段条数：', zyx_rows[0][0].zyx_total);
  } catch (zyx_error) {
    console.error('[zyx] 知识库初始化失败：', zyx_error.message);
    process.exitCode = 1;
  } finally {
    if (zyx_connection) {
      await zyx_connection.end();
    }
  }
}

zyx_initKnowledgeDatabase();
