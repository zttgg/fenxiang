姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

# Supabase Edge Functions 部署说明（让 GitHub Pages 上的 AI 功能真正在线可用）

## 一、这套方案解决了什么问题

原来 GitHub Pages 上只能展示静态页面，AI 功能会显示"需要本地启动后端"。
现在新增了一个 Supabase 云函数 `zyx-ai-proxy`，把大模型调用搬到云端：

    网页(GitHub Pages) → Supabase 云函数 → 大模型(豆包/硅基流动/七牛) → 网页

这样**不用本地后端**，线上就能真调 AI。而且：
- 大模型 Key 只存在 Supabase Secrets，前端代码里没有，安全；
- 人设写在云函数白名单里，前端改不了；
- 云函数没部署也没关系：前端会自动回退到内置演示数据，页面不会报错。

## 二、部署步骤（全程在 Supabase 网页操作，不用装任何工具）

### 第 1 步：配置 Secrets（放大模型 Key）

1. 打开 https://supabase.com/dashboard/project/xmmmtsegqgviqziagobu/settings/functions
2. 找到 **Secrets** 区域，点 **Add new secret**，逐个添加下面这些（从 `backend/.env` 里复制真实值）：

   | Secret 名称 | 值来自 .env | 说明 |
   |---|---|---|
   | `ARK_API_KEY` | ARK_API_KEY | 火山方舟豆包 Key（主讲人设用） |
   | `ARK_BASE_URL` | ARK_BASE_URL | 一般是 https://ark.cn-beijing.volces.com/api/v3 |
   | `ARK_EP_ID` | ARK_EP_ID | 方舟接入点 ID（模型名） |
   | `SILICONFLOW_API_KEY` | SILICONFLOW_API_KEY | 硅基流动 Key（客服/图像识别用） |
   | `SILICONFLOW_BASE_URL` | SILICONFLOW_BASE_URL | 一般是 https://api.siliconflow.cn/v1 |
   | `SILICONFLOW_MODEL` | SILICONFLOW_MODEL | 硅基流动模型名 |
   | `QINIU_API_KEY` | QINIU_API_KEY | 七牛云 Key（语音/生成式界面用） |
   | `QINIU_BASE_URL` | QINIU_BASE_URL | 七牛接口地址 |
   | `QINIU_MODEL` | QINIU_MODEL | 七牛模型名 |

   注意：Secret 名称必须和表格里完全一致（大写+下划线）。

### 第 2 步：创建云函数

1. 打开 https://supabase.com/dashboard/project/xmmmtsegqgviqziagobu/functions
2. 点 **Create a new function**（或 "New function"）
3. 函数名称填：`zyx-ai-proxy`（必须完全一致，前端写死了这个地址）
4. 编辑器里会有一个默认的 `index.ts`，**把里面全部内容删掉**
5. 打开项目文件 `supabase/functions/zyx-ai-proxy/index.ts`，**全选复制**，粘贴到网页编辑器里
6. 点 **Deploy** 部署

### 第 3 步：验证部署成功

部署完成后，Supabase 会显示函数状态为 Active，函数地址是：

    https://xmmmtsegqgviqziagobu.supabase.co/functions/v1/zyx-ai-proxy

前端 `js/zyx_static_api.js` 里已经写好了这个地址，不用改。

### 第 4 步：在线体验

刷新 https://zttgg.github.io/fenxiang/frontend/index.html ，点进任意 AI 页面发消息。
打开浏览器 F12 控制台：
- 看到 `[zyx][edge] 云函数响应：` 说明真 AI 调用成功；
- 看到 `[zyx][edge] 云函数不可用，回退演示数据：` 说明函数没部署或 Key 没配，此时显示的是内置演示回答。

## 三、常见坑

1. **函数 404**：函数名必须是 `zyx-ai-proxy`，多一个字少一个字都不行。
2. **401 未授权**：Supabase 新项目默认云函数需要 JWT。如果报 401，去函数设置里关闭 "Verify JWT"，或确认前端带了 anon key（本方案已带）。
3. **Key 未配置报错**：云函数返回"未配置 xxx 的 API Key"，说明第 1 步的 Secret 没加或名字拼错。
4. **CORS 报错**：云函数代码里已经加了 `Access-Control-Allow-Origin: *`，正常不会有跨域问题。
5. **改了 Secret 要重新部署**：添加 Secret 后建议重新 Deploy 一次函数，确保生效。

