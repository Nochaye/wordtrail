# 单词探险队 · Word Trail

> 面向小学 **一～四年级**（重点补齐 **一、二年级英语早教启蒙**）的跨平台看词选图英语学习应用。  
> 基于 **Vue 3 + Tailwind CSS v4 + Spring Boot 3** 全栈构建，支持 **Web 网页端 / Android 客户端（Capacitor）/ 微信小程序端** 多端账号与学习进度同步。

---

## 核心特色

- **补齐小学一、二年级早教空白**：覆盖《人教新起点英语》1～3 年级（6 册 36 单元）与《人教版 PEP》3～4 年级（4 册 24 单元）共 10 册课本词库，外加 6 大主题专项特训，零基础低段学生可直接「看图 + 听音」启蒙认词。
- **双主题护眼 Star-UI 界面**：支持浅灰白昼与暗夜星光双主题一键切换；首页采用「先全宽选书 → 确认后左滑收起聚焦 3×2 大单元网格」的两段式防分心交互。
- **看词选图与即时纠错**：单选/多选交替出题、Web Speech API 标准美式发音、基础难度「看提示图」辅助、答错自动收录进「智能绘本错词本」并支持一键特训重考。
- **星星奖励与 30 张绘本塔罗图鉴**：通关得黄星、满分得彩星，可前往星光塔罗抽卡屋抽取并收藏 30 张原创动物童话塔罗牌。
- **Spring Boot 3 后端与跨端同步**：内置 Spring Security + JWT 登录/注册、HikariCP 数据库连接池、H2 持久化本地库（可无缝切 MySQL 8）、AOP 操作审计与限流、Quartz 定时学情汇总、全站高频错词榜、多端云排行榜及 CSV 成绩单导出；断网或未启动后端时前端自动离线容灾兜底。

---

## 界面预览

| 首页 · 左对齐双版本书架（星夜护眼） | 选书左滑聚焦 · 3×2 单元大视图 |
| :---: | :---: |
| ![首页书架](docs/screenshots/shot1_home_desktop.png) | ![聚焦选单元](docs/screenshots/shot_dark_focus.png) |

| 看词选图答题与提示图辅助 | 通关三星评价与礼花结算 |
| :---: | :---: |
| ![答题画面](docs/screenshots/shot3_quiz_single_hint.png) | ![通关结算](docs/screenshots/shot5_result_settlement.png) |

| 智能绘本错词本与听音跟读 | 云端账号登录、跨端同步与高频错词榜 |
| :---: | :---: |
| ![智能错词本](docs/screenshots/shot7_wrong_book.png) | ![云同步与高频错词榜](docs/screenshots/shot8_springboot_hub.png) |

---

## 快速启动

### 1. 一键全栈启动（Windows 推荐）

双击仓库根目录的 `start-fullstack.bat`，自动同时拉起：
- **Spring Boot 3 后端**：`http://127.0.0.1:8088`
- **Vue 3 前端开发服**：`http://localhost:5173`（已配置 `/api` 代理至 `8088`）

### 2. 手动分别启动

**启动后端（需 JDK 17+）：**

```bash
cd backend
./mvnw spring-boot:run
# 或直接运行已打包的 JAR
java -jar target/wordtrail-backend-1.0.0.jar
```

**启动前端（需 Node.js 18+）：**

```bash
npm install
npm run dev      # 开发热更新（默认 http://localhost:5173）
npm run build    # 打包静态产物至 dist/
```

> 默认内置演示账号：`xiaoman` / `123456`（学生）、`teacher` / `123456`（教师），也可在「云同步」页面直接输入新用户名注册。

---

## 技术栈与项目结构

| 模块 | 技术选型 | 目录说明 |
| --- | --- | --- |
| **Web 前端** | Vue 3.5 + Vite 6 + Tailwind CSS v4 + Lucide | `src/`（组件、词库、双主题、离线兜底与 API 封装） |
| **Java 后端** | Spring Boot 3.2.5 + Security + JWT + HikariCP + AOP + Quartz | `backend/`（REST API、持久化、限流、审计与导出） |
| **Android 端** | Capacitor 8 原生封装 | `android/`（内置全量离线 SVG 绘本插画，可打 APK） |
| **微信小程序端** | 微信原生双线程适配骨架 | `miniprogram/`（复用同一套 Spring Boot REST API） |
| **部署配置** | Nginx / Linux systemd | `deploy/`（服务端运行脚本与服务配置模板） |

---

## 云端服务器部署说明

1. **后端部署**：在服务器准备 JDK 17，上传 `backend/target/wordtrail-backend-1.0.0.jar` 并以 systemd 常驻运行（默认监听 `8088`，如需切换本地 MySQL 8，通过环境变量或 `application-mysql.yml` 配置即可）。
2. **前端部署**：执行 `npm run build`，将 `dist/` 托管到 Nginx（静态资源走 `try_files $uri /index.html`，将 `/api/` 反向代理到 `http://127.0.0.1:8088`）。
3. **跨端连接**：网页同源部署后开箱即用；Android 客户端或独立前端可在「云同步 → 配置云端服务器地址」中填入 `https://你的域名` 或 `http://服务器IP:8088` 并持久化保存。
