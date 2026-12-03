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

## 2026-11-23 14:43:02 建立知识库表并插入测试数据

```sql
USE zyx_campus_db;

CREATE TABLE IF NOT EXISTS zyx_knowledge_chunk (
  zyx_id INT AUTO_INCREMENT PRIMARY KEY,
  zyx_doc_name VARCHAR(120) NOT NULL,
  zyx_chunk_index INT NOT NULL,
  zyx_content TEXT NOT NULL,
  zyx_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO zyx_knowledge_chunk (zyx_id, zyx_doc_name, zyx_chunk_index, zyx_content) VALUES
  (1, '课程项目说明.md', 1, '项目名称：智享校园生活助手。这是一个全栈 Web 课程设计作品，前端使用原生 HTML、CSS、JavaScript，后端使用 Node.js 与 Express，数据库使用 MySQL。'),
  (2, '课程项目说明.md', 2, '技术栈说明：前端禁止使用第三方框架和 CDN，所有样式与脚本均放在 frontend 目录；后端采用 RESTful 与 MVC 风格，所有接口以 /api/ 为前缀，端口固定为 8029。'),
  (3, '课程项目说明.md', 3, '数据库配置：数据库名为 zyx_campus_db，凭据保存在 backend/.env。已有科技新闻表 zyx_tech_news、图文表 zyx_image_article 和知识库表 zyx_knowledge_chunk。'),
  (4, '课程项目说明.md', 4, 'AI 客服功能：页面可以在硅基流动与七牛之间切换。后端根据 provider 读取对应 Key、BaseURL 和模型配置，再把用户消息转发给大模型。'),
  (5, '课程项目说明.md', 5, '知识库功能：用户可以上传 txt、md、csv 文件，后端将文本切分为片段存入 zyx_knowledge_chunk。提问时检索相关片段作为参考资料，交给大模型生成回答。'),
  (6, '课程项目说明.md', 6, '图像识别功能：前端把图片读取为 Base64 Data URL 发给后端，后端调用硅基流动视觉模型 Qwen/Qwen3-VL-32B-Instruct 进行图片描述与文字识别。'),
  (7, '课程项目说明.md', 7, '语音识别功能：使用浏览器内置的 Web Speech API，识别结果自动填入提问框，不需要额外安装第三方库。'),
  (8, '课程项目说明.md', 8, '统一响应格式：所有接口返回 code、msg、data 三个字段。code 为 0 表示成功，非 0 表示失败；data 中存放业务数据。')
ON DUPLICATE KEY UPDATE zyx_id = zyx_id;
```

## 2026-11-23 15:31:00 上传两个示例知识库文档并解析入库

说明：上传时按文档名先删除旧片段再插入新片段，因此同一文档重新上传不会产生重复数据。

```sql
USE zyx_campus_db;
DELETE FROM zyx_knowledge_chunk WHERE zyx_doc_name = '中华美食街服务手册.docx';
DELETE FROM zyx_knowledge_chunk WHERE zyx_doc_name = 'LLM实践FAQ.pptx';
INSERT INTO zyx_knowledge_chunk (zyx_doc_name, zyx_chunk_index, zyx_content) VALUES
  ('LLM实践FAQ.pptx', 1, 'LLM 实践常见问题（示例文件二）\n项目名称：智享校园生活助手\n学号：24001011029\n问题一：如何切换大模型平台？\n在页面下拉框选择硅基流动或七牛即可。\n后端根据 provider 读取 .env 中对应的 Key、BaseURL 和模型，前端代码不需要修改。\n问题二：知识库是如何实现的？\n上传 TXT、DOC、DOCX、PPT、PDF 文件后，后端解析文本并切块存入 MySQL 的 zyx_knowledge_chunk 表。\n提问时检索相关片段作为参考资料交给大模型回答，这就是 RAG 检索增强生成。\n问题三：图像识别用的是什么模型？'),
  ('LLM实践FAQ.pptx', 2, '使用硅基流动的 Qwen/Qwen3-VL-32B-Instruct 视觉模型。\n前端把图片转成 Base64 Data URL 传给后端，后端调用视觉模型返回图片描述。\n问题四：语音识别如何实现？\n使用浏览器内置的 Web Speech API，识别结果自动填入提问框。\n该方案不需要后端接口，也没有引入第三方库。\n问题五：如何保证 API Key 安全？\nKey 只写在 backend/.env 中并加入 .gitignore。\n前端只调用 /api 代理接口，源码、AGENTS.md 与 Git 历史中都不保存密钥。'),
  ('中华美食街服务手册.docx', 1, '中华美食街在线客服知识库（示例文件一）\n营业时间：每天 10:00 至 22:00，节假日照常营业，春节期间营业时间会提前一周在店门口公告。\n招牌菜：糖醋里脊、麻辣香锅、扬州炒饭、宫保鸡丁。所有招牌菜都可以提供少油少盐版本，点餐时备注即可。\n配送范围：学校周边 3 公里内免费配送，超过 3 公里按距离加收配送费，最远配送至 8 公里。\n配送时效：下单后 30 分钟内送达，高峰期可能延迟 10 分钟左右。\n留言方式：如果遇到营业时间、招牌菜、配送范围之外的问题，请留下联系方式，客服会在 24 小时内回复。\n客服电话：400-029-1029（仅用于课程演示，非真实号码）。');
DELETE FROM zyx_knowledge_chunk WHERE zyx_doc_name = 'zyx_test_kb.txt';
DELETE FROM zyx_knowledge_chunk WHERE zyx_doc_name = 'zyx_delete_check.txt';
```

