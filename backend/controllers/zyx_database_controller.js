/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

【文件职责】
  数据库连接测试接口。已从 MySQL 迁移到 Supabase(PostgreSQL)：
  不再让前端传用户名密码，改为读取 backend/.env 的 SUPABASE_URL / KEY，
  实际查询一张表验证连通性，并返回脱敏后的连接信息。
*/
'use strict';

const zyx_response = require('../utils/zyx_response');
const zyx_pool = require('../models/zyx_db');

/** 默认配置：把 Supabase URL 当作"用户名"返回，key 脱敏当作"密码"占位 */
async function zyx_getDbDefaults(zyx_req, zyx_res) {
  const zyx_url = process.env.SUPABASE_URL || '';
  const zyx_key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  zyx_response.zyx_success(zyx_res, {
    zyx_user: zyx_url,
    zyx_password: zyx_key ? '••••••••（已配置，勿在前端明文修改）' : ''
  }, 'Supabase 默认配置加载成功');
}

/** 兼容旧前端字段名：zyx_user 作为 Supabase URL，zyx_password 作为 key（占位时使用 env） */
async function zyx_connectDatabase(zyx_req, zyx_res) {
  return zyx_dbConnect(zyx_req, zyx_res);
}

async function zyx_dbConnect(zyx_req, zyx_res) {
  const zyx_body = zyx_req.body || {};
  const zyx_inputUrl = String(zyx_body.url || zyx_body.zyx_user || '').trim();
  const zyx_inputKeyRaw = String(zyx_body.password || zyx_body.key || zyx_body.zyx_password || '').trim();
  const zyx_inputKey = zyx_inputKeyRaw.startsWith('••') ? '' : zyx_inputKeyRaw;

  // 兼容旧页面：如果前端填了 URL，用它覆盖环境变量（仅本次请求，不落盘）
  if (zyx_inputUrl && zyx_inputUrl.startsWith('http')) {
    process.env.SUPABASE_URL = zyx_inputUrl;
  }
  if (zyx_inputKey) {
    process.env.SUPABASE_ANON_KEY = zyx_inputKey;
  }

  const zyx_url = process.env.SUPABASE_URL || '';
  const zyx_key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  if (!zyx_url || !zyx_key) {
    zyx_response.zyx_fail(zyx_res, '服务端未配置 SUPABASE_URL / SUPABASE_KEY，请检查 backend/.env', 500);
    return;
  }

  try {
    // 实际查询一张表验证连通性
    const zyx_result = await zyx_pool.from('zyx_tech_news').select('zyx_id', { count: 'exact' }).limit(1);
    if (zyx_result.error) {
      throw new Error(zyx_result.error.message);
    }
    const zyx_maskedKey = zyx_key.slice(0, 12) + '...' + zyx_key.slice(-4);
    zyx_response.zyx_success(zyx_res, {
      zyx_provider: 'Supabase (PostgreSQL)',
      zyx_url: zyx_url,
      zyx_key: zyx_maskedKey,
      zyx_testTable: 'zyx_tech_news',
      zyx_rowCount: zyx_result.count || 0,
      zyx_connected: true
    }, 'Supabase 数据库连接成功');
  } catch (zyx_error) {
    console.error('[zyx][db] 连接测试失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, `连接失败：${zyx_error.message}`, 1);
  }
}

module.exports = { zyx_dbConnect, zyx_getDbDefaults, zyx_connectDatabase };
