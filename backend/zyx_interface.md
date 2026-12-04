<!--
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
-->

# 接口记录

> 当前暂无接口记录。后续每次创建或修改接口，按执行顺序追加：接口路径 | HTTP 方法 | 请求参数（含示例） | 响应格式（含 JSON 示例） | 修改时间。

## /api/zyx_db_defaults

- HTTP 方法：GET
- 请求参数：无
- 响应格式：

```json
{
  "code": 0,
  "msg": "默认配置加载成功",
  "data": { "zyx_user": "root", "zyx_password": "********" }
}
```

- 修改时间：2026-11-19 13:58:01

## /api/zyx_db_connect

- HTTP 方法：POST
- 请求参数（JSON）：`zyx_user` 用户名、`zyx_password` 密码；示例：

```json
{ "zyx_user": "root", "zyx_password": "********" }
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "数据库连接成功",
  "data": { "zyx_user": "root", "zyx_host": "localhost" }
}
```

- 响应格式（失败）：

```json
{
  "code": 1,
  "msg": "用户名或密码错误，请检查后重试",
  "data": {}
}
```

- 修改时间：2026-11-19 13:58:01

## /api/zyx_news_list

- HTTP 方法：GET
- 请求参数：无
- 响应格式：

```json
{
  "code": 0,
  "msg": "科技新闻列表加载成功",
  "data": {
    "zyx_total": 8,
    "zyx_list": [
      {
        "zyx_id": 1,
        "zyx_title": "MySQL 8.0 索引优化实践",
        "zyx_summary": "介绍 B+ 树索引、覆盖索引与执行计划分析在日常查询优化中的具体用法。",
        "zyx_source": "数据库技术周刊",
        "zyx_category": "数据库",
        "zyx_published_at": "2026-11-18",
        "zyx_url": "https://www.mysql.com/"
      }
    ]
  }
}
```

- 修改时间：2026-11-19 14:00:06

## /api/zyx_image_list

- HTTP 方法：GET
- 请求参数：无
- 响应格式：

```json
{
  "code": 0,
  "msg": "图文列表加载成功",
  "data": {
    "zyx_total": 8,
    "zyx_list": [
      {
        "zyx_id": 1,
        "zyx_title": "人工智能辅助学习场景",
        "zyx_summary": "整理智能问答、作业反馈与个性化推荐在校园学习中的典型应用。",
        "zyx_category": "人工智能",
        "zyx_image_url": "/images/zyx_image_01.svg",
        "zyx_published_at": "2026-11-18"
      }
    ]
  }
}
```

- 修改时间：2026-11-19 14:03:37

## /api/zyx_image_list 响应示例补充

- 修改内容：配图已替换为本地真实照片，`zyx_image_url` 示例改为 `/images/zyx_photo_01.jpg`，其余字段不变。
- 补充时间：2026-11-19 14:10:18

## /api/zyx_gallery

- HTTP 方法：GET
- 请求参数：无
- 说明：图文列表页使用的展示接口，与 `/api/zyx_image_list` 共用控制器，响应格式完全相同。
- 响应示例：

```json
{
  "code": 0,
  "msg": "图文列表加载成功",
  "data": {
    "zyx_total": 8,
    "zyx_list": [
      {
        "zyx_id": 1,
        "zyx_title": "人工智能辅助学习场景",
        "zyx_summary": "整理智能问答、作业反馈与个性化推荐在校园学习中的典型应用。",
        "zyx_category": "人工智能",
        "zyx_image_url": "/images/zyx_photo_01.jpg",
        "zyx_published_at": "2026-11-18"
      }
    ]
  }
}
```

- 修改时间：2026-11-19 14:20:11

## /api/zyx_ai_chat

- HTTP 方法：POST
- 请求参数（JSON）：`zyx_messages` 为对话消息数组，每条含 `role`（user/assistant）与 `content`；示例：

```json
{
  "zyx_messages": [
    { "role": "user", "content": "用一句话解释什么是过拟合" }
  ]
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "AI 回复成功",
  "data": {
    "zyx_reply": "过拟合是指模型在训练数据上表现很好，但在新数据上泛化能力差。",
    "zyx_model": "Qwen/Qwen2.5-7B-Instruct",
    "zyx_usage": {}
  }
}
```

- 响应格式（失败）：

```json
{
  "code": 1,
  "msg": "AI 服务请求失败：具体错误",
  "data": {}
}
```

- 修改时间：2026-11-23 13:58:34

## /api/zyx_ai_chat 补充说明

- 默认模型已改为 `deepseek-ai/DeepSeek-V4-Flash`（由 `SILICONFLOW_MODEL` 配置）。
- 现在允许传入 `role: system` 消息；若未提供，后端会自动补充 `你是一个有用的助手` 作为系统提示。
- 补充时间：2026-11-23 14:02:52

## /api/zyx_ai_chat 基地址配置

- 后端接口地址现在由 `SILICONFLOW_BASE_URL` 拼接 `/chat/completions` 得到，默认 `https://api.siliconflow.cn/v1`。
- 配置时间：2026-11-23 14:14:09

## /api/chat

- HTTP 方法：POST
- 请求参数（JSON）：`messages` 数组（含 role/content），可选 `temperature`（默认 0.7）、`max_tokens`（默认 1024）；示例：

```json
{
  "messages": [{ "role": "user", "content": "你好" }],
  "temperature": 0.7,
  "max_tokens": 1024
}
```

- 响应格式（成功，`zyx_reply` 为模型原文）：

```json
{
  "code": 0,
  "msg": "回复成功",
  "data": {
    "zyx_reply": "你好！有什么可以帮你的吗？",
    "zyx_raw": { "choices": [] }
  }
}
```

- 修改时间：2026-11-23 14:20:47

## /api/service

- HTTP 方法：POST
- 请求参数（JSON）：`messages` 数组（含 role/content），后端自动补充客服系统提示；示例：

```json
{
  "messages": [{ "role": "user", "content": "你好，我想咨询订单问题" }]
}
```

- 响应格式（成功，`zyx_reply` 为客服模型原文）：

```json
{
  "code": 0,
  "msg": "客服回复成功",
  "data": {
    "zyx_reply": "您好，请问您的订单号是多少？",
    "zyx_raw": { "choices": [] }
  }
}
```

- 修改时间：2026-11-23 14:36:28

## /api/llm_providers

- HTTP 方法：GET
- 请求参数：无
- 响应格式：`{ "code": 0, "msg": "模型提供方加载成功", "data": { "zyx_list": [{ "zyx_id": "siliconflow", "zyx_name": "硅基流动", "zyx_model": "..." }, { "zyx_id": "qiniu", "zyx_name": "七牛", "zyx_model": "..." }] } }`
- 修改时间：2026-11-23 14:43:02

## /api/llm_chat

