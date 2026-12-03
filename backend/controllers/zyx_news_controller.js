/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_pool = require('../models/zyx_db');
const zyx_response = require('../utils/zyx_response');

async function zyx_getNewsList(zyx_req, zyx_res) {
  try {
    const { data: zyx_rows, error: zyx_error } = await zyx_pool
      .from('zyx_tech_news')
      .select('zyx_id, zyx_title, zyx_summary, zyx_source, zyx_category, zyx_published_at, zyx_url')
      .order('zyx_published_at', { ascending: false })
      .order('zyx_id', { ascending: false });
    if (zyx_error) {
      throw new Error(zyx_error.message);
    }
    const zyx_list = (zyx_rows || []).map(function zyx_mapOne(zyx_row) {
      return { ...zyx_row, zyx_published_at: String(zyx_row.zyx_published_at || '').slice(0, 10) };
    });
    zyx_response.zyx_success(zyx_res, {
      zyx_list: zyx_list,
      zyx_total: zyx_list.length
    }, '科技新闻列表加载成功');
  } catch (zyx_error) {
    console.error('[zyx] 科技新闻列表查询失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, '科技新闻列表查询失败：' + zyx_error.message, 1);
  }
}

module.exports = { zyx_getNewsList };
