/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_pool = require('../models/zyx_db');
const zyx_response = require('../utils/zyx_response');

async function zyx_getNewsList(zyx_req, zyx_res) {
  try {
    const zyx_sql = "SELECT zyx_id, zyx_title, zyx_summary, zyx_source, zyx_category, DATE_FORMAT(zyx_published_at, '%Y-%m-%d') AS zyx_published_at, zyx_url FROM zyx_tech_news ORDER BY zyx_published_at DESC, zyx_id DESC";
    const zyx_result = await zyx_pool.query(zyx_sql);
    const zyx_rows = zyx_result[0];
    zyx_response.zyx_success(zyx_res, {
      zyx_list: zyx_rows,
      zyx_total: zyx_rows.length
    }, '科技新闻列表加载成功');
  } catch (zyx_error) {
    console.error('[zyx] 科技新闻列表查询失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, '科技新闻列表查询失败：' + zyx_error.message, 1);
  }
}

module.exports = { zyx_getNewsList };