- HTTP 方法：POST
- 请求参数（JSON）：`provider`（siliconflow / qiniu）、`messages` 数组，可选 `temperature`、`max_tokens`；示例：

```json
{
  "provider": "qiniu",
  "messages": [{ "role": "user", "content": "你好" }]
}
```

- 响应格式：`{ "code": 0, "msg": "回复成功", "data": { "zyx_reply": "...", "zyx_provider": "qiniu", "zyx_model": "...", "zyx_raw": {} } }`
- 修改时间：2026-11-23 14:43:02

## /api/knowledge_upload

- HTTP 方法：POST（multipart/form-data）
- 请求参数：字段 `file`，支持 txt / md / csv，最大 2MB
- 响应格式：`{ "code": 0, "msg": "知识库文件上传成功", "data": { "zyx_doc_name": "课程项目说明.md", "zyx_chunk_count": 8 } }`
- 修改时间：2026-11-23 14:43:02

## /api/knowledge_list

- HTTP 方法：GET
- 请求参数：无
- 响应格式：`{ "code": 0, "msg": "知识库文档加载成功", "data": { "zyx_list": [{ "zyx_doc_name": "课程项目说明.md", "zyx_chunk_count": 8 }] } }`
- 修改时间：2026-11-23 14:43:02

## /api/knowledge_chat

- HTTP 方法：POST
- 请求参数（JSON）：`question`、`provider`；示例：

```json
{ "question": "图像识别用的是什么模型？", "provider": "siliconflow" }
```

- 响应格式：`{ "code": 0, "msg": "知识库问答成功", "data": { "zyx_reply": "...", "zyx_provider": "siliconflow", "zyx_sources": [{ "zyx_doc_name": "课程项目说明.md", "zyx_chunk_index": 6, "zyx_content": "..." }] } }`
- 修改时间：2026-11-23 14:43:02

## /api/image_recognize

- HTTP 方法：POST
- 请求参数（JSON）：`image_base64`（Data URL）、`prompt`；示例：

```json
{ "image_base64": "data:image/jpeg;base64,...", "prompt": "请描述图片内容并识别文字" }
```

- 响应格式：`{ "code": 0, "msg": "图像识别成功", "data": { "zyx_reply": "...", "zyx_model": "Qwen/Qwen3-VL-32B-Instruct", "zyx_raw": {} } }`
- 修改时间：2026-11-23 14:43:02

## /api/029/info

- HTTP 方法：GET
- 请求参数：无
- 响应格式：

```json
{
  "code": 0,
  "msg": "接口信息加载成功",
  "data": {
    "zyx_student_tail": "029",
    "zyx_student_id": "24001011029",
    "zyx_name": "赵雨欣",
    "zyx_api_base": "http://localhost:8029/api/029",
    "zyx_interfaces": [
      { "zyx_name": "接口信息", "zyx_method": "GET", "zyx_path": "/api/029/info", "zyx_url": "http://localhost:8029/api/029/info" }
    ]
  }
}
```

- 修改时间：2026-11-23 15:17:11

## /api/029/* 接口别名

- 以下路径与原有接口功能完全一致，仅路径中增加学号后三位 `029`，供测试页面展示：`/api/029/llm_providers`（GET）、`/api/029/chat`（POST）、`/api/029/news_list`（GET）、`/api/029/gallery`（GET）、`/api/029/knowledge_list`（GET）。
- 修改时间：2026-11-23 15:17:11

## /api/knowledge_upload（多格式扩展）

- HTTP 方法：POST（multipart/form-data）
- 请求参数：字段 `file`，支持 `txt` / `md` / `csv` / `doc` / `docx` / `ppt` / `pptx` / `pdf`，最大 10MB；同名文档重新上传会先删除旧片段再入库，避免重复。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "知识库文件上传并解析成功",
  "data": { "zyx_doc_name": "中华美食街服务手册.docx", "zyx_chunk_count": 1, "zyx_char_count": 288 }
}
```

- 修改时间：2026-11-23 15:31:00

## /api/knowledge_list（统计扩展）

- HTTP 方法：GET
- 响应格式：`{ "code": 0, "msg": "知识库文档加载成功", "data": { "zyx_list": [...], "zyx_total_docs": 3, "zyx_total_chunks": 11 } }`
- 修改时间：2026-11-23 15:31:00

## /api/knowledge_delete

- HTTP 方法：POST
- 请求参数（JSON）：`zyx_doc_name` 文档名；示例：`{ "zyx_doc_name": "zyx_delete_check.txt" }`
- 响应格式：`{ "code": 0, "msg": "文档已从知识库删除", "data": { "zyx_doc_name": "zyx_delete_check.txt", "zyx_deleted": 1 } }`
- 修改时间：2026-11-23 15:31:00

## /api/029/knowledge_upload、/api/029/knowledge_chat、/api/029/knowledge_delete

- 与 `/api/knowledge_upload`、`/api/knowledge_chat`、`/api/knowledge_delete` 功能完全一致，仅路径增加学号后三位 `029`，供测试页面展示。
- 修改时间：2026-11-23 15:31:00

## 知识库问答（RAG）控制台日志说明

- 后端 `zyx_askKnowledge` 打印「发送给大模型的数据」（provider、question、完整 messages 与参考资料）和「接收自大模型的数据」（model、zyx_reply、上游 raw 响应）。
- 前端 `zyx_llm.js` 在浏览器控制台打印「前端发出（经后端转发给大模型）的数据」与「前端接收自大模型（经后端返回）的数据」。
- 记录时间：2026-11-23 15:31:00

## /api/speech_recognize

- HTTP 方法：POST
- 请求参数（JSON）：`audio_base64` 为音频 Data URL；示例：

```json
{ "audio_base64": "data:audio/wav;base64,..." }
```

- 说明：后端使用 `QINIU_API_KEY` 与 `QINIU_ASR_MODEL`（默认 `qwen/qwen-audio-3.0-asr-flash`）调用 `https://api.qnaigc.com/v1/chat/completions`，消息 content 使用 `input_audio` 类型。
- 响应格式：`{ "code": 0, "msg": "语音识别成功", "data": { "zyx_text": "识别出的文字", "zyx_model": "qwen/qwen-audio-3.0-asr-flash", "zyx_raw": {} } }`
- 修改时间：2026-11-23 16:00:00

## /api/029/speech_recognize

- 与 `/api/speech_recognize` 功能一致，仅路径中增加学号后三位 `029`。
- 修改时间：2026-11-23 16:00:00

## /api/llm_stream

- HTTP 方法：POST
- 请求参数（JSON）：`provider`（siliconflow / qiniu）、`messages` 数组，可选 `temperature`、`max_tokens`；示例：

```json
{
  "provider": "siliconflow",
  "messages": [{ "role": "user", "content": "介绍一下你自己" }]
}
```

