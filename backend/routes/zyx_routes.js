/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  全项目 API 路由表。所有接口都以 /api 为前缀（在 app.js 里挂载），本文件只定义 /api 之后的路径。

【答辩要点】
  - /029/xxx 是带学号后三位 029 的接口别名，测试页 test.html 里展示的就是这些；
  - 一个路径对应一个控制器方法，路由层只负责"指路"，业务逻辑都在 controllers 里（MVC 分层）；
  -  middleware（如知识库上传的 zyx_uploadMiddleware）会在控制器之前先执行。
*/
'use strict';

const zyx_express = require('express');
const zyx_router = zyx_express.Router();
const zyx_databaseController = require('../controllers/zyx_database_controller');
const zyx_newsController = require('../controllers/zyx_news_controller');
const zyx_imageController = require('../controllers/zyx_image_controller');
const zyx_aiController = require('../controllers/zyx_ai_controller');
const zyx_chatController = require('../controllers/zyx_chat_controller');
const zyx_serviceController = require('../controllers/zyx_service_controller');
const zyx_llmController = require('../controllers/zyx_llm_controller');
const zyx_knowledgeController = require('../controllers/zyx_knowledge_controller');
const zyx_visionController = require('../controllers/zyx_vision_controller');
const zyx_testController = require('../controllers/zyx_test_controller');
const zyx_asrController = require('../controllers/zyx_asr_controller');
const zyx_sentimentController = require('../controllers/zyx_sentiment_controller');
const zyx_arkChatController = require('../controllers/zyx_ark_chat_controller');
const zyx_travelController = require('../controllers/zyx_travel_controller');
const zyx_videoController = require('../controllers/zyx_video_controller');
const zyx_mistakeController = require('../controllers/zyx_mistake_controller');
const zyx_travelVideoController = require('../controllers/zyx_travel_video_controller');
const zyx_videoSubtitleController = require('../controllers/zyx_video_subtitle_controller');
const zyx_videoInnovationController = require('../controllers/zyx_video_innovation_controller');
const zyx_detectiveController = require('../controllers/zyx_detective_controller');
const zyx_genuiController = require('../controllers/zyx_genui_controller');

zyx_router.get('/029/info', zyx_testController.zyx_getApiInfo);
zyx_router.get('/029/llm_providers', zyx_llmController.zyx_getProviders);
zyx_router.post('/029/chat', zyx_chatController.zyx_chatProxy);
zyx_router.get('/029/news_list', zyx_newsController.zyx_getNewsList);
zyx_router.get('/029/gallery', zyx_imageController.zyx_getImageList);
zyx_router.get('/029/knowledge_list', zyx_knowledgeController.zyx_listDocs);
zyx_router.post('/029/knowledge_upload', zyx_knowledgeController.zyx_uploadMiddleware, zyx_knowledgeController.zyx_uploadDoc);
zyx_router.post('/029/knowledge_chat', zyx_knowledgeController.zyx_askKnowledge);
zyx_router.post('/029/knowledge_delete', zyx_knowledgeController.zyx_deleteDoc);
zyx_router.post('/029/speech_recognize', zyx_asrController.zyx_speechToText);

zyx_router.get('/zyx_db_defaults', zyx_databaseController.zyx_getDbDefaults);
zyx_router.post('/zyx_db_connect', zyx_databaseController.zyx_connectDatabase);
zyx_router.get('/zyx_news_list', zyx_newsController.zyx_getNewsList);
zyx_router.get('/zyx_image_list', zyx_imageController.zyx_getImageList);
zyx_router.get('/zyx_gallery', zyx_imageController.zyx_getImageList);
zyx_router.post('/zyx_ai_chat', zyx_aiController.zyx_chat);
// ===== 本组主讲接口：计算机课程答疑助教（火山方舟豆包）=====
// 前端 tutor.html 与分享页演示区都请求 /api/chat；
// 后端控制器从 .env 读 ARK_* 三个值，注入学习助教人设后转发方舟。
zyx_router.post('/chat', zyx_arkChatController.zyx_arkChat);
zyx_router.post('/ark_chat', zyx_arkChatController.zyx_arkChat);
zyx_router.post('/029/ark_chat', zyx_arkChatController.zyx_arkChat); // 带学号别名，测试页展示用

// ===== 新主题：AI 旅行规划师（与课程无关，非知识库/语音/图片）=====
zyx_router.post('/travel', zyx_travelController.zyx_plan);
zyx_router.post('/029/travel', zyx_travelController.zyx_plan);

// ===== 新项目：LLM 视频学习助教（时间轴绑定 AI 结果）=====
// 字幕来源：上传 SRT/VTT 解析，或加载内置示例字幕；视频本身不传给 LLM
zyx_router.post('/video/subtitle', zyx_videoController.zyx_uploadSubtitle);
zyx_router.get('/video/demo', zyx_videoController.zyx_demoSubtitles);
zyx_router.post('/video/extract', zyx_videoController.zyx_extract);
zyx_router.post('/video/ask-at-point', zyx_videoController.zyx_askAtPoint);
zyx_router.post('/video/search', zyx_videoController.zyx_searchSubtitle);
// 上传视频自动生成字幕：ffmpeg 抽音轨 → 分段 → ASR 转写
zyx_router.post('/video/auto-subtitle', zyx_videoSubtitleController.zyx_videoUpload, zyx_videoSubtitleController.zyx_autoSubtitle);
zyx_router.post('/029/video/auto-subtitle', zyx_videoSubtitleController.zyx_videoUpload, zyx_videoSubtitleController.zyx_autoSubtitle);

