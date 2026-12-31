# Wordtrail 全栈代码审查

**审查日期** 2026-12-31　·　**分支** `main`　·　**基线** `e35029a05844a5fda378c1ffc33d0074efe44545`　·　**范围** 本地仓库与隔离构建

[系统架构与接口](#architecture) · [P0](#p0) · [P1](#p1) · [P2](#p2) · [验证记录](#verification) · [后续任务](#backlog)

## 1. 结论与发布建议

**可以演示离线学习闭环。接入真实学生或开放公网前，应先修复身份隔离、注册和同步。** 最直接的故障是新用户首次注册返回 500，数据却已入库。前端把这次失败当作离线登录。随后用户做题时，错词请求仍会发往服务端，而服务端在缺少身份时会选择固定的演示学生。这三段逻辑组合起来，能让一次普通的注册失败影响另一份学情记录。

| 优先级 | 首先处理什么 | 依据 |
| --- | --- | --- |
| P0 公开使用前 | 个人数据授权与后台权限、凭证配置、换号与切服、首次注册 | R01–R05。涉及跨账号读写、凭证边界及默认环境主流程故障 |
| P1 下一轮迭代 | 奖励并发与离线补传、错词语义、出题、可信成绩、数据库迁移、榜单、导出与可复现部署 | R06–R14。已经复现数据丢失、错误合并、重复配图与头像截断 |
| P2 随后治理 | 读写性能、日志与周报、端侧完成度、代码结构和旧服务 | R15–R19。先定契约和指标，再决定是否保留额外设施 |

**可保留的基础**　Vue 已分离组题、答题交互、结果展示和奖励计算，课本与图片可脱离后端使用。Java 的主要业务 SQL 采用参数绑定。临时环境里可以跑通存量账号登录、单设备同步、错词再犯、榜单读写、CSV 导出和定时汇总。求职展示可以用一条可重复的学习流程说明断网、换号和多设备并发时如何保护数据。

**证据说明**　“实测”来自本次构建、真实本地进程或直接运行仓库模块。“模拟”使用内存存储、模拟响应或页面桩。“静态”来自源码、配置和提交记录，用条件描述未实际触发的后果。严重程度评估影响，优先级安排处理顺序。未对公网、现有学生数据库或真实账号做探测。以下文件链接以本报告所在目录为基准，行号对应上述提交。

<a id="architecture"></a>

## 2. 从历史与代码还原系统

检查了 40 条提交、1,481 个跟踪文件的目录分布、[README](../README.md)、[源码导读](source-reading-progress.md)、11 月至 12 月工作记录、[12 月 19 日报告](../工作报告/2026-12-19_单词探险队工作报告.md)，并沿 `src/`、`backend/`、`android/`、`miniprogram/`、`deploy/` 核对调用。`public/` 有 660 个受版本控制的文件，另有 663 个 `dist/` 产物。原有未跟踪的会话导入目录未纳入审查。

| 历史节点 | 当前代码能证明的范围 |
| --- | --- |
| `b4beaf9`、`9bdedf3` | 重建 Vue 前端，随后用 Capacitor 封装同一套 Web 资源。Android 没有独立答题引擎 |
| `54caa31` → `56ef3a7` | 保留 Go 静态服务与 JSON 榜单，随后加入 Spring Boot、错词本与小程序。两套服务各有数据源 |
| `7d42c64`、`16bb401` | 当前默认连接池为 HikariCP，前端有双主题和云同步页 |
| `385ea41` 至 `de65f99`、`e35029a` | 近期提交集中于移动布局、弹窗、导航、回首页及文档。历史截图和人工检查未覆盖下述跨端契约 |

[12 月 2 日的设计记录](2026-12-02-work-summary.md#L49-L63)曾规划服务端校验分数、发星、扣星和抽卡。当前实现将这些计算放在客户端，后端保存快照。该记录用于解释设计演变，未将草案中所有未落地的功能判作缺陷。

### 2.1 运行架构与边界

```mermaid
flowchart TB
  subgraph client["学习端"]
    Web["浏览器"] --> App["Vue App.vue · screen 状态机"]
    Android["Android Capacitor · dist"] --> App
    Bank["src/data + public 本地资源"] --> Round["makeRound · QuizBoard"]
    App --> Round
    Round --> Finish["handleFinish · 本地结算"]
    Finish --> Store["奖励、图鉴、错词、玩家资料和本地榜"]
    Draw["GachaView · 本地抽卡"] --> Store
    Store <--> LS[("localStorage")]
    Finish --> Result["ResultCard · 用户选择是否上榜"]
    Result --> Rank["leaderboard.js · 独立 fetch"]
    Result --> Store
    Store <--> Cloud["cloudApi.js · 会话和同步"]
    Cloud <--> LS
    Mini["微信原生单页 · wx.request"] <--> WX[("微信存储 · token")]
  end
  Cloud --> Entry["同源 /api 或自定义地址"]
  Rank --> Entry
  Entry --> Spring["Spring Boot 3.2.5 · 默认 8088"]
  Mini -->|"固定回环地址"| Spring
  subgraph server["Java 服务"]
    Spring --> Filter["Security + JWT 过滤器 · 当前全部放行"]
    Filter --> Ctrl["6 个 REST 控制器"]
    Ctrl --> Service["登录、快照、错词、榜单、统计服务"]
    Ctrl -->|"自定义词库直接读写"| JDBC["JdbcTemplate · HikariCP"]
    Ctrl -.-> AOP["注解审计 · 仅排行榜提交限流"]
    AOP --> JDBC
    Service --> JDBC
    JDBC <--> SQL[("默认 H2 文件库 / 可选 MySQL")]
    Service -->|"榜单写缓存，查询仍走 SQL"| Mem[("进程内集合 / 可选 Redis")]
    Job["Quartz 内存触发器"] --> JDBC
    Job --> Mail["汇总邮件 · 默认仅日志"]
  end
  Entry -.->|"若部署旧服务，仅支持榜单 API"| Go["deploy/serve.go · 静态文件 + 8088"]
  Go <--> JSON[("独立 leaderboard.json")]
```

Web 开发时 [`vite.config.js:5–19`](../vite.config.js#L5-L19) 把 `/api` 代理到 8088，生产同源反代仅在 [`README.md:79–81`](../README.md#L79-L81) 描述。[`capacitor.config.json:2–4`](../capacitor.config.json#L2-L4) 以 `dist` 为资源目录，原生端 URL 取自用户设置、`VITE_API_ORIGIN` 或默认回环地址。[`src/utils/cloudApi.js:9–60`](../src/utils/cloudApi.js#L9-L60)、[`miniprogram/utils/request.js:1–21`](../miniprogram/utils/request.js#L1-L21)。图中两条 8088 路径是独立部署选项。仓库不足以证明线上实际使用哪一条。

### 2.2 一次答题怎样进入数据库

1. [`src/main.js:1–6`](../src/main.js#L1-L6) 挂载 Vue。[`src/data/index.js:8–34`](../src/data/index.js#L8-L34) 按册组织题库、按英文拼写去重生成整册池。[`src/App.vue:118–149`](../src/App.vue#L118-L149) 调 [`src/utils/quiz.js:17–52`](../src/utils/quiz.js#L17-L52)，单元覆盖全部条目，整册和专项通常抽 8 题。
2. [`src/components/QuizBoard.vue:75–129`](../src/components/QuizBoard.vue#L75-L129) 计算每题 10 分，多选部分正确最高 5 分且仍记为错词。结束时只上报总分、满分、题数和错词字符串。[`src/utils/storage.js:43–83`](../src/utils/storage.js#L43-L83) 发放黄星、满分彩星，并在抽卡时扣星。
3. 结果先写本地。错词批量请求立即发出，登录态奖励变更由 [`src/App.vue:151–163`](../src/App.vue#L151-L163) 延迟 450 ms 推送。登录时先保存会话，再异步拉取两份数据。手动同步则先推奖励、再拉奖励和错词，见 [`src/components/CloudHubView.vue:190–204`](../src/components/CloudHubView.vue#L190-L204)。
4. [`src/components/ResultCard.vue:167–188`](../src/components/ResultCard.vue#L167-L188) 让用户单独选择本地榜或云端榜。**完成答题不等于产生一条云榜记录**。数据库没有每次练习或逐题答案表，榜单条数无法代表全部练习次数。

### 2.3 REST 契约与调用者

下表均以 `/api` 为前缀。共 6 个控制器、12 个方法。请求体主要为 `Map<String,Object>`，当前权限策略详见 R01、R02。

| 接口 | 入参和响应要点 | 客户端及服务端入口 |
| --- | --- | --- |
| `POST /auth/login` | 用户名、口令、可选昵称/班级/平台。找不到用户就注册，返回 `token,user` | Web、Android、小程序快捷登录。[`AuthController.java:22–26`](../backend/src/main/java/com/wordtrail/controller/AuthController.java#L22-L26) |
| `GET /sync/state`、`POST /sync/state` | 两种星星、`collection`、平台及更新时间。POST 整份替换 | Vue 双向，小程序页面只拉取。[`StudySyncController.java:27–56`](../backend/src/main/java/com/wordtrail/controller/StudySyncController.java#L27-L56) |
| `GET /wrong-words`、`POST /wrong-words/batch`、`POST /wrong-words/master` | 列表、`words[]` 逐条计数、按词或 ID 标记。返回 `items`，标记另有 `success` | Vue 全部使用，小程序只查和标记。[`WrongWordController.java:28–66`](../backend/src/main/java/com/wordtrail/controller/WrongWordController.java#L28-L66) |
| `GET /leaderboard`、`POST /leaderboard` | 可按平台过滤，最高 100 条。提交昵称、头像、关卡、难度、分数、满分、平台，返回 `entry,entries` | Vue 独立请求，小程序只读前 10。[`LeaderboardController.java:26–39`](../backend/src/main/java/com/wordtrail/controller/LeaderboardController.java#L26-L39) |
| `GET /stats/overview`、`GET /stats/export` | 概览含全站计数、错词、审计和运行信息。导出为带 BOM 的 CSV | Vue 云同步页。[`StatsController.java:30–45`](../backend/src/main/java/com/wordtrail/controller/StatsController.java#L30-L45) |
| `GET /custom-words`、`POST /custom-words` | 返回全部词，新增后仍返回全表。空词直接跳过写入 | [`CustomWordController.java:28–66`](../backend/src/main/java/com/wordtrail/controller/CustomWordController.java#L28-L66) 直接访问 JDBC。当前学习端没有调用，新增词不会进入题库 |

### 2.4 表结构与实际约束

| 默认初始化表 | 键、引用和用途 | 约束缺口 |
| --- | --- | --- |
| [`schema.sql:1–11`](../backend/src/main/resources/schema.sql#L1-L11) · `sys_user` | `id` 主键，`username` 唯一。昵称、角色、班级、最后平台 | 账号身份在其他表里混用数值 ID、用户名和展示名 |
| [`schema.sql:13–20`](../backend/src/main/resources/schema.sql#L13-L20) · `user_study_sync` | `user_id` 主键，每人至多一份余额和 `tarot_json` | 默认脚本未加外键，无版本、事件标识或操作流水 |
| [`schema.sql:22–34`](../backend/src/main/resources/schema.sql#L22-L34) · `game_leaderboard` | `entry_code` 唯一，保存展示快照 | 无用户或练习关联，无提交幂等约束，默认无排名索引 |
| [`schema.sql:36–46`](../backend/src/main/resources/schema.sql#L36-L46) · `user_wrong_word` | 独立主键，按用户名和单词查询，累计次数和掌握状态 | 默认没有用户与词条联合唯一性，缺少稳定词义 ID |
| [`schema.sql:48–57`](../backend/src/main/resources/schema.sql#L48-L57) · `edu_custom_word` | 年级、书、单元、词义、创建者字符串 | 没有创建者外键或词条去重约束 |
| [`schema.sql:59–68`](../backend/src/main/resources/schema.sql#L59-L68) · `sys_oper_log` | 操作、方法、IP、用户名、耗时、时间 | 缺少成功与否、请求关联标识及保留策略 |

逻辑关系是用户对快照 1 对 0 或 1，用户对错词 1 对多。默认建表脚本没有声明任何外键。可选 MySQL 脚本另有约束，差异见 R08。当前没有班级实体或师生授权关系，不能仅依据 `grade_label` 文本判断数据范围。

<a id="p0"></a>

## 3. P0 · 公开使用前修复

### R01　个人进度和错词缺少可靠的归属校验　｜　严重 · 静态 + 模拟

- **位置**　[`SecurityConfig.java:31–39`](../backend/src/main/java/com/wordtrail/config/SecurityConfig.java#L31-L39)、[`JwtAuthenticationFilter.java:34–53`](../backend/src/main/java/com/wordtrail/security/JwtAuthenticationFilter.java#L34-L53)、[`StudySyncController.java:36–56`](../backend/src/main/java/com/wordtrail/controller/StudySyncController.java#L36-L56)、[`WrongWordController.java:54–65`](../backend/src/main/java/com/wordtrail/controller/WrongWordController.java#L54-L65)、[`WrongWordService.java:86–100`](../backend/src/main/java/com/wordtrail/service/WrongWordService.java#L86-L100)、[`StudySyncService.java:26–29`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L26-L29)、[`StudySyncService.java:96–107`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L96-L107)。
- **依据与后果**　过滤器只在验签成功时填充上下文，缺少或失效的凭证仍继续执行。同步按令牌、参数、固定演示账号的顺序选用户，错词却让显式用户名优先。按 ID 标记掌握的 SQL 只约束记录 ID。读取不存在用户的进度还会触发建号。[`src/components/WrongBookView.vue:109–111`](../src/components/WrongBookView.vue#L109-L111) 在挂载时直接拉取，[`src/components/CloudHubView.vue:291–299`](../src/components/CloudHubView.vue#L291-L299) 的立即同步按钮只检查忙碌状态。模拟离线登录后记录错词，确实产生了无授权头的批量请求。按服务端分支它会归入 `xiaoman`。未访问他人数据。
- **修复与验收**　个人接口统一从有效会话取得数值用户 ID，移除参数选择、默认学生和读取建号。更新条件包含用户 ID 与记录 ID。访客只保存本机练习。用匿名、过期令牌、学生 A、学生 B 的权限矩阵验证，失败请求不能改变任何学习记录。可参照 [OWASP 授权检查建议](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)。

### R02　教学写入、导出、审计和运维信息没有分权　｜　高 · 静态

- **位置**　[`SecurityConfig.java:35–54`](../backend/src/main/java/com/wordtrail/config/SecurityConfig.java#L35-L54)、[`CustomWordController.java:51–65`](../backend/src/main/java/com/wordtrail/controller/CustomWordController.java#L51-L65)、[`StatsOverviewService.java:61–91`](../backend/src/main/java/com/wordtrail/service/StatsOverviewService.java#L61-L91)、[`StatsController.java:30–45`](../backend/src/main/java/com/wordtrail/controller/StatsController.java#L30-L45)、[`application.yml:39–51`](../backend/src/main/resources/application.yml#L39-L51)。
- **依据与后果**　`/api/**` 和 `/actuator/**` 均放行，角色虽已写入认证上下文，相关控制器没有教师权限检查。自定义词的作者来自请求体。学生端为了显示错词排行，会收到包含最近 10 条日志的概览，字段含用户名、IP 和 Java 方法名。健康详情配置为始终显示，暴露范围还包含 metrics。跨域源设置为通配，且 `allowCredentials=false`，不应据此推断会自动携带跨站 Cookie。
- **修复与验收**　单独提供学生端所需的匿名化聚合数据。教学写操作、报表和运维采用独立权限，服务端填写作者，给导出限定可见范围。限制管理端口与允许的来源。用响应结构测试确认学生页面拿不到审计字段，教师只能操作获授权的数据。

### R03　演示凭证和固定密钥进入默认运行路径　｜　严重 · 静态

- **位置**　[`application.yml:53–60`](../backend/src/main/resources/application.yml#L53-L60)、[`application-mysql.yml:4–12`](../backend/src/main/resources/application-mysql.yml#L4-L12)、[`JwtTokenUtil.java:26–32`](../backend/src/main/java/com/wordtrail/security/JwtTokenUtil.java#L26-L32)、[`AuthSyncService.java:35–59`](../backend/src/main/java/com/wordtrail/service/AuthSyncService.java#L35-L59)、[`DataInitializer.java:28–47`](../backend/src/main/java/com/wordtrail/config/DataInitializer.java#L28-L47)、[`StudySyncService.java:102–106`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L102-L106)、[`wordtrail_mysql8.sql:101–110`](../backend/sql/wordtrail_mysql8.sql#L101-L110)。
- **依据与后果**　配置文件和 Java 默认值都提供同一 JWT 签名密钥，默认有效期 7 天。口令被去除首尾空格，空值回退至演示口令，入库使用单次无盐 SHA-256。空库启动自动建立包括教师在内的样例账号，MySQL 配置也有高权限账号和默认口令回退。当前源码中没有生产与演示的初始化隔离。是否有部署环境另行覆盖这些值未知。
- **修复与验收**　若曾用默认密钥部署，先轮换密钥、失效旧会话并重置样例账号。仅显式 demo 配置加载种子，生产缺少密钥时拒绝启动，数据库使用最小权限账号。改用成熟的令牌校验组件及带盐、可调成本的密码编码器，如 Argon2id。旧账号分阶段迁移或强制重置。空口令返回 400。见 [OWASP 密码存储建议](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)。

### R04　换号、切换服务器和退出后仍可能传递旧数据　｜　严重 · 模拟 + 静态

- **位置**　[`src/utils/storage.js:4–36`](../src/utils/storage.js#L4-L36)、[`src/utils/cloudApi.js:5–32`](../src/utils/cloudApi.js#L5-L32)、[`src/utils/cloudApi.js:70–92`](../src/utils/cloudApi.js#L70-L92)、[`src/utils/cloudApi.js:230–291`](../src/utils/cloudApi.js#L230-L291)、[`src/utils/cloudApi.js:360–424`](../src/utils/cloudApi.js#L360-L424)、[`src/components/CloudHubView.vue:139–165`](../src/components/CloudHubView.vue#L139-L165)、[`src/App.vue:151–163`](../src/App.vue#L151-L163)。
- **复验**　在同一个内存版 localStorage 中给 A 留 7 颗黄星、2 张同款卡和 1 个额外错词。退出后登录返回空快照的 B，实际仍有 7 颗、2 张卡、6 条错词（含 5 条示范词），手动推送体也有 7 颗。退出没有重置上次同步时间。在组件逻辑中结算、等 Vue 刷新、立即退出，550 ms 后捕获到无令牌的进度 POST。另用完全模拟的 fetch 切换服务器，下一次概览请求仍含旧授权头。未向第三方发送凭证。
- **原因与修复**　账号与服务器没有参与奖励和错词的存储键。切服保留令牌，登录拉取没有会话版本，延迟提交只在安排定时器时检查登录状态。按“规范化服务源 + 用户 ID”划分存档与待同步操作，访客单独存放。切服先清理会话和待执行任务，新源重新认证，生产只接受可信 HTTPS 地址。切换用户时取消在途请求并丢弃旧会话的迟到响应，登录接口不附带前一会话的授权头。用 A→B、A→访客、服务甲→乙及逆序响应测试验收。参照 [OWASP REST 安全建议](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)。

### R05　默认 H2 首次注册返回 500，前端显示离线成功　｜　高 · 实测 + 模拟

- **位置**　[`AuthSyncService.java:44–54`](../backend/src/main/java/com/wordtrail/service/AuthSyncService.java#L44-L54)、[`AuthSyncService.java:86–104`](../backend/src/main/java/com/wordtrail/service/AuthSyncService.java#L86-L104)、[`schema.sql:1–11`](../backend/src/main/resources/schema.sql#L1-L11)、[`GlobalExceptionHandler.java:46–52`](../backend/src/main/java/com/wordtrail/common/GlobalExceptionHandler.java#L46-L52)、[`src/utils/cloudApi.js:83–90`](../src/utils/cloudApi.js#L83-L90)、[`src/utils/cloudApi.js:219–262`](../src/utils/cloudApi.js#L219-L262)、[`src/components/CloudHubView.vue:126–155`](../src/components/CloudHubView.vue#L126-L155)。
- **实测步骤**　在独立空目录启动本次构建的 JAR，使用默认文件 H2。向 `POST /api/auth/login` 递交新的测试用户名、非空随机口令、昵称和 WEB 平台。第一次返回 500，响应中含 `getKey ... multiple keys` 及 `ID=4, CREATED_AT=…`。日志指向 [`AuthSyncService.java:102`](../backend/src/main/java/com/wordtrail/service/AuthSyncService.java#L102)。原样再提交返回 200 和令牌，用户数从 3 增至 4。内存 H2 也复现。未在 MySQL 上复验。
- **根因**　插入使用 `RETURN_GENERATED_KEYS`，H2 返回两个生成列，`getKey()` 要求单列，异常发生在写入之后。当前调用没有事务回滚，后面的查 ID 回退分支也无法执行。通用异常处理把内部异常原文发给客户端。
- **前端影响**　模拟同一 500，`loginCloud` 返回 `offline: true`。另模拟 200 但响应内容并非 JSON，前端会构造 `jwt-` 开头的本地字符串并进入 cloud 模式。页面虽有登录和注册两个选项，服务端通过用户名是否存在决定创建账号，输错用户名也可能创建新用户。
- **修复与验收**　显式只请求主键列，注册使用事务与唯一键冲突处理，登录和注册分别定义语义。5xx 返回统一错误码及追踪 ID，异常全文保留在受控日志中。客户端校验令牌和用户结构，区分网络不可达、协议错误、认证失败与服务故障，访客模式由用户明确选择。空 H2、MySQL 各测首次注册成功、重复注册、密码错误、插入后异常回滚。

<a id="p1"></a>

## 4. P1 · 学习正确性、同步与交付

### R06　整份快照覆盖导致丢卡，取最大值会返还消费　｜　高 · 实测 + 模拟

**位置**　[`StudySyncService.java:60–93`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L60-L93)、[`src/utils/cloudApi.js:272–309`](../src/utils/cloudApi.js#L272-L309)、[`src/components/CloudHubView.vue:190–201`](../src/components/CloudHubView.vue#L190-L201)、[`src/utils/storage.js:62–83`](../src/utils/storage.js#L62-L83)。

在同一个测试账号下让两个逻辑客户端分别读取 7 颗黄星、0 彩星、空图鉴，再顺序提交。以下为内存 H2 的实际响应，无需制造线程竞争。

| 时刻 | 动作 | 黄星 | 彩星 | 晨光小狐 |
| --- | --- | ---: | ---: | ---: |
| T0 | 两端读同一份初值 | 7 | 0 | 0 |
| T1 | Android 保存抽卡结果，HTTP 200 | 6 | 0 | 1 |
| T2 | Web 基于旧值保存满分奖励，HTTP 200 | 10 | 1 | 0 |
| T3 | 再次 GET | 10 | 1 | 0 |
| 应有结果 | 两次有效操作各执行一次 | 9 | 1 | 1 |

服务端无版本检查，缺省字段还会写成 0 或空集合。客户端手动同步先推后拉，无法发现旧副本。独立模块测试中本地由 7 扣到 6，拉取旧云值 7 后 `Math.max` 又恢复为 7。

**建议**　短期为快照加版本号和条件更新，版本冲突返回 409 并保留未提交操作。长期为通关、扣星、发卡建立唯一操作 ID，服务端事务内计算并记账。离线操作可重放，同一 ID 只生效一次。验收需覆盖两端同时消费、首次建档并发、提交超时重试和迟到响应。

### R07　错词写入失败无重试，掌握状态无法可靠传播　｜　高 · 模拟 + 静态

- **位置**　[`src/utils/cloudApi.js:340–357`](../src/utils/cloudApi.js#L340-L357)、[`src/utils/cloudApi.js:401–425`](../src/utils/cloudApi.js#L401-L425)、[`src/utils/cloudApi.js:480–500`](../src/utils/cloudApi.js#L480-L500)、[`src/components/WrongBookView.vue:49–65`](../src/components/WrongBookView.vue#L49-L65)、[`src/components/CloudHubView.vue:190–204`](../src/components/CloudHubView.vue#L190-L204)、[`WrongWordService.java:36–38`](../backend/src/main/java/com/wordtrail/service/WrongWordService.java#L36-L38)。
- **复验**　模拟云端返回 `pencil.mastered=true`、本地为 false，合并后仍为 false。模拟断网标记掌握，函数正常返回且本地为 true，后端请求失败被吞掉。立即同步忽略错词拉取失败仍显示全部对齐。云端空列表不会清理旧数据。后端输出 `lastWrongAt`，客户端读取 `updatedAt` 并以当前时间兜底，无法据此判断新旧。
- **建议**　将“记错”和“掌握”作为带用户、词条、操作 ID 和版本的独立事件。持久化待提交队列，联网或下次登录后重试，区分待同步、已确认和失败。只在服务器确认后宣称成功。加双端掌握后再答错、服务器空列表和离线重启用例。

### R08　默认建表与 MySQL 手工脚本分叉，批处理缺少原子性　｜　高 · 静态

- **位置**　[`application.yml:17–20`](../backend/src/main/resources/application.yml#L17-L20)、[`application-mysql.yml:9–12`](../backend/src/main/resources/application-mysql.yml#L9-L12)、[`schema.sql:13–46`](../backend/src/main/resources/schema.sql#L13-L46)、[`wordtrail_mysql8.sql:27–71`](../backend/sql/wordtrail_mysql8.sql#L27-L71)、[`WrongWordService.java:45–83`](../backend/src/main/java/com/wordtrail/service/WrongWordService.java#L45-L83)、[`StudySyncService.java:78–93`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L78-L93)。
- **依据**　两个 profile 启动均执行 `classpath:schema.sql`。手工 SQL 才有同步外键、用户名与词联合唯一键、排名和错词索引。先启动应用再执行 `CREATE TABLE IF NOT EXISTS` 不会补齐已有表的约束。错词每个词先查再改或插，整批无事务，后项失败可能留下部分结果。默认表并发首次记录可能重复，手工库可能触发唯一键异常。已有记录使用 SQL 原子自增，这部分没有认定为读改写丢失。
- **建议**　用一套 Flyway 或 Liquibase 迁移，区分方言并加入历史数据清理。词条键按 R09 确认后再加唯一约束，按批校验、限制大小、事务内原子 upsert，重复事件去重。使用 MySQL 8 和 H2 分别验证空库、从旧表升级、并发首次写入及中途失败回滚。未对现有库执行 DDL 或并发压测。

### R09　同形异义词共用一条记录，特训会考到补充词　｜　高 · 实测 + 模拟

- **位置**　[`src/data/topics.js:6–10`](../src/data/topics.js#L6-L10)、[`src/data/topics.js:33–40`](../src/data/topics.js#L33-L40)、[`src/utils/cloudApi.js:97–155`](../src/utils/cloudApi.js#L97-L155)、[`src/utils/cloudApi.js:428–476`](../src/utils/cloudApi.js#L428-L476)、[`WrongWordService.java:61–73`](../backend/src/main/java/com/wordtrail/service/WrongWordService.java#L61-L73)、[`src/components/WrongBookView.vue:77–106`](../src/components/WrongBookView.vue#L77-L106)、[`src/App.vue:109–131`](../src/App.vue#L109-L131)。
- **实测**　同一学生先记录“orange／橙色”，再记录“orange／橙子”。H2 两次返回相同的行 ID 11，第二次只剩“橙子”、次数 2。标记掌握后仅有的一行变为 true。客户端索引却优先取首次匹配，已有本地项只更新次数和状态，另一台设备可能得到不同的图片和释义。
- **模拟**　只留 `pencil` 一个待练词，调用实际组件的 `startSpecialTraining` 后得到 4 道考题，其余是 `book`、`ruler`、`schoolbag`。补充的干扰词也成了考查目标。随后调用 `goHomeReset`，`selectedUnit.name` 仍为“看图听音特训闯关”。虚拟单元有 `book` 字段，首页重置条件漏掉了它。主界面的单元列表与下一局可能不一致。
- **建议**　为每个义项分配稳定 `wordSenseId`，将原教材和错误上下文另存。目标列表和干扰池分开，特训只对目标计分。单独保存临时练习会话，返回时还原课本或专项选择。验收包括两种 orange 分别掌握、1 词只考 1 题、特训后重新选同一本书。

### R10　整册题中同一张图可同时被判对和判错　｜　中 · 实测

**位置**　[`src/data/pep.js:1433–1438`](../src/data/pep.js#L1433-L1438)、[`src/data/pep.js:1482–1487`](../src/data/pep.js#L1482-L1487)、[`src/data/index.js:11–30`](../src/data/index.js#L11-L30)、[`src/utils/quiz.js:23–44`](../src/utils/quiz.js#L23-L44)、[`src/components/QuizBoard.vue:239–250`](../src/components/QuizBoard.vue#L239-L250)。

PEP 四年级下册的 `music room` 和 `music class` 共用两张图片。整册组题只排除同拼写的词。固定种子抽样中 54,000 道题出现 2 道正误共图，均在整册模式。中文图注分别为“音乐教室”和“音乐课”，仍可依文字区分，但图像给出矛盾提示。样本比例不能直接当作用户遇到问题的概率。

在仓库根目录用 `node --input-type=module` 运行以下独立片段。只对这个 Node 进程固定随机序列，第 125 轮第 6 题的 B、C 均使用 `art/g3/music-1.svg`，正确性相反。

```js
import { BOOK_SERIES } from './src/data/index.js'
import { makeRound } from './src/utils/quiz.js'
let seed = 42
Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
const unit = BOOK_SERIES[1].books[3].fullBookUnit
const rounds = Array.from({ length: 125 }, () => makeRound(unit))
console.table(rounds[124][5].options)
```

**建议**　更换其中一个义项的图片。组题时排除目标所有图片，并对其余选项去重。不足 4 个候选时从兼容池补齐。固定种子回归之外，遍历每个可考词和干扰词的图片交集。

### R11　生产包保留调试奖励，云榜和余额缺少可信结算　｜　高 · 实测 + 静态

- **位置**　[`src/App.vue:165–175`](../src/App.vue#L165-L175)、[`src/App.vue:368–372`](../src/App.vue#L368-L372)、[`src/components/DevTools.vue:25–64`](../src/components/DevTools.vue#L25-L64)、[`src/utils/leaderboard.js:282–304`](../src/utils/leaderboard.js#L282-L304)、[`LeaderboardService.java:51–78`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L51-L78)、[`StudySyncService.java:68–90`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L68-L90)。
- **依据**　干净构建的 JS 仍包含满分跳过提示。开发面板常驻，跳过走普通结算，加星、解锁及重置也会改变自动同步监听的对象。重置提示仅提到本地。成绩来自客户端，云榜请求独立发送，无会话绑定，服务端仅把分数和满分钳制到下界，未检查 `score ≤ maxScore`、关卡满分和重复提交。快照也直接接收客户端余额和卡片。
- **建议**　生产构建排除调试入口，演示数据与真实榜单分库或分命名空间。若云榜用于比较学生，按练习 ID、题目版本和作答记录在服务端核算成绩，事务发奖并确保每局只能结算一次。离线练习可以独立展示。单元题量实测从 4 到 14，按原始分混排会把不同满分放在一起，需明确分榜或比较规则。

### R12　全部塔罗头像在云榜写入时被截断，种子也有无效 ID　｜　中 · 实测

- **位置**　[`LeaderboardService.java:65–78`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L65-L78)、[`src/components/LeaderboardView.vue:257–262`](../src/components/LeaderboardView.vue#L257-L262)、[`src/utils/leaderboard.js:21–30`](../src/utils/leaderboard.js#L21-L30)、[`DataInitializer.java:45–59`](../backend/src/main/java/com/wordtrail/config/DataInitializer.java#L45-L59)、[`src/data/tarot.js:19–26`](../src/data/tarot.js#L19-L26)、[`src/data/tarot.js:69–76`](../src/data/tarot.js#L69-L76)、[`wordtrail_mysql8.sql:108–118`](../backend/sql/wordtrail_mysql8.sql#L108-L118)。
- **复验**　提交合法头像 `tarot/sun-fox.svg`，POST 的 `entry.avatar` 完整，同一响应的 `entries` 以及随后 GET 都为 `tarot/sun-fox...`。Java 写库前缩写到 16 字符，前端直接用于图片路径。30 个塔罗路径均超过 16 字符，8 个默认头像均为 16。[`schema.sql:22–27`](../backend/src/main/resources/schema.sql#L22-L27) 的列宽实际为 32。
- **其他契约差异**　Java 种子含不存在的 `star-owl` 与 `moon-cat`，前端实际有 `moon-owl` 与 `star-cat`。手工 MySQL 种子使用数字字符串与布尔值的图鉴、Emoji 头像，前端按字符串卡 ID、数量和图片路径消费。[`src/utils/cloudApi.js:340–347`](../src/utils/cloudApi.js#L340-L347) 兜底路径 `art/om-1f4d6.svg` 在 `public/` 中不存在。
- **建议**　API 传受控头像 ID，前端从资源清单解析并提供有效默认图。只规范化一次，写入与响应共用同一对象。迁移旧记录，按两套种子各跑一次 38 个头像的提交、读回与资源存在性检查。

### R13　导出范围不明确，空数据被示范数据替代　｜　中 · 模拟 + 静态

- **位置**　[`LeaderboardService.java:25–48`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L25-L48)、[`LeaderboardService.java:82–100`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L82-L100)、[`LeaderboardService.java:133–136`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L133-L136)、[`src/utils/cloudApi.js:586–640`](../src/utils/cloudApi.js#L586-L640)、[`src/utils/cloudApi.js:645–672`](../src/utils/cloudApi.js#L645-L672)、[`src/components/CloudHubView.vue:207–219`](../src/components/CloudHubView.vue#L207-L219)、[`src/components/CloudHubView.vue:448–451`](../src/components/CloudHubView.vue#L448-L451)。
- **依据**　导出复用榜单前 100 条查询，超出部分不在文件中。模拟成功返回空错词榜和 0 条成绩，转换结果仍为“在线”、5 条错词、326 条练习。当前界面读取错词榜，326 是转换对象中的值，未认定其在界面显示。导出请求失败会改用本地榜，空本地榜又会生成 3 名样例学生。后端只处理引号转义，离线拼接未转义字段中的双引号。两端都未明确按纯文本处理可能被表格软件识别为公式的字段，未在办公软件内测试执行。
- **建议**　标明“云榜前 100”或按权限提供独立分页导出。区分合法空值、无权限、故障和演示模式，保留 0 及空数组。统一 CSV 编码、引号和文本安全规则，测试 0、100、101 条和含引号、换行的姓名。见 [OWASP 表格公式风险说明](https://owasp.org/www-community/attacks/CSV_Injection)。

### R14　新克隆无法照 README 一键启动，部署模板指向旧服务　｜　高 · 静态 + 构建核对

- **位置**　[`README.md:36–58`](../README.md#L36-L58)、[`README.md:73–81`](../README.md#L73-L81)、[`start-fullstack.bat:7–17`](../start-fullstack.bat#L7-L17)、[`.gitignore:9–11`](../.gitignore#L9-L11)、[`deploy/wordtrail.service:8–9`](../deploy/wordtrail.service#L8-L9)、[`deploy/serve.go:297–324`](../deploy/serve.go#L297-L324)、[`package-lock.json:81–113`](../package-lock.json#L81-L113)、[`package-lock.json:1202–1210`](../package-lock.json#L1202-L1210)。
- **复验依据**　跟踪文件中没有 `backend/mvnw`、`mvnw.cmd` 或后端 JAR。批处理直接启动被忽略的 `target` 产物，含个人电脑 JDK 路径，固定等 4 秒后启动前端。README 的首个后端命令需要缺失的 wrapper。本次使用机器上另存的 Maven。锁文件中 Capacitor CLI 要求 Node ≥22，Tailwind Oxide 要求 ≥20，README 的 Node 18+ 不能覆盖整套工具。
- **部署风险**　`deploy/wordtrail.service` 运行 Go 二进制，命令中指定 JSON 文件。它只实现榜单 API，缺少 Java 账号、错词和同步接口。仓库无对应 Spring systemd 和 Nginx 配置，旧服务与 Spring 默认监听相同端口。[`.openai/hosting.json:3–5`](../.openai/hosting.json#L3-L5) 仅指向静态目录。
- **建议**　补齐 Maven Wrapper、Node 22 版本约束及明确的首次构建步骤。启动脚本检查产物和健康状态。提供 Java 服务及同源反代样例，旧服务明确归档或改端口。以空目录从源码完成构建、注册、答题、重启后读回为验收。

<a id="p2"></a>

## 5. P2 · 性能、维护与平台差异

### R15　排行榜读请求反复写缓存，限流状态没有淘汰　｜　中 · 静态

- [`LeaderboardService.java:25–48`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L25-L48)、[`RedisLeaderboardCacheService.java:38–40`](../backend/src/main/java/com/wordtrail/service/RedisLeaderboardCacheService.java#L38-L40)、[`RedisLeaderboardCacheService.java:56–113`](../backend/src/main/java/com/wordtrail/service/RedisLeaderboardCacheService.java#L56-L113)。搜索 `getTopCached` 只找到方法定义。全榜查询先读 SQL，再为每行更新内存集合。每次更新都调用 `removeIf` 扫描，集合没有容量上限。启用 Redis 后每行还顺序调用 ZSet 和 Hash 写入，满 100 条时一次查询会触发 200 次写方法。提交、预热及导出也会走这条路径。这是代码调用次数，未测 Redis 实际延迟。
- [`RateLimitAspect.java:21–48`](../backend/src/main/java/com/wordtrail/aop/RateLimitAspect.java#L21-L48)、[`OperLogAspect.java:50–68`](../backend/src/main/java/com/wordtrail/aop/OperLogAspect.java#L50-L68)、[`LeaderboardController.java:34–38`](../backend/src/main/java/com/wordtrail/controller/LeaderboardController.java#L34-L38)。限流以来源 IP 和方法为键，只在重访时清队列，不移除空闲键。直接读转发头也会影响限流和审计的可信度。限流注解仅用于榜单提交。
- **建议**　先去除无消费方的读时缓存写入，补排名索引并测 SQL 基线。确有必要时做有容量、过期和失效策略的读缓存。限流采用有界存储，仅信任受控代理提供的来源信息。验收记录 SQL 次数、Redis 调用、p95、堆占用和空闲键回收，覆盖多学生共享校园出口的情况。

### R16　周报口径和运行状态可能误导　｜　中 · 实测 + 静态

- [`QuartzConfig.java:27–37`](../backend/src/main/java/com/wordtrail/config/QuartzConfig.java#L27-L37)、[`WeeklySummaryQuartzJob.java:35–58`](../backend/src/main/java/com/wordtrail/job/WeeklySummaryQuartzJob.java#L35-L58)、[`WeeklyStudyMailService.java:36–54`](../backend/src/main/java/com/wordtrail/service/WeeklyStudyMailService.java#L36-L54)、[`StatsOverviewService.java:78–92`](../backend/src/main/java/com/wordtrail/service/StatsOverviewService.java#L78-L92)。默认实例启动后约 8 秒触发一次，随后每 6 小时执行。两条查询均无周时间范围，错词为累计次数，且按书名字符串筛年级。实测默认 SMTP 为空，日志显示 dry-run。关闭 Quartz 自动启动的另一实例仍返回 `WeeklySummaryQuartzJob ACTIVE`，缓存模式也只取配置开关。
- **建议**　演示调度独立配置。真实周报要有时区、统计窗口、可按周还原的事件数据和重复发送保护。区分汇总生成、邮件发送及失败状态。用跨周、重启、无 SMTP、调度暂停和 Redis 降级场景验收。

### R17　小程序是单页演示，空值和状态回退不准确　｜　中 · 模拟 + 静态

- [`miniprogram/app.js:2–4`](../miniprogram/app.js#L2-L4)、[`miniprogram/utils/request.js:1–19`](../miniprogram/utils/request.js#L1-L19)、[`miniprogram/pages/index/index.js:17–96`](../miniprogram/pages/index/index.js#L17-L96)、[`miniprogram/project.config.json:5–15`](../miniprogram/project.config.json#L5-L15)。请求层另写了固定回环 URL，改 `globalData` 不生效。项目是游客 AppID，快捷登录固定为样例学生。封装了推送进度的方法，但页面没有调用，也没有完整答题流程。
- 模拟页面接收 0 黄星、0 彩星、空错词和空榜，结果显示在线却仍是 12 黄星、3 彩星、5 条错词、3 条榜单。原因是 `||` 回退及只有非空数组才更新。模拟标记失败后列表仍从 5 减到 4。原生端默认回环地址指向设备自身，远程联调需要可达的服务地址。
- **建议**　统一端点配置，明确体验版的身份和功能范围，保留合法零值和空集合。标记操作失败要恢复或显示待同步。以真实设备上的 HTTPS 登录、零余额、空列表和断网恢复作为发布验收。

### R18　接口适配、页面状态和业务规则重复　｜　中 · 静态 + 模拟

| 位置与依据 | 影响及建议 |
| --- | --- |
| [`src/utils/cloudApi.js:1–684`](../src/utils/cloudApi.js#L1-L684) 同时负责服务器、会话、词典、同步、示例数据及下载。[`src/utils/leaderboard.js:246–315`](../src/utils/leaderboard.js#L246-L315) 另写超时、响应兼容和错误转换 | 统一 HTTP 客户端和错误类型，保持榜单是否公开为显式配置。按会话、词典、同步、统计拆分，先用契约测试锁住行为 |
| [`AuthSyncService.java:121–126`](../backend/src/main/java/com/wordtrail/service/AuthSyncService.java#L121-L126)、[`StudySyncService.java:123–128`](../backend/src/main/java/com/wordtrail/service/StudySyncService.java#L123-L128)、[`LeaderboardService.java:119–124`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L119-L124) 三份平台解析。只有最后一份额外识别 WECHAT。[`CustomWordController.java:28–65`](../backend/src/main/java/com/wordtrail/controller/CustomWordController.java#L28-L65) 在控制器内直接查写 | 以 DTO、平台枚举和统一校验取代隐式默认值，明确缺字段、空值和零值。把词库业务移至服务层。优先共用契约，暂不需要拆成多个服务 |
| [`src/utils/leaderboard.js:85–89`](../src/utils/leaderboard.js#L85-L89) 直接相减时间。[`LeaderboardService.java:103–116`](../backend/src/main/java/com/wordtrail/service/LeaderboardService.java#L103-L116) 返回 ISO 字符串，[`deploy/serve.go:24–38`](../deploy/serve.go#L24-L38) 用毫秒 | 模拟两条同分、旧记录在先的 ISO 时间，排序后旧记录仍在先。Java 查询已预排序，实际不一定可见。统一时间格式、比较逻辑及同时间的稳定决胜字段 |
| [`src/components/UnitPanel.vue:26–31`](../src/components/UnitPanel.vue#L26-L31) 与 [`src/utils/quiz.js:17–20`](../src/utils/quiz.js#L17-L20) 重复计算题数。[`src/components/GachaView.vue:43–61`](../src/components/GachaView.vue#L43-L61) 延迟 420 ms 后才扣星，返回与图鉴按钮仍可切页 | 提取题量规则。抽卡只提交一次并保存结果，卸载时结束动画定时器。验证快速退出、再次进入和重复点击 |
| [`src/components/SubmitScoreModal.vue:135`](../src/components/SubmitScoreModal.vue#L135)、[`src/components/SubmitScoreModal.vue:170–181`](../src/components/SubmitScoreModal.vue#L170-L181)、[`src/components/SubmitScoreModal.vue:197–208`](../src/components/SubmitScoreModal.vue#L197-L208) 允许 16 字符，读取 `av.label` 与 `card.zh`。[`src/utils/leaderboard.js:21–30`](../src/utils/leaderboard.js#L21-L30)、[`src/utils/leaderboard.js:282–284`](../src/utils/leaderboard.js#L282-L284) 实际用 `name` 并截为 12 字符，卡牌也使用 `name` | 统一昵称长度和头像显示字段，避免静默截断，补上图像替代文本。[`package.json:16`](../package.json#L16) 的 Swiper 在 `src` 中未发现导入，可在依赖清理时复核 |

### R19　旧 Go 服务读取异常时可能覆盖历史榜单　｜　中 · 静态，适用于仍使用旧服务的部署

[`deploy/serve.go:112–149`](../deploy/serve.go#L112-L149) 将文件缺失、读取出错和 JSON 无法解析统一处理为初始化示例并尝试写回。原文件可写时可能覆盖损坏但仍可恢复的数据。[`deploy/serve.go:160–182`](../deploy/serve.go#L160-L182) 先改内存再保存，落盘失败后仍保留内存变更。若继续维护，仅在文件确实不存在时初始化，损坏时保留原件并告警，成功落盘后再发布新内存状态。在隔离目录测试不存在、损坏、只读和重启恢复。未触碰任何已有榜单文件。

<a id="verification"></a>

## 6. 构建、验证与测试缺口

### 6.1 本轮验证记录

从 `git archive HEAD` 取出构建所需的已跟踪源码、配置与资源，在临时目录各自生成 `dist`、JAR、H2 和 APK。未使用工作区的既有 JAR 和数据库。后端绑定 `127.0.0.1` 随机端口，仅用临时样例数据，关闭 Redis 与外发邮件。验证后关闭了测试服务。以下命令中的工具名代表本机实际安装，Windows 使用相应 `.cmd` 或 `.bat`。

| 对象 | 执行内容 | 结果和能证明的范围 |
| --- | --- | --- |
| Web | Node 22.23.2、npm 12.0.2。`npm ci --ignore-scripts --no-audit --no-fund`，`npm run build` | **通过**。离线缓存缺 Vue，先用已有依赖副本构建，随后在第二个干净目录按锁文件安装 152 个包重验通过。Vite 6.4.6 转换 1,615 模块，JS 310.62 kB，gzip 94.81 kB。[`package.json:6–10`](../package.json#L6-L10) 没有 test 脚本 |
| Java | JDK 17.0.12、Maven 3.9.16，在 `backend/` 执行 `mvn -o -B package` | **通过**。编译 26 个源码文件。Surefire 报 `No tests to run`，无 `src/test`，[`backend/pom.xml:24–79`](../backend/pom.xml#L24-L79) 未声明测试依赖 |
| Java 业务冒烟 | 新建内存 H2（MySQL 模式）及默认文件 H2。正常用户经登录获取令牌后访问服务 | **部分失败**。首次注册 500、重试 200。存取 3 黄星、1 彩星和 1 张卡一致。`book` 记错→掌握→再错返回 2 次、未掌握。榜单、概览与导出均返回 200，样例 CSV 为 1,358 字节。发现 R05、R06、R09、R12、R16 |
| Android | 本地 CLI 执行 `cap sync android`，JDK 24、SDK 36、Gradle 8.14.3。`gradle :app:testDebugUnitTest :app:assembleDebug` | **通过**。初次离线模式缺插件，正常解析后 77 个任务完成，Debug APK 5,225,271 字节。JUnit 报告 1 项通过，断言仅 `2 + 2 = 4`。[`ExampleUnitTest.java:14–16`](../android/app/src/test/java/com/getcapacitor/myapp/ExampleUnitTest.java#L14-L16) |
| Android 仪器测试 | 静态核对 [`ExampleInstrumentedTest.java:19–24`](../android/app/src/androidTest/java/com/getcapacitor/myapp/ExampleInstrumentedTest.java#L19-L24) 与 [`android/app/build.gradle:5–9`](../android/app/build.gradle#L5-L9) | **未运行**。模板期望 `com.getcapacitor.app`，实际 APK 元数据是 `com.wordtrail.app`。应修正断言并在模拟器验证 WebView 启动和资源加载 |
| 微信小程序 | `node --check` 逐个检查 JS，以 JSON 解析器读取配置，模拟 Page 和 wx 回调 | **3 个 JS、4 个 JSON 通过**。模拟发现 R17。未编译 WXML/WXSS，未验证微信域名配置或真机 |
| 旧 Go 服务 | Go 1.23.4。`go test ./deploy/serve.go` 及 `go build -o <临时路径> ./deploy/serve.go` | **编译通过**。测试返回 `[no test files]`。未部署 Linux 服务 |
| 词库和组题 | 读取 Vue 实际导出的书、单元、专项和图鉴。依次遍历 60 个单元、10 个整册池、6 个专项，每组 100 轮，随机函数与 R10 相同 | **10 册、60 单元、452 条课本词项、按原始拼写去重 295 个、6 专项、30 张卡**。词图、封面与卡图共 654 个唯一路径均存在。54,000 题均有 4 个选项，正确项数量符合单多选，2 题正误共图。资源存在并不证明释义和画面一定相符 |
| 前端行为 | Node 加载实际模块，使用 Vue SFC 编译器执行部分组件 setup，模拟 localStorage、fetch、微信页面和计时 | **部分失败**。单选全对加多选只选中一个正确项得到 15/20，错词 1 个，黄星 2、彩星 0。另复现 R04、R05 的前端表现及 R06、R07、R09、R13、R17。未挂载浏览器 DOM，未将其计为端到端测试 |

**验证边界**　未执行真正的 MySQL 8、Redis、外部 SMTP、Nginx/systemd、浏览器交互回归、设备安装或压力测试。没有评估公开站点的实际配置。性能风险来自查询与调用结构，未声称具体加速收益。临时验证没有写成仓库测试，本报告不代表已有自动化覆盖率。

### 6.2 优先补入 CI 的测试

| 顺序 | 层级与场景 | 必须断言 |
| --- | --- | --- |
| 1 | Spring MVC + H2，首注、重试、凭证过期、学生与教师权限 | 首注册只插一行且正常返回，失败回滚。匿名写入 401，跨账号与越权操作拒绝，数据库不变，无内部异常泄露 |
| 2 | Vue 模块与组件，换号、换服务、退出前 450 ms、迟到响应 | 新会话不会收到旧令牌、旧数据或旧请求。500 和非 JSON 不进入已认证态 |
| 3 | MySQL 8 集成，建表升级、同词首次并发、双端奖励、重复事件、失败回滚 | 必要索引与外键存在。两个有效操作各生效一次，旧版本不能静默覆盖，R06 最终应为 9、1、1 |
| 4 | 领域单测，单多选、部分分、60% 和 80% 边界、满分彩星、余额不足、抽卡与重试 | 分数与错词一致，奖励只发一次，余额不负，卡片数和消费一致。全词库不存在正误共图 |
| 5 | 端到端，选书→答错→结算→错词特训→返回原书→上传→重新登录 | 不串词义，特训练习范围符合选择，榜单头像可读，断网重试后云端与本地一致 |
| 6 | API 契约与平台冒烟，Redis 失联、导出 101 条、定时任务、Android 和微信空数据 | 核对时间、平台、资源 ID、空值与错误状态。缓存失效仍可读榜，统计范围与页面文案一致 |

<a id="backlog"></a>

## 7. 后续任务与求职展示

按风险和依赖顺序执行。**第一批修复可直接以 R05 的失败用例和 R01 的权限矩阵作为回归入口。**

| 顺序 | 任务 | 完成标准 |
| --- | --- | --- |
| 1 · P0 | 限制公开入口，隔离演示配置并落实权限，R01–R03 | 只保留明确公开的接口。匿名与跨用户写入均被拒绝，停用生产演示账号及默认密钥，学生响应不含审计详情 |
| 2 · P0 | 修复注册和会话生命周期，R04–R05 | 首次注册成功且失败可回滚，换号、切服、退出不带出旧数据。对应回归测试进入 CI |
| 3 · P1 | 统一迁移、词义与同步模型，R06–R09 | 先验证历史库升级，再验证双端扣星与发奖、离线重放、掌握后重犯和两种 orange 的独立状态 |
| 4 · P1 | 修正题目、结算、榜单与导出，R10–R13 | 生产包无开发面板，练习只结算一次，正误图片互斥，38 种头像均可读回，导出范围清晰 |
| 5 · P1 | 补全从零启动与部署，R14 | 全新环境仅用 README 即可完成启动和演示。CI 从源码生成产物并运行关键用例 |
| 6 · P2 | 按基线优化查询，完善周报、端侧和旧服务治理，R15–R19 | 有优化前后可复测的数据、真实状态显示和平台能力表，部署路径唯一且可回滚 |

### 给面试官的三条可验证证据

1. **一条完整演示。** README 首屏放一段短演示，先用样例学生完成选书、答题、错词复习和抽卡，再断网、重连并切到另一端核对结果。明确 Web、Android 共用前端，小程序当前只展示部分云能力。把调试入口与模拟数据放到单独的演示环境。
2. **一个有前后对照的技术案例。** 用 R06 的 7→6→10 丢卡案例解释为什么选择版本校验或操作流水，附迁移脚本、接口契约、并发回归和结果。先测实际 SQL、缓存写入与延迟，再决定如何介绍 Redis。不要把榜单条数、示范快照或抽样题数写成真实用户指标。
3. **一次可复现交付。** 补仓库级 CI、测试命令、API 示例、数据模型、故障排查和清晰的发布产物策略。`dist` 已被静态托管配置引用，调整跟踪策略前先确保发布流水线会生成并上传它。已有 [`public/credits.html:15–26`](../public/credits.html#L15-L26) 记录部分教材及图集来源，建议补齐 PEP、三年级、封面和卡牌的来源与使用说明，并明确项目代码许可、学生昵称与日志的采集和保留范围。