- 说明：后端以 SSE（`text/event-stream`）逐段向前端推送，每条 `data:` 为 JSON，字段为 `zyx_content`（增量文本）或 `zyx_error`（错误信息），结尾发送 `zyx_done: true`。上游 `stream: true`。
- 响应格式（SSE 逐行示例）：

```
data: {"zyx_content":"你好"}
data: {"zyx_content":"！我"}
data: {"zyx_done":true}
```

- 修改时间：2026-11-23 17:00:00

## /api/029/llm_stream

- 与 `/api/llm_stream` 功能一致，仅路径中增加学号后三位 `029`。
- 修改时间：2026-11-23 17:00:00

## /api/sentiment

- HTTP 方法：POST
- 请求参数（JSON）：`review` 评论文本；示例：

```json
{ "review": "这家店味道很好，但是上菜太慢了。" }
```

- 说明：调用大模型进行商业评论情感分类，使用 `response_format: { "type": "json_object" }` 约束模型直接返回 JSON，后端再解析为结构化字段返回。
- 响应格式（成功，结构化）：

```json
{
  "code": 0,
  "msg": "评论情感分析成功",
  "data": {
    "zyx_structured": true,
    "zyx_sentiment": "negative",
    "zyx_score": 0.86,
    "zyx_keywords": ["上菜慢", "味道好"],
    "zyx_summary": "顾客认可味道但不满上菜速度。",
    "zyx_raw_reply": "{\"zyx_sentiment\":\"negative\",...}",
    "zyx_raw": {}
  }
}
```

- 响应格式（模型未返回 JSON）：

```json
{
  "code": 0,
  "msg": "模型未返回标准 JSON，已返回原始文本",
  "data": { "zyx_structured": false, "zyx_raw_reply": "...", "zyx_raw": {} }
}
```

- 修改时间：2026-11-23 17:00:00

## /api/029/sentiment

- 与 `/api/sentiment` 功能一致，仅路径中增加学号后三位 `029`。
- 修改时间：2026-11-23 17:00:00

## /api/speech_recognize（修复）

- 接口路径：/api/speech_recognize（同时保留别名 /api/029/speech_recognize）
- HTTP 方法：POST
- 请求参数（application/json）：
  - udio_base64：音频 Data URL，形如 data:audio/wav;base64,UklGR...，兼容 webm/ogg/m4a/mp3 等格式（前端会自动归一化为 wav）。
  - zyx_audio_base64：与 udio_base64 等价的别名字段。
  示例：

  ``
  {
    "audio_base64": "data:audio/wav;base64,UklGRiQAAABXQVZF..."
  }
  ``

- 响应格式（成功）：

  ``
  {
    "code": 0,
    "msg": "语音识别成功",
    "data": {
      "zyx_text": "你好，今天天气怎么样？",
      "zyx_model": "qwen/qwen3.8-omni-flash",
      "zyx_format": "wav",
      "zyx_raw": { "id": "chatcmpl-...", "choices": [ ... ] }
    }
  }
  ``

- 响应格式（失败）：

  ``
  { "code": 1, "msg": "语音识别失败：...", "data": {} }
  ``

- 本次修复要点：
  1. 旧默认模型 qwen/qwen-audio-3.0-asr-flash 在七牛 AI 网关上不存在，请求一直被网关拒绝；改为网关内已有的 qwen/qwen3.8-omni-flash（支持音频输入的多模态模型）。
  2. 上游 chat/completions 协议要求 input_audio.data 必须是完整 data:audio/...;base64,... URL，并附带 ormat 字段；新增 zyx_parseAudioDataUrl 从 Data URL 中解析 format（webm/opus/ogg/m4a/aac 等归一化）。
  3. 增加文本转写提示词，要求模型只输出转写结果，避免混入推理内容。
  4. .env 与 .env.example 同步更新 QINIU_ASR_MODEL=qwen/qwen3.8-omni-flash。
  5. 前端 rontend/js/zyx_chat.js 新增 zyx_encodeWavFromBuffer / zyx_convertToWavDataUrl，录音结束和文件上传统一在浏览器端用 AudioContext 解码重采样为 16kHz 单声道 16-bit WAV 再上送，规避不同浏览器 mimeType 不一致问题。
  6. 实测：POST /api/speech_recognize 传入 16kHz WAV（中文「你好，今天天气怎么样」），返回 code=0、zyx_text=你好，今天天气怎么样？。
- 修改时间：2026-11-23 18:05:00

## /api/speech_recognize（识别准确率修复 · 改用专用 ASR 模型）

- 接口路径：/api/speech_recognize（同时保留别名 /api/029/speech_recognize）
- HTTP 方法：POST
- 请求参数：与上一版一致（udio_base64 或 zyx_audio_base64，data URL 形式）
- 成功响应示例：

  ``
  {
    "code": 0,
    "msg": "语音识别成功",
    "data": {
      "zyx_text": "你好，今天天气怎么样？",
      "zyx_model": "FunAudioLLM/SenseVoiceSmall",
      "zyx_language": "Chinese",
      "zyx_duration": 4,
      "zyx_raw": { "text": "...", "language": "Chinese", "usage": { "seconds": 4 } }
    }
  }
  ``

- 失败响应示例：

  ``
  { "code": 1, "msg": "语音识别失败：...", "data": {} }
  ``

- 本次修复要点：
  1. 问题诊断：上一版用七牛 qwen/qwen3.8-omni-flash（通用多模态模型）做 ASR，听不清时会"编"内容，识别准确率差。
  2. 改用硅基流动的专用 ASR 模型 FunAudioLLM/SenseVoiceSmall（阿里开源、专为语音转文字优化、中文表现稳定、硅基流动免费）。
  3. 后端协议从 chat/completions 切换为 OpenAI Whisper 兼容的 POST /v1/audio/transcriptions（multipart/form-data，字段 ile + model），用 Node 18+ 内置 FormData / Blob 实现，无新增依赖。
  4. .env / .env.example 新增 SILICONFLOW_ASR_MODEL=FunAudioLLM/SenseVoiceSmall。
  5. 新增响应字段：zyx_language（识别到的语种）、zyx_duration（音频时长，秒）。
  6. 前端 zyx_llm.js 同步加上 WAV 转码（与 zyx_chat.js 一致），把浏览器录音得到的 webm/opus 统一编码为 16kHz 单声道 16-bit WAV 再上送；llm.html 模型名提示同步更新。
  7. 增强错误处理：上游若返回非 JSON（如边缘节点 HTML 错误页），后端会把前 200 字透传给前端，方便排查。
- 实测：连续 3 次 POST /api/speech_recognize，16kHz WAV 中文语音「你好，今天天气怎么样」均返回 code=0、识别准确。
- 修改时间：2026-11-23 18:25:00

## /api/speech_recognize（切回七牛 Qwen-Omni 实现）

