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

| 首页 · 左对齐双版本书架（白昼清爽） | 选书左滑聚焦 · 3×2 单元大视图（星夜护眼） |
| :---: | :---: |
| ![首页书架](docs/screenshots/shot1_home_desktop.png) | ![聚焦选单元](docs/screenshots/shot_dark_focus.png) |

| 看词选图答题与提示图辅助 | 通关三星评价与礼花结算 |
| :---: | :---: |
| ![答题画面](docs/screenshots/shot3_quiz_single_hint.png) | ![通关结算](docs/screenshots/shot5_result_settlement.png) |

| 错词本与听音巩固 | 云端同步与错词榜 |
| :---: | :---: |
| ![错词本](docs/screenshots/shot7_wrong_book.png) | ![云同步与错词榜](docs/screenshots/shot8_springboot_hub.png) |

---

## 快速启动

### 登录与运行环境

普通环境启动前，通过环境变量 `WORDTRAIL_JWT_SECRET` 注入独立生成并安全保存的随机密钥（至少 32 字节）。未设置或过短会拒绝启动。升级时请轮换旧密钥，所有客户端需要重新登录。MySQL 环境还需显式设置 `MYSQL_USER`、`MYSQL_PASSWORD` 并启用数据库 TLS。

仅在本机体验时，可在打包后从仓库根目录运行以下命令。演示模式使用内存 H2 和每次启动单独生成的密钥，重启会清空演示数据。不能与 `prod`、`mysql` 或持久化数据库混用。

```bash
java -jar backend/target/wordtrail-backend-1.0.0.jar --spring.profiles.active=demo
```

演示学生为 `xiaoman`，教师为 `teacher`，仅此模式下初始密码为 `123456`，可通过 `WORDTRAIL_DEMO_PASSWORD` 覆盖。普通环境不预置账号。使用「云同步 → 登录 / 注册 → 注册」新建学生账号，登录不会自动创建账号。

### 1. 从新克隆启动

安装 Node.js 22+、npm 和 JDK 17，设置 JAVA_HOME 并保证 java 在 PATH。首次运行需要访问 npm 和 Maven Central。仓库内含 Maven Wrapper，无需预装 Maven。请在仓库根目录选择一种方式运行。

```bash
# 本机演示，退出后数据失效
npm start -- --demo

# 普通模式，预先在环境中配置 WORDTRAIL_JWT_SECRET
npm start
```

Windows 可运行 `start-fullstack.bat --demo` 或配置好密钥后双击 `start-fullstack.bat`。脚本在缺少 Vite 时执行 npm ci，检查题库，运行后端测试并打包。端口 8088 和 5173 必须空闲。后端概览就绪后打开 http://127.0.0.1:5173 ，按 Ctrl+C 停止。普通模式默认数据目录为 `backend/data/`，从其他工作目录直接运行 JAR 会使用不同的相对路径。

### 2. 手动构建和测试

```bash
npm ci
npm test
npm run build
cd backend
sh mvnw -B package
java -jar target/wordtrail-backend-1.0.0.jar
```

如需单独验证一键启动，使用 `npm start -- --demo --check`，代理检查完成后自动退出。完成上述前后端打包后，在仓库根目录运行 `npm run test:fullstack`，在 jsdom 中用生产包注册、登录、答题、错词特训、上榜、抽卡并重启 Java 读回独立临时 H2 数据。

Windows 在 backend 目录用 `.\\mvnw.cmd -B package`。需要热更新时另开终端在仓库根目录运行 `npm run dev`。修改词库、图组或头像后先运行 `npm run catalog`，将生成的版本号和后端清单随代码一起发布。

### 数据与权限

