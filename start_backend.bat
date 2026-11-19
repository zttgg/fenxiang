@echo off
REM 姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-19 | 大模型：Tencent Hunyuan Hy
chcp 65001 >nul
title zyx 后端服务 - 端口 8029

echo ============================================
echo  智享校园生活助手 - 后端服务
echo  姓名：赵雨欣  学号：24001011029
echo ============================================
echo.

cd /d "%~dp0backend"

if not exist "node_modules" (
  echo 首次运行，正在安装依赖...
  call npm config set registry https://registry.npmmirror.com
  call npm install
  echo.
)

netstat -ano | findstr ":8029" >nul
if %errorlevel% equ 0 (
  echo 端口 8029 已被占用，请先关闭已运行的后端服务。
  echo 若服务已在运行，浏览器可直接访问 http://localhost:8029/
  pause
  exit /b
)

echo 后端服务启动中，请保持此窗口打开...
echo 浏览器访问：http://localhost:8029/
echo 停止服务：按 Ctrl + C 或关闭本窗口
echo.

node app.js

echo.
echo 后端服务已停止。
pause