- 接口路径：/api/speech_recognize（同时保留别名 /api/029/speech_recognize）
- HTTP 方法：POST
- 请求参数：`{ "audio_base64": "data:audio/wav;base64,..." }`（`zyx_audio_base64` 为等价别名字段）
- 实现说明：使用 `QINIU_API_KEY` + `QINIU_ASR_MODEL`（默认 `qwen/qwen3.8-omni-flash`），
  调用 `https://api.qnaigc.com/v1/chat/completions`，消息 content 为 `input_audio`（data URL + format）+ 文字转写提示。
- 成功响应示例：

```json
{
  "code": 0,
  "msg": "语音识别成功",
  "data": {
    "zyx_text": "你好，今天天气怎么样？我想测试语音识别功能。",
    "zyx_model": "qwen/qwen3.8-omni-flash",
    "zyx_format": "wav",
    "zyx_raw": { "id": "chatcmpl-...", "choices": [ ... ] }
  }
}
```

- 实测：16kHz 单声道 WAV 中文语音识别正确。
- 修改时间：2026-11-24 03:11:23

## /api/llm_providers（新增火山方舟）

- HTTP 方法：GET
- 说明：`zyx_list` 现返回 3 个提供方：`siliconflow`（硅基流动）、`qiniu`（七牛）、`ark`（火山方舟）。火山方舟模型取 `ARK_EP_ID`（默认 `doubao-seed-2-1-turbo-260628`），密钥与 BaseURL 由后端从 `.env` 读取，前端不可见。
- 响应格式（节选）：`{ "code": 0, "msg": "模型提供方加载成功", "data": { "zyx_list": [ { "zyx_id": "ark", "zyx_name": "火山方舟", "zyx_model": "doubao-seed-2-1-turbo-260628" } ] } }`
- 适用范围：`POST /api/llm_chat`、`POST /api/llm_stream`、`POST /api/knowledge_chat` 的 `provider` 字段可传 `"ark"`。
- 修改时间：2026-11-25

## /api/chat（改为「计算机课程答疑助教」· 火山方舟）

- HTTP 方法：POST
- 请求参数（JSON）：`messages` 数组，每项含 `role`（user / assistant）与 `content`；示例：

```json
{
  "messages": [
    { "role": "user", "content": "用通俗的话解释什么是闭包，分点说明" }
  ]
}
```

- 说明：后端从 `.env` 读取 `ARK_API_KEY`、`ARK_BASE_URL`、`ARK_EP_ID`，把 `messages` 转发给方舟 `/chat/completions`；若请求未带 `system` 消息，后端自动注入固定人设：「你是一名计算机课程助教，只回答前端、Java 后端、计算机网络、全栈开发相关的学习问题；回答尽量通俗、分点说明。与课程学习无关的问题礼貌说明并引导留言，不要编造答案。」模型回答原文放在 `data.zyx_reply`，上游原始响应放在 `data.zyx_raw`。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "助教回复成功",
  "data": {
    "zyx_reply": "1）闭包是函数...\n2）形成条件：...",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {},
    "zyx_raw": {}
  }
}
```

- 响应格式（失败）：`{ "code": 1, "msg": "AI 服务请求失败：...", "data": {} }`
- 别名：`/api/ark_chat`、`/api/029/ark_chat` 功能相同。
- 修改时间：2026-11-25

## /api/catering_chat（原 /api/chat 中华美食街客服迁移）

- HTTP 方法：POST
- 请求参数（JSON）：`messages` 数组，可选 `temperature`、`max_tokens`；与迁移前完全一致。
- 说明：原 `/api/chat` 被「计算机课程答疑助教」占用，美食街客服（只答营业时间、招牌菜、配送范围）迁移至此，`ai.html` 已改为调用本接口；`/api/029/catering_chat` 为学号别名。`/api/029/chat` 仍保留原美食街客服功能供测试页展示。
- 响应格式：`{ "code": 0, "msg": "回复成功", "data": { "zyx_reply": "...", "zyx_raw": {} } }`
- 修改时间：2026-11-25

## /api/chat 助教实测记录

- 用例1「用通俗的话解释什么是闭包，分点说明」：`code=0`，返回 5 点分点讲解（本质/特性/用处/注意坑/一句话总结），通俗且分点，符合人设。
- 用例2「今天天气怎么样？」：`code=0`，回复「...天气相关的问题不在我的服务范围内哦...欢迎随时留言告诉我~」，礼貌拒答并引导留言，未编造答案。
- 用例3 多轮上下文：先发「我叫赵雨欣，请记住我的名字。」及助手确认，再问「我刚才说我叫什么？」，回复「你刚才说自己叫赵雨欣呀」，证明完整 `messages` 生效。
- 三次响应 `zyx_model` 均为 `doubao-seed-2-1-turbo-260628`，`node --check` 全部通过。
- 记录时间：2026-11-25

## /api/video/demo（LLM 视频学习助教 · 示例字幕）

- HTTP 方法：GET
- 请求参数：无
- 说明：返回内置「计算机网络 · TCP 三次握手」示例字幕（18 条，时长 210 秒），开箱即可演示全部功能；视频本身不传给 LLM。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "示例字幕加载成功",
  "data": {
    "zyx_cues": [ { "start": 0, "end": 8, "startText": "00:00", "endText": "00:08", "text": "大家好，这节课我们来讲..." } ],
    "zyx_count": 18,
    "zyx_duration": 210,
    "zyx_title": "计算机网络 · TCP 三次握手（示例公开课片段）"
  }
}
```

- 修改时间：2026-11-26

## /api/video/subtitle（上传 SRT / VTT 字幕）

- HTTP 方法：POST
- 请求参数（JSON）：`subtitle` 字幕原文（SRT 逗号毫秒 / VTT 点号毫秒均可）；示例：

```json
{ "subtitle": "1\n00:00:01,000 --> 00:00:05,000\nHello world" }
```

- 说明：后端 `zyx_parseSubtitle()` 解析成带 start/end 秒数的数组，供前端画时间轴；解析不到有效字幕返回 code=400。
- 响应格式（成功）：`{ "code": 0, "msg": "字幕解析成功，共 2 条", "data": { "zyx_cues": [...], "zyx_count": 2, "zyx_duration": 10 } }`
- 修改时间：2026-11-26

## /api/video/extract（提取知识点 / 生成自测题）

- HTTP 方法：POST
- 请求参数（JSON）：`task`（`knowledge` 知识点 / `quiz` 自测题）、`cues` 带时间戳字幕数组；示例：

```json
{ "task": "knowledge", "cues": [ { "start": 0, "end": 8, "startText": "00:00", "endText": "00:08", "text": "..." } ] }
```

