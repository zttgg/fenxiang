/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy

【文件职责】
  数据库连接层。已从本地 MySQL 迁移到 Supabase(PostgreSQL)。
  对外导出 createClient 生成的 Supabase 客户端，控制器直接用 .from().select() 等 API。
  凭据只从 backend/.env 读取，不写死在代码里。
*/
'use strict';

const { createClient } = require('@supabase/supabase-js');

const zyx_url = process.env.SUPABASE_URL || '';
const zyx_key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';

if (!zyx_url || !zyx_key) {
  console.warn('[zyx][db] 警告：SUPABASE_URL 或 SUPABASE_KEY 未配置，数据库接口将不可用');
}

const zyx_supabase = createClient(zyx_url, zyx_key, {
  auth: { persistSession: false, autoRefreshToken: false }
});

module.exports = zyx_supabase;
