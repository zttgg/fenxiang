/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-12-03 | 大模型：Tencent Hunyuan Hy
Supabase 迁移后：建表与测试数据统一在 zyx_supabase_init.sql，本脚本改为连通性检查。
*/
'use strict';
const zyx_path = require('path');
require('dotenv').config({ path: zyx_path.join(__dirname, '..', '.env') });
const zyx_sb = require('../models/zyx_db');

(async function zyx_checkKnowledgeTable() {
  const zyx_result = await zyx_sb.from('zyx_knowledge_chunk').select('zyx_id', { count: 'exact' }).limit(1);
  if (zyx_result.error) {
    console.error('[zyx] zyx_knowledge_chunk 不可用：', zyx_result.error.message);
    console.log('请先在 Supabase SQL Editor 执行 backend/scripts/zyx_supabase_init.sql');
    process.exit(1);
  }
  console.log(`[zyx] zyx_knowledge_chunk 已就绪，共 ${zyx_result.count} 条记录`);
})();