- 说明：字幕文本送方舟豆包，system 人设强制输出 `{"items":[...]}`，每条带 `time` / `seconds`；后端做结构化校验与兜底，前端据此在时间轴打彩色圆点。`thinking` 关闭、`temperature=0.2`。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "AI 提取完成",
  "data": {
    "zyx_items": [ { "time": "00:18", "seconds": 18, "type": "concept", "content": "TCP 连接建立采用三次握手机制", "question": "", "options": [], "answer": "", "explain": "" } ],
    "zyx_count": 7,
    "zyx_task": "knowledge",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {},
    "zyx_raw_reply": "..."
  }
}
```

- 修改时间：2026-11-26

## /api/video/ask-at-point（定点提问 · 王牌功能）

- HTTP 方法：POST
- 请求参数（JSON）：`question` 问题、`seconds` 当前视频时间点（秒）、`cues` 字幕数组；示例：

```json
{ "question": "为什么不能两次握手？", "seconds": 95, "cues": [ ... ] }
```

- 说明：【核心工程点】只取当前时间前后各 30 秒字幕作为上下文喂给 LLM（本次 5 条），不传整部字幕，省 token 且贴合画面；自然语言回答，故 `zyx_callLlm(..., false)` 关闭 `json_object`（否则方舟报 "must contain the word 'json'"）。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "定点回答成功",
  "data": {
    "zyx_reply": "不能两次握手的原因如下：1）...\n依据的字幕时间：01:38、01:52",
    "zyx_point": 95,
    "zyx_pointText": "01:35",
    "zyx_context": "[01:38] 两次握手的话...",
    "zyx_contextCount": 5,
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {}
  }
}
```

- 修改时间：2026-11-26

## /api/video/search（字幕关键词检索）

- HTTP 方法：POST
- 请求参数（JSON）：`keyword` 关键词、`cues` 字幕数组；示例：`{ "keyword": "SYN", "cues": [...] }`
- 响应格式（成功）：`{ "code": 0, "msg": "找到 6 条匹配字幕", "data": { "zyx_hits": [ ... ], "zyx_count": 6, "zyx_keyword": "SYN" } }`
- 修改时间：2026-11-26

## /api/video/* 接口实测记录

- 2026-11-26 实测（后端重启 PID 50288）：demo `code=0` 18 条；subtitle 解析 2 条；extract(knowledge) `code=0` 7 条；extract(quiz) `code=0` 6 题；ask-at-point `code=0` 时间点 01:35 切片 5 条，正确回答「为什么不能两次握手」；search「SYN」命中 6 条。
- 注意：PowerShell 调中文接口须用 `[System.Text.Encoding]::UTF8.GetBytes(...)` 发送 body，否则模型收到乱码；浏览器 `fetch` 默认 UTF-8 无此问题。
- 记录时间：2026-11-26

## /api/mistake（AI 错题整理复盘助手）

- HTTP 方法：POST
- 请求参数（JSON）：首轮传 `subject` 科目、`question`（或 `stem`）题干、`wrongAnswer`（或 `wrong`）错误解答；追问传 `messages` 数组。示例：

```json
{
  "subject": "数学",
  "question": "已知函数 f(x)=x²-2x，求 f(x) 在区间 [0,3] 上的最小值。",
  "wrongAnswer": "我把区间端点 x=0 代入得 f(0)=0，所以最小值是 0。"
}
```

- 说明：后端注入固定错题复盘人设，用 `response_format: { "type": "json_object" }` 强制模型输出四字段 JSON，`thinking` 关闭、`temperature=0.2`；`zyx_parseResult()` 解析并兜底，避免前端白屏。`/api/029/mistake` 功能相同（学号后三位别名）。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "错题复盘完成",
  "data": {
    "zyx_knowledge": "对应知识点：二次函数图像性质、闭区间最值求法",
    "zyx_cause": "错因分析：只代入端点，忽略顶点可能在区间内",
    "zyx_solution": "正确解题思路：配方 f(x)=(x-1)²-1，对称轴 x=1 在区间内，最小值为 -1",
    "zyx_reminder": "同类考点提醒：别默认端点是最值点，含参数需分类讨论",
    "zyx_reply": "模型原始 JSON 文本",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {}
  }
}
```

- 响应格式（失败）：`{ "code": 1, "msg": "AI 服务请求失败：...", "data": {} }`；参数为空返回 code=400。
- 修改时间：2026-11-26

## /api/mistake 接口实测记录

- 2026-11-26 用数学二次函数最值题实测：首轮 `code=0`，四块输出完整且正确——知识点列出二次函数性质与区间最值方法；错因指出只代端点漏顶点，语气鼓励；思路给出配方 f(x)=(x-1)²-1、判断对称轴 x=1 在区间内、得最小值 -1、验证端点的完整步骤；提醒总结端点陷阱与含参数分类讨论。
- 记录时间：2026-11-26

## /api/mistake/video（视频错题分析）

- HTTP 方法：POST
- 请求参数（JSON）：`subtitle` 为 SRT / VTT 字幕原文；示例：

```json
{ "subtitle": "1\n00:00:01,000 --> 00:00:09,000\n同学们看这道题：已知函数 f(x)=x²-2x，求它在区间 [0,3] 上的最小值。" }
```

- 说明：复用视频助教的 `zyx_parseSubtitle` 解析字幕，豆包从字幕中还原错题并按 JSON 输出五字段；MM:SS 时间点换算成秒返回，供前端跳转视频。`/api/029/mistake/video` 功能相同。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "视频错题分析完成",
  "data": {
    "zyx_question": "已知函数 f(x)=x²-2x，求它在区间 [0,3] 上的最小值。",
    "zyx_knowledge": "二次函数在闭区间上的最值求解",
    "zyx_cause": "直接代入端点，忽略顶点",
    "zyx_solution": "配方得对称轴 x=1，f(1)=-1",
    "zyx_reminder": "先找对称轴，别直接代端点",
    "zyx_time": "00:01",
    "zyx_seconds": 1,
    "zyx_cueCount": 5,
    "zyx_reply": "模型原始 JSON 文本",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {}
  }
}
```

- 响应格式（失败）：`{ "code": 1, "msg": "...", "data": {} }`；无字幕返回 code=400。
- 修改时间：2026-11-26

## /api/mistake/video 接口实测记录

- 2026-11-26 用「二次函数最值错题讲解」示例字幕（5 条）实测：`code=0`，还原题目正确，时间点 00:01（1 秒），四块输出准确；`node --check` 通过，后端重启 PID 43912。
- 记录时间：2026-11-26

## /api/travel-video/demo（旅行视频分析师 · 示例字幕）

- HTTP 方法：GET
- 请求参数：无
- 响应格式：`{ "code": 0, "msg": "示例字幕加载成功", "data": { "zyx_cues": [...], "zyx_count": 9, "zyx_duration": 120, "zyx_title": "杭州西湖一日游 vlog（示例）" } }`
- 修改时间：2026-11-26

## /api/travel-video/analyze（字幕+景象 → 旅行笔记）

- HTTP 方法：POST
- 请求参数（JSON）：`subtitle` 为 SRT/VTT 字幕原文，`scene` 为画面识别出的景象描述（可空）。示例：

