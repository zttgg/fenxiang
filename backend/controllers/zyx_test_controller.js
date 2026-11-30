/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

function zyx_getApiInfo(zyx_req, zyx_res) {
  const zyx_host = `${zyx_req.protocol}://${zyx_req.get('host')}`;
  const zyx_base = `${zyx_host}/api/029`;
  const zyx_interfaces = [
    { zyx_name: '接口信息', zyx_method: 'GET', zyx_path: '/api/029/info', zyx_url: `${zyx_base}/info` },
    { zyx_name: '模型提供方', zyx_method: 'GET', zyx_path: '/api/029/llm_providers', zyx_url: `${zyx_base}/llm_providers` },
    { zyx_name: 'AI 聊天', zyx_method: 'POST', zyx_path: '/api/029/chat', zyx_url: `${zyx_base}/chat` },
    { zyx_name: '科技新闻', zyx_method: 'GET', zyx_path: '/api/029/news_list', zyx_url: `${zyx_base}/news_list` },
    { zyx_name: '图文列表', zyx_method: 'GET', zyx_path: '/api/029/gallery', zyx_url: `${zyx_base}/gallery` },
    { zyx_name: '知识库文档', zyx_method: 'GET', zyx_path: '/api/029/knowledge_list', zyx_url: `${zyx_base}/knowledge_list` },
    { zyx_name: '知识库上传', zyx_method: 'POST', zyx_path: '/api/029/knowledge_upload', zyx_url: `${zyx_base}/knowledge_upload` },
    { zyx_name: '知识库问答', zyx_method: 'POST', zyx_path: '/api/029/knowledge_chat', zyx_url: `${zyx_base}/knowledge_chat` },
    { zyx_name: '知识库删除', zyx_method: 'POST', zyx_path: '/api/029/knowledge_delete', zyx_url: `${zyx_base}/knowledge_delete` },
    { zyx_name: 'AI 流式输出', zyx_method: 'POST', zyx_path: '/api/029/llm_stream', zyx_url: `${zyx_base}/llm_stream` },
    { zyx_name: '评论情感分类', zyx_method: 'POST', zyx_path: '/api/029/sentiment', zyx_url: `${zyx_base}/sentiment` },
    { zyx_name: '课程答疑助教', zyx_method: 'POST', zyx_path: '/api/029/ark_chat', zyx_url: `${zyx_base}/ark_chat` },
    { zyx_name: 'AI 侦探社·示例案件', zyx_method: 'GET', zyx_path: '/api/029/detective/demo', zyx_url: `${zyx_base}/detective/demo` }
  ];

  zyx_response.zyx_success(zyx_res, {
    zyx_student_tail: '029',
    zyx_student_id: '24001011029',
    zyx_name: '赵雨欣',
    zyx_api_base: zyx_base,
    zyx_interfaces: zyx_interfaces
  }, '接口信息加载成功');
}

module.exports = { zyx_getApiInfo };
