/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  全项目统一的 JSON 响应工具。所有后端接口都必须用它回写，保证返回结构一致：
    { "code": 0, "msg": "提示信息", "data": {...} }

【答辩要点】
  - code = 0 表示成功，非 0 表示失败；前端只需判断 code 就能统一处理；
  - 如果不统一格式，有的接口返回字符串、有的返回裸对象，前端就要写一堆 if 分支。
*/
'use strict';

/**
 * 成功响应
 * @param {Object} zyx_res Express 响应对象
 * @param {Object} zyx_data 业务数据，默认空对象
 * @param {String} zyx_msg 提示信息，默认"操作成功"
 */
function zyx_success(zyx_res, zyx_data = {}, zyx_msg = '操作成功') {
  zyx_res.json({ code: 0, msg: zyx_msg, data: zyx_data });
}

/**
 * 失败响应
 * @param {Object} zyx_res Express 响应对象
 * @param {String} zyx_msg 错误信息
 * @param {Number} zyx_code 错误码，默认 1；HTTP 层错误也可传 400/500
 * @param {Object} zyx_data 附加数据，默认空对象
 */
function zyx_fail(zyx_res, zyx_msg = '操作失败', zyx_code = 1, zyx_data = {}) {
  zyx_res.json({ code: zyx_code, msg: zyx_msg, data: zyx_data });
}

module.exports = { zyx_success, zyx_fail };