// ===== 视频助教三项创新：自动剪辑 / 定位画面 / 边看边考 =====
zyx_router.post('/video/highlights', zyx_videoInnovationController.zyx_highlights);
zyx_router.post('/video/locate', zyx_videoInnovationController.zyx_locate);
zyx_router.post('/video/quiz-at-point', zyx_videoInnovationController.zyx_quizAtPoint);
// 剪辑导出：上传原视频 + clips JSON，ffmpeg 真实裁剪拼接
zyx_router.post('/video/export-clips', zyx_videoInnovationController.zyx_videoUpload, zyx_videoInnovationController.zyx_exportClips);

// ===== 新项目：AI 错题整理复盘助手（结构化四块输出）=====
// 题干 + 错解 → 对应知识点 / 错因分析 / 正确解题思路 / 同类考点提醒
zyx_router.post('/mistake', zyx_mistakeController.zyx_review);
zyx_router.post('/029/mistake', zyx_mistakeController.zyx_review);
// 视频错题分析：上传字幕 → AI 还原错题并四块复盘，结果带视频时间点
zyx_router.post('/mistake/video', zyx_mistakeController.zyx_reviewVideo);
zyx_router.post('/029/mistake/video', zyx_mistakeController.zyx_reviewVideo);

// ===== 新项目：AI 旅行视频分析师（字幕 + 画面景象 → 带时间点的旅行笔记）=====
zyx_router.get('/travel-video/demo', zyx_travelVideoController.zyx_demoSubtitles);
zyx_router.post('/travel-video/analyze', zyx_travelVideoController.zyx_analyze);
zyx_router.post('/029/travel-video/analyze', zyx_travelVideoController.zyx_analyze);

// ===== 原 /api/chat（中华美食街客服）迁移至此 =====
// 因为 /api/chat 被助教占用，旧客服页面 ai.html 改调 /api/catering_chat 以免失效。
zyx_router.post('/catering_chat', zyx_chatController.zyx_chatProxy);
zyx_router.post('/029/catering_chat', zyx_chatController.zyx_chatProxy);
zyx_router.post('/service', zyx_serviceController.zyx_serviceReply);
zyx_router.get('/llm_providers', zyx_llmController.zyx_getProviders);
zyx_router.post('/llm_chat', zyx_llmController.zyx_chat);
zyx_router.post('/llm_stream', zyx_llmController.zyx_streamChat);
zyx_router.post('/029/llm_stream', zyx_llmController.zyx_streamChat);
zyx_router.post('/knowledge_upload', zyx_knowledgeController.zyx_uploadMiddleware, zyx_knowledgeController.zyx_uploadDoc);
zyx_router.get('/knowledge_list', zyx_knowledgeController.zyx_listDocs);
zyx_router.post('/knowledge_chat', zyx_knowledgeController.zyx_askKnowledge);
zyx_router.post('/knowledge_delete', zyx_knowledgeController.zyx_deleteDoc);
zyx_router.post('/image_recognize', zyx_visionController.zyx_recognizeImage);
zyx_router.post('/speech_recognize', zyx_asrController.zyx_speechToText);
zyx_router.post('/sentiment', zyx_sentimentController.zyx_analyze);
zyx_router.post('/029/sentiment', zyx_sentimentController.zyx_analyze);

// ===== 新方向：AI 迷雾侦探社（LLM 分饰多嫌疑人 + 服务端隐藏真相）=====
// 案件真相只存在后端内存，前端拿到的是"公开档案"；这是与普通前端小游戏的关键区别。
zyx_router.get('/detective/demo', zyx_detectiveController.zyx_demoCase);
zyx_router.post('/detective/case', zyx_detectiveController.zyx_generateCase);
zyx_router.post('/detective/search', zyx_detectiveController.zyx_searchLocation);
zyx_router.post('/detective/interrogate', zyx_detectiveController.zyx_interrogate);
zyx_router.post('/detective/hint', zyx_detectiveController.zyx_hint);
zyx_router.post('/detective/accuse', zyx_detectiveController.zyx_accuse);
// 带学号别名，接口测试页展示用
zyx_router.get('/029/detective/demo', zyx_detectiveController.zyx_demoCase);
zyx_router.post('/029/detective/accuse', zyx_detectiveController.zyx_accuse);

// ===== 新方向：AI 生成式界面工坊（一句话 → 可交互页面）=====
// 与客服/知识库/语音/图片完全不同：模型输出的是界面协议 JSON，不是聊天文本
zyx_router.post('/genui/generate', zyx_genuiController.zyx_generate);
zyx_router.post('/029/genui/generate', zyx_genuiController.zyx_generate);

module.exports = zyx_router;
