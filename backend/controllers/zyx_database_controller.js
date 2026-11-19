/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_mysql = require('mysql2/promise');
const zyx_response = require('../utils/zyx_response');

function zyx_formatDbError(zyx_error) {
  if (zyx_error.code === 'ECONNREFUSED') {
    return '无法连接到 MySQL 服务，请确认服务已启动且端口为 3306';
  }
  if (zyx_error.code === 'ER_ACCESS_DENIED_ERROR') {
    return '用户名或密码错误，请检查后重试';
  }
  if (zyx_error.code === 'ENOTFOUND' || zyx_error.code === 'EHOSTUNREACH') {
    return '找不到数据库主机，请检查 DB_HOST 配置';
  }
  return `数据库连接失败：${zyx_error.message}`;
}

function zyx_getDbDefaults(zyx_req, zyx_res) {
  zyx_response.zyx_success(zyx_res, {
    zyx_user: process.env.DB_USER || '',
    zyx_password: process.env.DB_PASSWORD || ''
  }, '默认配置加载成功');
}

async function zyx_connectDatabase(zyx_req, zyx_res) {
  const zyx_user = (zyx_req.body && zyx_req.body.zyx_user) || '';
  const zyx_password = (zyx_req.body && zyx_req.body.zyx_password) || '';

  if (!zyx_user || !zyx_password) {
    zyx_response.zyx_fail(zyx_res, '用户名和密码不能为空', 400);
    return;
  }

  let zyx_connection = null;
  try {
    zyx_connection = await zyx_mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: zyx_user,
      password: zyx_password
    });
    await zyx_connection.query('SELECT 1 AS zyx_result');
    zyx_response.zyx_success(zyx_res, {
      zyx_user: zyx_user,
      zyx_host: process.env.DB_HOST || 'localhost'
    }, '数据库连接成功');
  } catch (zyx_error) {
    console.error('[zyx] 数据库连接失败：', zyx_error.message);
    zyx_response.zyx_fail(zyx_res, zyx_formatDbError(zyx_error), 1);
  } finally {
    if (zyx_connection) {
      try {
        await zyx_connection.end();
      } catch (zyx_error) {
        console.error('[zyx] 关闭数据库连接失败：', zyx_error.message);
      }
    }
  }
}

module.exports = { zyx_getDbDefaults, zyx_connectDatabase };
