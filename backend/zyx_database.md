<!--
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
-->

# 数据库变更记录

> 当前暂无建表或数据变更记录。后续每次建表、改表或插入测试数据，按执行顺序追加对应 SQL（含测试数据 INSERT），确保仅凭本文件可重建数据库。

## 2026-11-19 14:00:06 建立科技新闻数据表并插入测试数据

```sql
CREATE DATABASE IF NOT EXISTS zyx_campus_db DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE zyx_campus_db;

CREATE TABLE IF NOT EXISTS zyx_tech_news (
  zyx_id INT AUTO_INCREMENT PRIMARY KEY,
  zyx_title VARCHAR(120) NOT NULL,
  zyx_summary VARCHAR(300) NOT NULL,
  zyx_source VARCHAR(60) NOT NULL,
  zyx_category VARCHAR(40) NOT NULL,
  zyx_published_at DATE NOT NULL,
  zyx_url VARCHAR(255) NOT NULL,
  zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO zyx_tech_news (zyx_id, zyx_title, zyx_summary, zyx_source, zyx_category, zyx_published_at, zyx_url) VALUES
  (1, 'MySQL 8.0 索引优化实践', '介绍 B+ 树索引、覆盖索引与执行计划分析在日常查询优化中的具体用法。', '数据库技术周刊', '数据库', '2026-11-18', 'https://www.mysql.com/'),
  (2, 'Node.js 服务端性能调优入门', '从事件循环、连接池与日志采样三个角度总结 Node.js 服务的常见优化思路。', '前端开发者日报', '后端开发', '2026-11-17', 'https://nodejs.org/'),
  (3, 'HarmonyOS 应用开发入门指南', '梳理 ArkTS 基础语法、Ability 生命周期与 declarative UI 的学习路线。', '鸿蒙开发者社区', '移动开发', '2026-11-16', 'https://developer.huawei.com/'),
  (4, 'Web Components 原生组件化方案', '讲解 Custom Elements 与 Shadow DOM 如何不依赖框架实现组件复用。', 'Web 标准观察', '前端开发', '2026-11-15', 'https://www.w3.org/'),
  (5, '人工智能辅助编程工具实践', '结合代码补全、单元测试生成与文档编写场景，讨论 AI 辅助开发的实践方法。', '开发者技术前线', '人工智能', '2026-11-14', 'https://github.com/'),
  (6, '开源社区代码协作流程解析', '从 Fork、分支管理到 Pull Request 评审，介绍开源项目的标准协作流程。', '开源中国', '开源生态', '2026-11-13', 'https://opensource.org/'),
  (7, 'Web 性能优化常见手段总结', '汇总资源压缩、图片懒加载、缓存策略与首屏渲染优化等常用技术手段。', '前端性能实验室', '性能优化', '2026-11-12', 'https://web.dev/'),
  (8, '数据隐私保护与信息安全基础', '介绍最小权限原则、数据脱敏与传输加密在应用开发中的落地方式。', '信息安全简报', '信息安全', '2026-11-11', 'https://www.owasp.org/')
ON DUPLICATE KEY UPDATE zyx_id = zyx_id;
```

## 2026-11-19 14:03:37 建立图文列表数据表并插入测试数据

```sql
USE zyx_campus_db;

CREATE TABLE IF NOT EXISTS zyx_image_article (
  zyx_id INT AUTO_INCREMENT PRIMARY KEY,
  zyx_title VARCHAR(120) NOT NULL,
  zyx_summary VARCHAR(300) NOT NULL,
  zyx_category VARCHAR(40) NOT NULL,
  zyx_image_url VARCHAR(255) NOT NULL,
  zyx_published_at DATE NOT NULL,
  zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO zyx_image_article (zyx_id, zyx_title, zyx_summary, zyx_category, zyx_image_url, zyx_published_at) VALUES
  (1, '人工智能辅助学习场景', '整理智能问答、作业反馈与个性化推荐在校园学习中的典型应用。', '人工智能', '/images/zyx_image_01.svg', '2026-11-18'),
  (2, '原生前端组件化实践', '使用 HTML、CSS 与 JavaScript 构建可复用页面模块，减少重复代码。', '前端开发', '/images/zyx_image_02.svg', '2026-11-17'),
  (3, '数据库索引与查询优化', '结合执行计划讲解索引设计原则，帮助提升列表页的查询效率。', '数据库', '/images/zyx_image_03.svg', '2026-11-16'),
  (4, '移动端适配布局方案', '通过弹性网格与媒体查询，让页面在手机和平板上都有良好展示效果。', '移动开发', '/images/zyx_image_04.svg', '2026-11-15'),
  (5, '云端部署与持续集成', '介绍从代码提交到自动构建、部署测试环境的基本流程。', '云计算', '/images/zyx_image_05.svg', '2026-11-14'),
  (6, 'Web 应用安全基础', '总结常见安全风险的成因，以及输入校验与权限控制的防护思路。', '信息安全', '/images/zyx_image_06.svg', '2026-11-13'),
  (7, '开发工具链效率提升', '通过脚本与自动化命令减少重复操作，提升日常开发效率。', '开发工具', '/images/zyx_image_07.svg', '2026-11-12'),
  (8, '界面设计与交互体验', '从配色、留白和反馈三个角度说明如何改善页面的使用体验。', '设计体验', '/images/zyx_image_08.svg', '2026-11-11')
ON DUPLICATE KEY UPDATE zyx_id = zyx_id;
```

## 2026-11-19 14:10:18 替换图文列表图片为本地真实照片

```sql
USE zyx_campus_db;

UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_01.jpg' WHERE zyx_id = 1;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_02.jpg' WHERE zyx_id = 2;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_03.jpg' WHERE zyx_id = 3;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_04.jpg' WHERE zyx_id = 4;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_05.jpg' WHERE zyx_id = 5;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_06.jpg' WHERE zyx_id = 6;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_07.jpg' WHERE zyx_id = 7;
UPDATE zyx_image_article SET zyx_image_url = '/images/zyx_photo_08.jpg' WHERE zyx_id = 8;
```