## 四、答辩怎么讲

- "线上版本用 Supabase Edge Functions 做云端后端，浏览器不接触任何 API Key，符合前后端分离与安全规范。"
- "人设写在云函数白名单里，前端只能选 action 不能改 prompt，防止提示词注入。"
- "本地 8029 的 Express 后端和云端 Edge Function 是同一套业务逻辑的两种部署形态，数据都在 Supabase，代码可互相迁移。"
- "云函数未部署时前端自动降级为演示数据，保证答辩现场网络异常也能展示。"

## 五、2026-12-04 实际部署记录（Supabase CLI）

- 项目：zhaoyuxin Project（ref：`xmmmtsegqgviqziagobu`）
- 云函数：`zyx-ai-proxy`，已部署成功
- 部署命令（`--use-api` 表示服务端打包，无需本机 Docker）：

```bash
npx supabase functions deploy zyx-ai-proxy \
  --remote=xmmmtsegqgviqziagobu --use-api --yes
```

- Secrets 写入（共 12 个，值从 `backend/.env` 读取，未回显、未入库）：
  `ARK_API_KEY`、`ARK_BASE_URL`、`ARK_EP_ID`、
  `SILICONFLOW_API_KEY`、`SILICONFLOW_BASE_URL`、`SILICONFLOW_MODEL`、`SILICONFLOW_VISION_MODEL`、`SILICONFLOW_ASR_MODEL`、
  `QINIU_API_KEY`、`QINIU_BASE_URL`、`QINIU_MODEL`、`QINIU_ASR_MODEL`
- 写入命令：

```bash
npx supabase secrets set --env-file <过滤后的 .env> \
  --remote=xmmmtsegqgviqziagobu --yes
```

- 验证结果（2026-12-04 09:00 左右）：
  - `OPTIONS /functions/v1/zyx-ai-proxy` → HTTP 200
  - `POST` `action=tutor`、`provider=ark` → `code:0`，模型 `doubao-seed-2-1-turbo-260628`，正确回答 TCP 三次握手
  - `POST` `action=chat`、`provider=siliconflow` → `code:0`，模型 `deepseek-ai/DeepSeek-V4-Flash`
- 权限坑：Scoped Access Token 必须同时具备 `edge_functions_write` 与 `edge_functions_secrets_write`，否则 CLI 返回 403；只勾 Project / Database 不够。
- 认证坑：云函数默认 `verify_jwt=true`，前端携带项目 anon key（JWT）即可通过，无需 `--no-verify-jwt`。
- 排查提示：在 Windows Git Bash 里用 curl 直接传中文字面量可能被终端编码破坏，模型会误报「乱码」；用 Unicode 转义或浏览器实测更可靠。

## 六、2026-12-04 第二轮线上修复

1. 云函数新增 `service` 人设，并把 `/api/chat`、`/api/ark_chat` 映射为 `tutor`，`/api/service` 映射为 `service + qiniu`；已重新部署并实测 `service + qiniu` 返回 `code=0`。
2. 前端 `zyx_static_api.js` 调整路由：
   - 通用聊天、图像识别 → Supabase 云函数（失败回退演示）；
   - 视频分析、错题复盘、生成式界面、语音识别、知识库上传/删除、侦探社 → 内置演示，不经过云函数。
3. 补齐静态演示数据与结构：侦探社完整案件（4 嫌疑人 / 6 地点 / 8 线索）、生成式界面 6 个合法区块、情感分析结构化字段、接口测试页 13 个接口、模型列表 `zyx_model`、自动字幕 `zyx_slice`、知识库上传/删除提示、流式聊天 SSE、视频导出明确错误提示。
4. 修复 16 个 HTML 里的字面量 `` `n `` 转义残留；线上提示条与 8029 错误文案改为按环境显示。
5. 验证：`node --check` 通过；Node 模拟 github.io 环境覆盖 20+ 接口断言全部通过；云函数重新部署成功。
