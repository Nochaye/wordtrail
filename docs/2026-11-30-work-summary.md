# 单词探险队 · 工作总结（2026-11-29 ~ 2026-12-01）

## 一、今日完成事项

### 1. 源码导览规划与阅读进度存档
- 制定了 6 站式全项目源码阅读路线，并完成了 **第 1 站（全局鸟瞰与总调度室：`package.json`、`src/main.js`、`src/App.vue`）**。
- 阅读进度已记录至 `docs/source-reading-progress.md`，下次可直接从 **第 2 站（词库与数据层 `src/data/*`）** 继续。

### 2. 塔罗牌图鉴扩充至 30 张
- 原有 14 张基础上新增 **16 张** 绘本风塔罗牌，全图鉴现共 **30 张**（**18 张普通黄星池 + 12 张珍贵彩星池**）：
  - **普通池 +10 张（`IX` ~ `XVIII`）**：松果小松鼠、竹林团子熊猫、围巾小企鹅、郁金香小刺猬、乘风纸鸢、贝壳小海龟、草莓小仓鼠、灯笼萤火虫、枫叶小柴犬、午茶小考拉。
  - **珍贵池 +6 张（`★ VII` ~ `★ XII`）**：极光天马、银河水母、耀金小狮王、乐谱白天鹅、奇遇热气球、星辰罗盘。
- 在 `public/tarot/` 下生成全部 16 张风格统一的矢量 SVG（珍贵卡含彩虹烫金边框与四角宝石），并更新 `src/data/tarot.js`（完整补齐 `trait`、`story`、`secret`）。
- 将 `src/components/DevTools.vue` 与 `src/utils/storage.js` 中硬编码的“14 张”改为动态读取 `TAROT_CARDS.length`。

### 3. 新增本地 + 云端双排行榜系统（含 Go 后端真实接口）
- **后端云端接口（`deploy/serve.go`、`deploy/wordtrail.service`）**：
  - 新增 `GET /api/leaderboard`（拉取榜单）与 `POST /api/leaderboard`（提交成绩），支持 CORS、字段校验、原子 JSON 写盘、按原始分降序/同分按时间倒序排序，首次运行自动初始化 4 条云端测试数据。
  - `deploy/wordtrail.service` 新增 `StateDirectory=wordtrail` 与 `-data /var/lib/wordtrail/leaderboard.json`，确保升级前端版本时云端榜单持久不丢失。
  - 已完成 `GOOS=linux GOARCH=amd64` 交叉编译验证。
- **前端数据与存储（`src/utils/leaderboard.js`）**：
  - 使用 `localStorage`（`wordtrail_local_rank_v1`、`wordtrail_player_profile_v1`）持久化本地排行榜与上次填写的姓名/头像。
  - 内置 8 个萌宠预设头像（复用 `public/art/`），并支持单元短标签压缩（如 `三上 U1`、`PEP四上 U2`、`动物专项`）。
  - 首次打开本地榜自动灌入 4 条演示测试数据，同时在开发者面板新增「填充本地排行榜测试数据」。
- **交互与界面（`SubmitScoreModal.vue`、`LeaderboardView.vue`、`ResultCard.vue`、`AppHeader.vue`、`App.vue`、`vite.config.js`）**：
  - 结算页新增「提交成绩到本地排行榜」「提交成绩到云端排行榜」两个按钮，弹窗支持填姓名、选预设头像或已解锁塔罗牌头像。
  - 排行榜页面按手绘草图实现紧凑一列式手机布局：**左圆头像（含 1/2/3 名角标）+ 姓名 + 左下小日期，右单元短标签 + 原始分**；支持本地/云端切换、顶部与底部刷新按钮、以及**本地记录长按 0.6s 二次确认删除**。
  - `vite.config.js` 增加 `/api` 开发代理，方便本地 `npm run dev` 联调云端接口。

---

## 二、当前状态与验证
- **前端构建**：`npm run build` 已通过，30 张塔罗牌资源校验零缺失。
- **Go 后端编译**：`deploy/serve.go` 已通过 Linux `amd64` 交叉编译验证。
- **Git 与部署状态**：本次新增的 16 张塔罗牌、排行榜前后端代码及 `docs/` 均在本地工作区，**尚未提交 GitHub、尚未部署到阿里云线上服务器、尚未重新打包安卓 APK**。

---

## 三、下次待办（可选）
1. 本地 `npm run dev` 体验 30 张塔罗牌与本地排行榜（填名、选塔罗头像、长按删除）。
2. 将最新 `dist/` + 新编译的 `wordtrail` Go 二进制 + `wordtrail.service` 部署到阿里云（`47.112.21.131:8088`），使云端排行榜在线上和安卓端正式生效。
3. 提交本次改动并推送至 GitHub `main`，按需同步重新打包离线安卓 APK。
4. 继续源码阅读路线第 2 站（详见 `docs/source-reading-progress.md`）。
