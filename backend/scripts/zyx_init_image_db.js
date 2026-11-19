/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_path = require('path');
require('dotenv').config({ path: zyx_path.join(__dirname, '..', '.env') });
const zyx_mysql = require('mysql2/promise');

const zyx_dbName = process.env.DB_NAME || 'zyx_campus_db';

const zyx_statements = [
  `USE ${zyx_dbName}`,
  `CREATE TABLE IF NOT EXISTS zyx_image_article (
    zyx_id INT AUTO_INCREMENT PRIMARY KEY,
    zyx_title VARCHAR(120) NOT NULL,
    zyx_summary VARCHAR(300) NOT NULL,
    zyx_category VARCHAR(40) NOT NULL,
    zyx_image_url VARCHAR(255) NOT NULL,
    zyx_published_at DATE NOT NULL,
    zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `INSERT INTO zyx_image_article (zyx_id, zyx_title, zyx_summary, zyx_category, zyx_image_url, zyx_published_at) VALUES
    (1, '人工智能辅助学习场景', '整理智能问答、作业反馈与个性化推荐在校园学习中的典型应用。', '人工智能', '/images/zyx_photo_01.jpg', '2026-11-18'),
    (2, '原生前端组件化实践', '使用 HTML、CSS 与 JavaScript 构建可复用页面模块，减少重复代码。', '前端开发', '/images/zyx_photo_02.jpg', '2026-11-17'),
    (3, '数据库索引与查询优化', '结合执行计划讲解索引设计原则，帮助提升列表页的查询效率。', '数据库', '/images/zyx_photo_03.jpg', '2026-11-16'),
    (4, '移动端适配布局方案', '通过弹性网格与媒体查询，让页面在手机和平板上都有良好展示效果。', '移动开发', '/images/zyx_photo_04.jpg', '2026-11-15'),
    (5, '云端部署与持续集成', '介绍从代码提交到自动构建、部署测试环境的基本流程。', '云计算', '/images/zyx_photo_05.jpg', '2026-11-14'),
    (6, 'Web 应用安全基础', '总结常见安全风险的成因，以及输入校验与权限控制的防护思路。', '信息安全', '/images/zyx_photo_06.jpg', '2026-11-13'),
    (7, '开发工具链效率提升', '通过脚本与自动化命令减少重复操作，提升日常开发效率。', '开发工具', '/images/zyx_photo_07.jpg', '2026-11-12'),
    (8, '界面设计与交互体验', '从配色、留白和反馈三个角度说明如何改善页面的使用体验。', '设计体验', '/images/zyx_photo_08.jpg', '2026-11-11')
  ON DUPLICATE KEY UPDATE zyx_image_url = VALUES(zyx_image_url)`
];

async function zyx_initImageDatabase() {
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
    const zyx_rows = await zyx_connection.query(`SELECT COUNT(*) AS zyx_total FROM ${zyx_dbName}.zyx_image_article`);
    console.log('[zyx] 图文表初始化完成，数据条数：', zyx_rows[0][0].zyx_total);
  } catch (zyx_error) {
    console.error('[zyx] 图文表初始化失败：', zyx_error.message);
    process.exitCode = 1;
  } finally {
    if (zyx_connection) {
      await zyx_connection.end();
    }
  }
}

zyx_initImageDatabase();
