/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
*/
'use strict';

const zyx_express = require('express');
const zyx_router = zyx_express.Router();
const zyx_databaseController = require('../controllers/zyx_database_controller');
const zyx_newsController = require('../controllers/zyx_news_controller');
const zyx_imageController = require('../controllers/zyx_image_controller');

zyx_router.get('/zyx_db_defaults', zyx_databaseController.zyx_getDbDefaults);
zyx_router.post('/zyx_db_connect', zyx_databaseController.zyx_connectDatabase);
zyx_router.get('/zyx_news_list', zyx_newsController.zyx_getNewsList);
zyx_router.get('/zyx_image_list', zyx_imageController.zyx_getImageList);
zyx_router.get('/zyx_gallery', zyx_imageController.zyx_getImageList);

module.exports = zyx_router;
