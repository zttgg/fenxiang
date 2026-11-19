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
