/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

require('dotenv').config();

const zyx_express = require('express');
const zyx_cors = require('cors');
const zyx_path = require('path');
const zyx_routes = require('./routes/zyx_routes');

const zyx_app = zyx_express();
const zyx_port = 8029;
const zyx_frontendDir = zyx_path.join(__dirname, '..', 'frontend');

zyx_app.use(zyx_cors());
zyx_app.use(zyx_express.json({ limit: '8mb' }));
zyx_app.use(zyx_express.urlencoded({ extended: true, limit: '8mb' }));
zyx_app.use(zyx_express.static(zyx_frontendDir));
zyx_app.use('/api', zyx_routes);

zyx_app.listen(zyx_port, () => {
  console.log(`zyx 后端服务已启动：http://localhost:${zyx_port}`);
});
