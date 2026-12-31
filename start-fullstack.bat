@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer. & pause & exit /b 1)
node scripts\start-fullstack.mjs %*
if errorlevel 1 (pause & exit /b 1)