- 访客可在本机练习。个人进度与错词接口需要有效登录，按当前用户 ID 访问。登录和注册分别使用 `POST /api/auth/login`、`POST /api/auth/register`。微信小程序使用已注册账号登录。
- 公开概览 `GET /api/stats/overview` 只返回错词聚合。教师与管理员可新增扩展词汇并导出公开排行榜前 100 条。学生和访客使用本地导出。完整概览 `GET /api/stats/admin` 及 Actuator 仅供管理员。普通环境的教师和管理员角色由维护者在可信管理流程中分配，注册请求不能指定角色。
- 升级前备份数据库。旧错词表首次启动会添加 `user_id` 并按当时已有的用户名回填，需有对应 DDL 权限。历史无主记录不会自动分配给以后注册的同名用户。旧密码通过验证后自动升级为加盐 PBKDF2，使用原共享演示口令的旧账号需由管理员在可信环境重置密码。
- 本地奖励、错词、排行榜和玩家资料按服务来源及账号分别保存。旧版未区分账号的 v1 存档保留在原设备上，不自动导入或上传。切换服务后请重新登录。
- 在根目录运行 `npm test` 执行前端与小程序模拟测试。后端使用 `cd backend && sh mvnw test`，默认使用独立内存 H2。需要验证 MySQL 时只连接专用空测试库，通过 `WORDTRAIL_TEST_URL`、`WORDTRAIL_TEST_DRIVER=com.mysql.cj.jdbc.Driver`、`WORDTRAIL_TEST_USER`、`WORDTRAIL_TEST_PASSWORD` 指定，勿指向已有业务库。可另设 WORDTRAIL_UPGRADE_TEST_URL、WORDTRAIL_MANUAL_TEST_URL 分别指向两个独立空库，以测试旧默认表和旧手工表的升级，未设置时升级测试使用内存 H2。
- 两种数据库都由 Flyway 负责 V1 至 V3 迁移，MySQL 建库脚本仅创建空库。旧库按版本 0 接管。升级前停止旧客户端写入并备份，MySQL DDL 可能部分提交，失败时从备份恢复。相同账号、英文和释义的重复记录合并次数，取最近一条状态。原图鉴异常值留在 legacy_collections，旧数字卡按从 1 开始的图鉴顺序映射。旧成绩保留在库中，未核验的记录不进入新云榜和导出。
- 登录后按服务端练习 ID 结算。在线开局后断网，结算、抽卡和错词操作会留在当前账号的设备队列，重连、登录或手动同步时重试。未获云端练习 ID 的账号练习只计本地成绩，游客仍可本机领奖抽卡。已登录用户抽卡仅在服务端确认后展示。前后端需配套升级，旧版余额快照和自报分数无法写入。
- 云榜以原始得分降序排列，同分时最新优先，显示满分作为参考。教师与管理员导出云榜前 100 名，其他用户仅导出对应本机记录。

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

使用 [Java systemd 单元](deploy/wordtrail.service) 和 [Nginx 同源站点](deploy/wordtrail.nginx.conf)。将 JAR 和 dist 放入 /opt/wordtrail/current，替换站点域名和证书路径，在仅管理员可读的 /etc/wordtrail/wordtrail.env 写入密钥和需要的数据库环境变量。使用 MySQL 时将服务参数改为 `--spring.profiles.active=prod,mysql`。先检查 nginx -t，再启动服务，验证 /api/stats/overview 返回 JSON。旧版 deploy/serve.go 仅作归档，默认 127.0.0.1:8090，不提供账号或结算服务。静态托管单独使用时只有本地功能。

1. **后端部署**：在服务器准备 JDK 17，上传 `backend/target/wordtrail-backend-1.0.0.jar` 并以 systemd 常驻运行（默认监听 `8088`，如需切换本地 MySQL 8，通过环境变量或 `application-mysql.yml` 配置即可）。
2. **前端部署**：执行 `npm run build`，将 `dist/` 托管到 Nginx（静态资源走 `try_files $uri /index.html`，将 `/api/` 反向代理到 `http://127.0.0.1:8088`）。
3. **跨端连接**　生产 Web 使用同源 HTTPS。Android 打包前用 `VITE_API_ORIGIN` 指定默认 HTTPS 服务，可选的其他可信来源写入 `VITE_ALLOWED_API_ORIGINS`（逗号分隔的完整 HTTPS 来源，不含路径）。跨域部署需将客户端来源加入后端 `WORDTRAIL_CORS_ORIGINS`，用逗号分隔，禁止通配符。