## 2026-12-03 迁移到 Supabase(PostgreSQL)

说明：项目已从本地 MySQL 迁移到 Supabase 云端 PostgreSQL。
完整可重建脚本见 `backend/scripts/zyx_supabase_init.sql`，在 Supabase 控制台 SQL Editor 粘贴执行即可。
三张表结构与 MySQL 版一一对应，主键改为 `BIGINT GENERATED BY DEFAULT AS IDENTITY`。

```sql
-- 1. 科技新闻表（PostgreSQL）
CREATE TABLE IF NOT EXISTS public.zyx_tech_news (
  zyx_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  zyx_title VARCHAR(120) NOT NULL,
  zyx_summary VARCHAR(300) NOT NULL,
  zyx_source VARCHAR(60) NOT NULL,
  zyx_category VARCHAR(40) NOT NULL,
  zyx_published_at DATE NOT NULL,
  zyx_url VARCHAR(255) NOT NULL,
  zyx_created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 图文列表表（PostgreSQL）
CREATE TABLE IF NOT EXISTS public.zyx_image_article (
  zyx_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  zyx_title VARCHAR(120) NOT NULL,
  zyx_summary VARCHAR(300) NOT NULL,
  zyx_category VARCHAR(40) NOT NULL,
  zyx_image_url VARCHAR(255) NOT NULL,
  zyx_published_at DATE NOT NULL,
  zyx_created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. 知识库片段表（PostgreSQL）
CREATE TABLE IF NOT EXISTS public.zyx_knowledge_chunk (
  zyx_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  zyx_doc_name VARCHAR(120) NOT NULL,
  zyx_chunk_index INT NOT NULL,
  zyx_content TEXT NOT NULL,
  zyx_created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. 测试数据 8+8+10 条、RLS 读写策略均见 zyx_supabase_init.sql。

-- 关键坑：显式插入 zyx_id 后 IDENTITY 序列不会推进，必须手动同步，
-- 否则后续上传文档不带 id 的 INSERT 会撞主键冲突。
SELECT setval(pg_get_serial_sequence('public.zyx_tech_news','zyx_id'),(SELECT MAX(zyx_id) FROM public.zyx_tech_news));
SELECT setval(pg_get_serial_sequence('public.zyx_image_article','zyx_id'),(SELECT MAX(zyx_id) FROM public.zyx_image_article));
SELECT setval(pg_get_serial_sequence('public.zyx_knowledge_chunk','zyx_id'),(SELECT MAX(zyx_id) FROM public.zyx_knowledge_chunk));

-- 表结构变更后刷新 Supabase API 缓存
NOTIFY pgrst, 'reload schema';
```

迁移后实测：新闻 8 条 / 图文 8 条 / 知识库 10 条；不带 id 插入得到 id=11，序列正常。
