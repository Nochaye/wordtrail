@echo off
chcp 65001 >nul
echo ========================================================
echo   单词探险队 Word Trail - Spring Boot 3 + Vue 3 本地联调启动
echo ========================================================

if exist "C:\Users\123\.jdks\graalvm-jdk-17.0.12\bin\java.exe" (
  set "JAVA_HOME=C:\Users\123\.jdks\graalvm-jdk-17.0.12"
  set "PATH=%JAVA_HOME%\bin;%PATH%"
)

echo [1/2] 正在后台启动 Spring Boot 3 高性能后端 (http://127.0.0.1:8088) ...
start "WordTrail-SpringBoot" cmd /k "cd /d %~dp0backend && java -Dfile.encoding=UTF-8 -jar target\wordtrail-backend-1.0.0.jar"

timeout /t 4 >nul
echo [2/2] 正在启动 Vue 3 前端开发预览服务 ...
npm run dev
