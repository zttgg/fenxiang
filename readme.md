<!--
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
-->

# 智享校园生活助手

全栈 Web 课程设计项目。

- 姓名：赵雨欣
- 学号：24001011029
- 项目类别：自选
- 技术栈：原生 HTML / CSS / JavaScript + Node.js / Express + Supabase (PostgreSQL)

## 目录结构

```
quanzhan1029/
├── frontend/                 前端静态资源
│   ├── index.html            项目首页（页面链接导航）
│   ├── css/zyx_style.css     页面样式
│   ├── js/zyx_main.js        canvas 背景动画脚本
│   ├── fonts/                本地字体图标
│   └── images/               本地图片
├── backend/                  Express 后端
│   ├── app.js                服务入口（端口 8029，托管 frontend/）
│   ├── routes/               路由
│   ├── controllers/          控制器
│   ├── models/               数据模型与 Supabase 连接
│   ├── config/               配置
│   ├── middleware/           中间件
│   ├── utils/                统一响应工具
│   ├── .env.example          环境变量示例
│   ├── zyx_interface.md      接口记录
│   └── zyx_database.md       数据库变更记录
├── zhaoyuxin_prompt.md       AI 提示词记录
├── AGENTS.md                 项目开发规范
└── readme.md                 项目说明
```

## 本地运行

1. 进入后端目录并安装依赖（已切换国内镜像）：

   ```
   cd backend
   npm i
   ```

2. 将 `.env.example` 复制为 `.env`，填写 `SUPABASE_URL`、`SUPABASE_ANON_KEY` 以及所用大模型的 API Key。凭据只写入 `.env`，该文件已加入 `.gitignore`。

3. 启动服务：

   ```
   npm start
   ```

4. 浏览器访问 `http://localhost:8029`。

## 线上部署

GitHub Pages 只托管静态页面：AI 对话与图像识别通过 Supabase Edge Function `zyx-ai-proxy` 在云端调用大模型；
视频分析、错题复盘、生成式界面、语音识别、知识库管理、侦探社等工具类在线上使用内置演示数据。
部署步骤、Secrets 配置与排错见 `backend/zyx_supabase_functions.md`。

## 约定说明

- 所有接口以 `/api/` 为前缀，端口固定为 `8029`。
- 统一响应格式为 `{ "code": 0, "msg": "提示信息", "data": {} }`。
- 命名统一使用 `zyx_` 前缀；新增 HTML 页面需在 `frontend/index.html` 中追加导航入口（`detail` 页面除外）。