```json
{ "subtitle": "1\n00:00:00,000 --> 00:00:10,000\n大家好，今天带大家逛杭州西湖，我们从断桥残雪开始。", "scene": "画面中是西湖断桥，湖面有荷叶" }
```

- 说明：复用视频助教字幕解析，豆包按 JSON 输出 items 数组，每条带 time/seconds 绑定视频时间点；`/api/029/travel-video/analyze` 功能相同。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "旅行视频分析完成",
  "data": {
    "zyx_items": [ { "time": "00:00", "seconds": 0, "spot": "西湖断桥残雪", "culture": "西湖十景之一", "tips": "建议雪后晴天来", "photo": "站在白堤往断桥拍" } ],
    "zyx_count": 3,
    "zyx_cueCount": 3,
    "zyx_scene": "画面中是西湖断桥，湖面有荷叶",
    "zyx_reply": "模型原始 JSON 文本",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": {}
  }
}
```

- 修改时间：2026-11-26

## /api/travel-video/* 接口实测记录

- 2026-11-26：`GET /api/travel-video/demo` 返回 `code=0`、9 条西湖示例字幕；`POST /api/travel-video/analyze` 用西湖字幕 + 景象描述返回 `code=0`、3 条笔记，景点与时间点和字幕一致。
- 景象识别复用已有 `POST /api/image_recognize`（硅基流动 Qwen/Qwen3-VL-32B-Instruct），Node 直调 `code=0` 正常。
- 记录时间：2026-11-26

## /api/video/auto-subtitle（上传视频自动生成字幕）

- HTTP 方法：POST（multipart/form-data）
- 请求参数：`video` 视频文件（必填，字段名 video），`slice` 切片秒数（可选，默认 10，范围 6~30）。示例：

```bash
curl -X POST -F "video=@lesson.mp4" -F "slice=10" http://localhost:8029/api/video/auto-subtitle
```

- 说明：`@ffmpeg-installer/ffmpeg` 自带二进制，后端用 ffmpeg 抽 16kHz 单声道 WAV → 读时长 → 按 slice 秒切片 → 每片调已有七牛 ASR（qwen/qwen3.8-omni-flash）转写 → 组装带时间戳字幕。临时文件用完即删。`/api/029/video/auto-subtitle` 功能相同。
- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "自动生成 1 条字幕",
  "data": {
    "zyx_cues": [ { "start": 0, "end": 5.84, "startText": "00:00", "endText": "00:05", "text": "请用一句话介绍人工智能。" } ],
    "zyx_count": 1,
    "zyx_duration": 5.84,
    "zyx_slice": 10,
    "zyx_model": "qwen/qwen3.8-omni-flash",
    "zyx_title": "test_video.mp4"
  }
}
```

- 响应格式（失败）：无视频文件返回 code=400；识别不到语音返回 code=1；抽音轨/ASR 异常返回 code=1 并附原因。
- 修改时间：2026-11-26

## /api/video/auto-subtitle 接口实测记录

- 2026-11-26：用已有中文 WAV 经 ffmpeg 合成测试 mp4（黑底 + 音轨），上传后 `code=0`，生成 1 条字幕「请用一句话介绍人工智能。」，时长 5.84 秒；修复 ffprobe 缺失导致 duration=0（回退解析 ffmpeg -i 的 stderr）。`node --check` 通过，后端重启 PID 32792。
- 记录时间：2026-11-26

## 视频助教三项创新接口（2026-11-27）

### POST /api/video/highlights（自动剪辑 · AI 圈片段）

- 请求：`{ "cues": [{start,end,startText,endText,text}] }`
- 响应：`{ "code":0, "data": { "zyx_clips":[{"title","start","end","seconds","endSeconds","reason"}], "zyx_count":3 } }`
- 实测：示例字幕 18 条 → `code=0`，3 段：[00:28→01:28] TCP三次握手核心过程、[01:28→02:06] 为什么不能两次握手、[02:42→02:54] SYN攻击易错点。

### POST /api/video/locate（定位画面 · 知识点起止时间）

- 请求：`{ "question":"为什么不能两次握手", "cues":[...] }`
- 响应：`{ "code":0, "data": { "zyx_found":true, "zyx_title","zyx_start","zyx_end","zyx_seconds","zyx_endSeconds","zyx_evidence" } }`
- 实测：定位 01:28→02:06，证据「两次握手服务器易建无效连接，浪费资源」。

### POST /api/video/quiz-at-point（边看边考 · 暂停出题）

- 请求：`{ "seconds":95, "cues":[...] }`
- 响应：`{ "code":0, "data": { "zyx_question","zyx_options":[...],"zyx_answer":"A|B|C|D","zyx_explain","zyx_seconds","zyx_time" } }`
- 实测：01:35 出单选题「关于两次握手下列说法错误的是」，答案 C，4 个选项完整。

### POST /api/video/export-clips（剪辑导出 · ffmpeg 真实裁剪拼接）

- 请求：multipart/form-data，`video` 原视频 + `clips` JSON 字符串（数组含 start/end）。
- 响应：成功直接返回 `video/mp4` 文件流（zyx_highlights.mp4），失败返回统一 JSON。
- 实测：Node FormData 上传测试 mp4 + 2 段清单 → HTTP 200、Content-Type video/mp4、44020 字节真实视频。
- 修改时间：2026-11-27

## 2026-11-30 AI 迷雾侦探社（LLM 分饰多嫌疑人 · 服务端隐藏真相）

> 新方向：把大模型放进有状态、有秘密、有对抗的推理游戏。案件真相只存后端内存，
> 前端只拿公开档案；同一个模型用不同 system 人设分饰多名嫌疑人。

### GET /api/detective/demo

- HTTP 方法：GET
- 请求参数：无
- 响应格式（节选）：

```json
{
  "code": 0,
  "msg": "内置案件加载成功",
  "data": {
    "zyx_caseId": "zyx_det_1796012866755_mfe9nj",
    "zyx_case": {
      "zyx_title": "雨夜 · 第七排书架",
      "zyx_subtitle": "校图书馆古籍失窃案",
      "zyx_difficulty": "★★☆",
      "zyx_time": "11 月 21 日 21:30",
      "zyx_place": "校图书馆四楼 · 古籍室",
      "zyx_intro": "暴雨夜，图书馆提前闭馆……",
      "zyx_victim": {
        "zyx_name": "周明远",
        "zyx_identity": "图书馆古籍修复师，58 岁",
        "zyx_found": "倒在第七排书架旁，后脑有钝器伤……"
      },
      "zyx_locations": [
        { "zyx_id": "loc_ancient", "zyx_name": "古籍室", "zyx_desc": "四楼最里侧，恒温恒湿……" }
      ],
      "zyx_suspects": [
        {
          "zyx_id": "s_gu",
          "zyx_name": "顾言",
          "zyx_identity": "图书馆副馆长，46 岁",
          "zyx_personality": "温和、滴水不漏……",
          "zyx_alibi": "21:00—21:30 一直在四楼办公室和校外供应商打视频电话。",
          "zyx_relation": "周明远的直属上级……",
          "zyx_public": "主管古籍采购与借阅……"
        }
      ],
      "zyx_clueCount": 8,
      "zyx_locationCount": 6,
      "zyx_notice": ""
    },
    "zyx_model": "doubao-seed-2-1-turbo-260628"
  }
}
```

