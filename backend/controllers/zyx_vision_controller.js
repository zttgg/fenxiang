/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-23 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_response = require('../utils/zyx_response');

async function zyx_recognizeImage(zyx_req, zyx_res) {
  const zyx_image = zyx_req.body && zyx_req.body.image_base64;
  if (typeof zyx_image !== 'string' || !zyx_image.startsWith('data:image/')) {
    zyx_response.zyx_fail(zyx_res, '请上传有效图片', 400);
    return;
  }

  const zyx_apiKey = process.env.SILICONFLOW_API_KEY;
  if (!zyx_apiKey) {
    zyx_response.zyx_fail(zyx_res, '服务端未配置视觉模型密钥', 500);
    return;
  }

  const zyx_prompt = zyx_req.body.prompt || '请描述这张图片的内容，并尽量识别出图中的文字。';
  const zyx_baseUrl = (process.env.SILICONFLOW_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, '');
  const zyx_model = process.env.SILICONFLOW_VISION_MODEL || 'Qwen/Qwen3-VL-32B-Instruct';

  try {
    const zyx_upstream = await fetch(`${zyx_baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${zyx_apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: zyx_model,
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: zyx_prompt },
            { type: 'image_url', image_url: { url: zyx_image } }
          ]
        }],
        max_tokens: 1024,
        stream: false
      })
    });

    const zyx_data = await zyx_upstream.json();
    if (!zyx_upstream.ok) {
      const zyx_errorMsg = zyx_data.error && zyx_data.error.message ? zyx_data.error.message : `HTTP ${zyx_upstream.status}`;
      console.error('[zyx] 图像识别失败：', zyx_errorMsg);
      zyx_response.zyx_fail(zyx_res, `图像识别失败：${zyx_errorMsg}`, 1);
      return;
    }

    const zyx_choice = zyx_data.choices && zyx_data.choices[0];
    zyx_response.zyx_success(zyx_res, {
      zyx_reply: (zyx_choice && zyx_choice.message && zyx_choice.message.content) || '',
      zyx_model: zyx_model,
      zyx_raw: zyx_data
    }, '图像识别成功');
  } catch (zyx_error) {
    console.error('[zyx] 图像识别异常：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `图像识别异常：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_recognizeImage };
