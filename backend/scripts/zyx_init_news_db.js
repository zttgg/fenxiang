/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_path = require('path');
require('dotenv').config({ path: zyx_path.join(__dirname, '..', '.env') });
const zyx_mysql = require('mysql2/promise');

const zyx_dbName = process.env.DB_NAME || 'zyx_campus_db';

const zyx_statements = [
  `CREATE DATABASE IF NOT EXISTS ${zyx_dbName} DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  `USE ${zyx_dbName}`,
  `CREATE TABLE IF NOT EXISTS zyx_tech_news (
    zyx_id INT AUTO_INCREMENT PRIMARY KEY,
    zyx_title VARCHAR(120) NOT NULL,
    zyx_summary VARCHAR(300) NOT NULL,
    zyx_source VARCHAR(60) NOT NULL,
    zyx_category VARCHAR(40) NOT NULL,
    zyx_published_at DATE NOT NULL,
    zyx_url VARCHAR(255) NOT NULL,
    zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `INSERT INTO zyx_tech_news (zyx_id, zyx_title, zyx_summary, zyx_source, zyx_category, zyx_published_at, zyx_url) VALUES
    (1, 'MySQL 8.0 索引优化实践', '介绍 B+ 树索引、覆盖索引与执行计划分析在日常查询优化中的具体用法。', '数据库技术周刊', '数据库', '2026-11-18', 'https://www.mysql.com/'),
    (2, 'Node.js 服务端性能调优入门', '从事件循环、连接池与日志采样三个角度总结 Node.js 服务的常见优化思路。', '前端开发者日报', '后端开发', '2026-11-17', 'https://nodejs.org/'),
    (3, 'HarmonyOS 应用开发入门指南', '梳理 ArkTS 基础语法、Ability 生命周期与 declarative UI 的学习路线。', '鸿蒙开发者社区', '移动开发', '2026-11-16', 'https://developer.huawei.com/'),
    (4, 'Web Components 原生组件化方案', '讲解 Custom Elements 与 Shadow DOM 如何不依赖框架实现组件复用。', 'Web 标准观察', '前端开发', '2026-11-15', 'https://www.w3.org/'),
    (5, '人工智能辅助编程工具实践', '结合代码补全、单元测试生成与文档编写场景，讨论 AI 辅助开发的实践方法。', '开发者技术前线', '人工智能', '2026-11-14', 'https://github.com/'),
    (6, '开源社区代码协作流程解析', '从 Fork、分支管理到 Pull Request 评审，介绍开源项目的标准协作流程。', '开源中国', '开源生态', '2026-11-13', 'https://opensource.org/'),
    (7, 'Web 性能优化常见手段总结', '汇总资源压缩、图片懒加载、缓存策略与首屏渲染优化等常用技术手段。', '前端性能实验室', '性能优化', '2026-11-12', 'https://web.dev/'),
    (8, '数据隐私保护与信息安全基础', '介绍最小权限原则、数据脱敏与传输加密在应用开发中的落地方式。', '信息安全简报', '信息安全', '2026-11-11', 'https://www.owasp.org/')
    ON DUPLICATE KEY UPDATE zyx_id = zyx_id`
];

async function zyx_initNewsDatabase() {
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
    const zyx_rows = await zyx_connection.query(`SELECT COUNT(*) AS zyx_total FROM ${zyx_dbName}.zyx_tech_news`);
    console.log('[zyx] 数据库初始化完成，科技新闻条数：', zyx_rows[0][0].zyx_total);
  } catch (zyx_error) {
    console.error('[zyx] 数据库初始化失败：', zyx_error.message);
    process.exitCode = 1;
  } finally {
    if (zyx_connection) {
      await zyx_connection.end();
    }
  }
}

zyx_initNewsDatabase();