- 说明：不返回 `zyx_solution`、嫌疑人 `zyx_secret`、`zyx_isCulprit` 和线索详情，防止 F12 直接看答案。
- 修改时间：2026-11-30 04:30:49

### POST /api/detective/case

- 请求参数（JSON）：`theme` 案件主题、`difficulty` 难度；示例：

```json
{ "theme": "民国上海", "difficulty": "★★☆" }
```

- 响应格式：与 `/api/detective/demo` 相同，另含 `zyx_fallback`（AI 生成失败时为 true）。
- 说明：`response_format=json_object` 约束模型输出案件 JSON；后端校验嫌疑人数、地点数、线索数、凶手 id 与关键线索 id；不合格或超时自动回退内置案件。
- 实测：主题「民国上海」生成《霞飞路午夜坠影》，5 个地点、4 名嫌疑人、7 条线索；主题「孤岛别墅」生成《孤岛别墅迷案》，4 名嫌疑人、7 条线索，指认错误时 `score=15`、`rank=D`。
- 修改时间：2026-11-30 04:30:49

### POST /api/detective/search

- 请求参数（JSON）：`zyx_caseId` 案件 id、`zyx_locationId` 地点 id、`zyx_foundClueIds` 已找到线索 id 数组；示例：

```json
{
  "zyx_caseId": "zyx_det_1796012866755_mfe9nj",
  "zyx_locationId": "loc_ancient",
  "zyx_foundClueIds": []
}
```

- 响应格式（有线索）：

```json
{
  "code": 0,
  "msg": "发现线索：黄铜书立",
  "data": {
    "zyx_clue": {
      "zyx_id": "c1",
      "zyx_location": "loc_ancient",
      "zyx_title": "黄铜书立",
      "zyx_detail": "第七排书架旁的地毯上有一枚黄铜书立……",
      "zyx_scene": "你掀开警戒线，在第七排书架投下的阴影里看到一枚黄铜书立……"
    },
    "zyx_narration": "你掀开警戒线……",
    "zyx_remainingCount": 1
  }
}
```

- 响应格式（该地点已无线索）：`{ "code": 0, "msg": "没有新的线索", "data": { "zyx_empty": true, "zyx_narration": "你重新搜查了古籍室，没有发现新的线索。" } }`
- 修改时间：2026-11-30 04:30:49

### POST /api/detective/interrogate

- 请求参数（JSON）：`zyx_caseId`、`zyx_suspectId`、`messages` 多轮对话、`zyx_foundClueIds`、`zyx_evidenceId`（可选，出示的证据 id）；示例：

```json
{
  "zyx_caseId": "zyx_det_1796012866755_mfe9nj",
  "zyx_suspectId": "s_gu",
  "messages": [{ "role": "user", "content": "21:15 你在哪里？请解释一下。" }],
  "zyx_foundClueIds": ["c1", "c5"],
  "zyx_evidenceId": "c1"
}
```

- 响应格式：

```json
{
  "code": 0,
  "msg": "审问完成",
  "data": {
    "zyx_reply": "（指尖顿了顿，抬眼时神色依旧平稳）按规定，馆办定制的书具各部门都有申领……",
    "zyx_suspectId": "s_gu",
    "zyx_suspectName": "顾言",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": { "prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0 }
  }
}
```

- 说明：后端按嫌疑人注入不同 system 人设（身份、性格、秘密、知不知道凶手、可撒谎边界）；同一模型分饰多人；`zyx_evidenceId` 会被拼进最后一条用户消息。
- 修改时间：2026-11-30 04:30:49

### POST /api/detective/hint

- 请求参数（JSON）：`zyx_caseId`、`zyx_foundClueIds`；示例：

```json
{ "zyx_caseId": "zyx_det_1796012866755_mfe9nj", "zyx_foundClueIds": ["c1", "c5"] }
```

- 响应格式：

```json
{
  "code": 0,
  "msg": "提示已生成",
  "data": {
    "zyx_hint": "不妨去古籍室翻找残页，再查查监控室记录，后门走廊的雨具也别漏了……",
    "zyx_model": "doubao-seed-2-1-turbo-260628"
  }
}
```

- 说明：提示不直接点名凶手；模型失败时用确定性兜底（指向尚未找到的关键线索所在地点），并返回 `zyx_fallback: true`。
- 修改时间：2026-11-30 04:30:49

### POST /api/detective/accuse

- 请求参数（JSON）：`zyx_caseId`、`zyx_accusedId`、`zyx_foundClueIds`、`zyx_questionCount`、`zyx_hintCount`；示例：

```json
{
  "zyx_caseId": "zyx_det_1796012866755_mfe9nj",
  "zyx_accusedId": "s_gu",
  "zyx_foundClueIds": ["c1", "c2", "c4", "c5", "c8"],
  "zyx_questionCount": 1,
  "zyx_hintCount": 0
}
```

- 响应格式：

```json
{
  "code": 0,
  "msg": "指认正确，案件告破",
  "data": {
    "zyx_correct": true,
    "zyx_accusedName": "顾言",
    "zyx_culpritName": "顾言",
    "zyx_motive": "周明远拿到了残卷被掉包的鉴定报告……",
    "zyx_method": "21:10 顾言让陈默关闭四楼监控……",
    "zyx_explanation": "黄铜书立与办公室缺失的书具是一套……",
    "zyx_keyClues": [{ "zyx_title": "黄铜书立", "zyx_detail": "……" }],
    "zyx_foundKeyCount": 5,
    "zyx_totalKeyCount": 5,
    "zyx_questionCount": 1,
    "zyx_hintCount": 0,
    "zyx_score": 100,
    "zyx_rank": "S",
    "zyx_report": "雨夜的古籍室第七排书架边……",
    "zyx_model": "doubao-seed-2-1-turbo-260628"
  }
}
```

- 说明：对错由后端确定性判断（`accusedId === solution.culpritId`），AI 只负责写结案陈词，避免模型"判错案"；评分规则：指认正确 55 分 + 关键线索比例 25 分 + 提问次数奖励 10/5 分 + 提示次数奖励 10/5 分，错误指认最高 49 分；S≥90、A≥80、B≥65、C≥50、D<50。
- 实测：内置案件指认顾言 → `correct=true`、`score=80`、`rank=A`（找到 3 条线索、提问 1 次、提示 1 次）；AI 生成案件指认错误 → `correct=false`、`score=15`、`rank=D`。
- 修改时间：2026-11-30 04:30:49

