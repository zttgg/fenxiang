/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

function zyx_success(zyx_res, zyx_data = {}, zyx_msg = '操作成功') {
  zyx_res.json({ code: 0, msg: zyx_msg, data: zyx_data });
}

function zyx_fail(zyx_res, zyx_msg = '操作失败', zyx_code = 1, zyx_data = {}) {
  zyx_res.json({ code: zyx_code, msg: zyx_msg, data: zyx_data });
}

module.exports = { zyx_success, zyx_fail };
