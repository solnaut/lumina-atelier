@echo off
chcp 65001 >nul
pushd "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo 未找到 Node.js。将 Node.js 加入 PATH 后重试。
  popd
  pause
  exit /b 1
)
node "%~dp0serve.mjs"
if errorlevel 1 pause
popd