### 029 别名

- `GET /api/029/detective/demo`：同 `/api/detective/demo`；已加入接口测试页 `test.html` 的 `zyx_interfaces` 列表，可直接点击查看案件公开档案。
- `POST /api/029/detective/accuse`：同 `/api/detective/accuse`；需要先拿到 `zyx_caseId` 与嫌疑人 id，未放入测试页的通用请求下拉（通用下拉只发送 `messages`）。
- 修改时间：2026-11-30 04:30:49

---

### AI 生成式界面工坊：`POST /api/genui/generate`

- 接口路径：`/api/genui/generate`（学号别名：`POST /api/029/genui/generate`）
- HTTP 方法：POST
- 请求参数（`application/json`）：

```json
{
  "zyx_need": "做一个奶茶店在线点单页面，包含招牌饮品卡片、点单表单和本周销量图表",
  "zyx_style": "清新",
  "zyx_schema": null
}
```

  - `zyx_need`：必填，中文需求描述，最长 300 字；
  - `zyx_style`：可选，视觉风格，取值为 清新 / 商务 / 活泼 / 简约；
  - `zyx_schema`：可选，上一版界面协议对象；传入即表示"在上一版基础上二次修改"。

- 响应格式（含 JSON 示例）：

```json
{
  "code": 0,
  "msg": "界面生成成功",
  "data": {
    "zyx_page_title": "清新奶茶在线点单",
    "zyx_page_desc": "轻乳茶底搭配新鲜水果，现点现做",
    "zyx_blocks": [
      { "zyx_type": "hero", "zyx_badge": "本周新品", "zyx_title": "……", "zyx_desc": "……" },
      { "zyx_type": "cards", "zyx_title": "招牌饮品", "zyx_items": [{ "zyx_title": "茉莉奶绿", "zyx_desc": "……", "zyx_tag": "热销", "zyx_price": "18 元" }] },
      { "zyx_type": "chart", "zyx_title": "本周饮品销量", "zyx_labels": ["茉莉奶绿", "黑糖珍珠奶茶"], "zyx_values": [186, 152] },
      { "zyx_type": "form", "zyx_title": "在线点单", "zyx_desc": "……", "zyx_submit": "提交订单", "zyx_fields": [{ "zyx_label": "顾客姓名", "zyx_name": "customer_name", "zyx_input": "text", "zyx_placeholder": "请输入姓名", "zyx_options": [], "zyx_required": true }] },
      { "zyx_type": "notice", "zyx_title": "温馨提示", "zyx_desc": "……" },
      { "zyx_type": "cta", "zyx_text": "立即下单", "zyx_desc": "下单后 15 分钟内出杯" }
    ],
    "zyx_block_count": 6,
    "zyx_model": "qwen/qwen3.8-flash-next",
    "zyx_raw_reply": "……"
  }
}
```

- 说明：模型只允许输出 8 种区块（hero / stats / cards / form / list / chart / notice / cta），后端做白名单过滤、数量上限（7 个区块、6 张卡片、8 个表单字段）与字段长度截断；失败的兼容返回 `code=1` 并附带 `zyx_raw_reply` 便于排查。
- 实测：请求奶茶店点单需求 → `code=0`，返回 6 个区块（hero、cards、chart、form、notice、cta）；前端 genui.html 渲染后表单可填写，提交后底部数据面板输出 JSON。
- 修改时间：2026-11-30 13:31:40

## POST /functions/v1/zyx-ai-proxy（Supabase Edge Function 云 AI 代理）

- HTTP 方法：POST（另有 OPTIONS 预检）
- 部署环境：Supabase 项目 xmmmtsegqgviqziagobu，函数名 zyx-ai-proxy
- 用途：GitHub Pages 等无本地 Node 后端的环境下，前端通过云函数调用大模型；大模型 Key 只存放在 Supabase Secrets，前端拿不到。
- 请求参数（JSON）：
  - `messages`：必填，消息数组，元素为 `{ role, content }`
  - `action`：可选，`tutor` / `catering` / `travel` / `vision` / `sentiment` / `chat`；命中白名单时由云函数注入对应 system 人设
  - `provider`：可选，`ark`（默认）/ `siliconflow` / `qiniu`
  - `jsonMode`：可选，布尔，true 时要求模型返回 JSON 对象
- 请求示例：

```json
{
  "action": "tutor",
  "provider": "ark",
  "messages": [
    { "role": "user", "content": "请解释 TCP 三次握手" }
  ]
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "云函数 AI 调用成功",
  "data": {
    "zyx_reply": "……",
    "zyx_model": "doubao-seed-2-1-turbo-260628",
    "zyx_usage": { "total_tokens": 202 },
    "zyx_action": "tutor",
    "zyx_provider": "ark"
  }
}
```

- 响应格式（失败）：`{ "code": 1, "msg": "云函数处理失败：...", "data": {} }`
- 认证：请求头需带 `apikey: <SUPABASE_ANON_KEY>` 与 `Authorization: Bearer <SUPABASE_ANON_KEY>`；云函数保持默认 `verify_jwt=true`。
- 实测：2026-12-04 部署后，`OPTIONS` 返回 200；`tutor + ark` 返回 `code=0` 并正确回答 TCP 三次握手；`chat + siliconflow` 返回 `code=0`。
- 修改时间：2026-12-04 09:03

## /functions/v1/zyx-ai-proxy 人设映射补充（2026-12-04）

- HTTP 方法：POST
- 变更内容：云函数 `zyx_PERSONAS` 新增 `service` 人设（在线客服）；前端映射调整如下：
  - `/api/chat`、`/api/ark_chat`、`/api/029/chat`、`/api/029/ark_chat` → `action=tutor`、`provider=ark`
  - `/api/service` → `action=service`、`provider=qiniu`
  - `/api/catering_chat` → `action=catering`、`provider=siliconflow`
- 说明：线上工具类接口（视频分析、错题复盘、生成式界面、语音识别、知识库上传/删除、侦探社）改由 `frontend/js/zyx_static_api.js` 内置演示响应，不经过云函数；通用聊天与图像识别继续走云函数。
- 请求示例：

```json
{
  "action": "service",
  "provider": "qiniu",
  "messages": [{ "role": "user", "content": "请用一句话介绍你自己" }]
}
```

- 响应示例：

```json
{
  "code": 0,
  "msg": "云函数 AI 调用成功",
  "data": {
    "zyx_reply": "我是一个专业、友好、耐心的在线客服助手……",
    "zyx_model": "qwen/qwen3.8-flash-next",
    "zyx_action": "service",
    "zyx_provider": "qiniu"
  }
}
```

- 实测：2026-12-04 09:20，`service + qiniu` 返回 `code=0`。
- 修改时间：2026-12-04 09:20
