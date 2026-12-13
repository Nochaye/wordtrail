# 单词探险队（Word Trail）工作总结 · 2026-11-28

> 本文档用于记录 2026-11-28 全天完成的架构重构、UI 升级、教材扩充、游戏化玩法与安卓打包工作，便于后续继续开发或上下文交接。

---

## 一、当前交付现状

| 项目 | 状态 / 路径 |
| :--- | :--- |
| **线上测试地址** | `http://47.112.21.131:8088/`（Debian 12，`wordtrail.service` 运行于 `:8088`，当前指向最新提交构建） |
| **GitHub 仓库** | `https://github.com/Nochaye/wordtrail.git`（`main` 分支，最新提交 `9bdedf3`） |
| **安卓离线安装包** | `E:\Android\单词探险队-WordTrail.apk`（4.97 MB，含全量词库、封面与插画，完全离线可玩） |
| **Android 开发环境** | SDK：`E:\Android\Sdk`；Gradle 缓存：`E:\Android\gradle-home`（已配阿里云 Maven + 腾讯云 Gradle 镜像） |

---

## 二、昨日完成的核心工作

### 1. 服务器交接与端口调整
- 核验本地仓库、GitHub 远端与服务器 `/opt/wordtrail/current` 状态。
- 将 `wordtrail.service` 从 `80` 端口切换为 `8088` 端口，阿里云安全组放行后确认公网双端访问正常。
- 排查并解决“电脑端无动画、手机端有动画”的问题：定位为本机 Windows 关闭了系统动画导致触发 CSS `prefers-reduced-motion: reduce`，移除了相关限制，确保教室电脑同样正常播放动效。

### 2. 前端架构重构（Vue 3 + Vite + 开源轮子）
- 从纯原生 HTML/CSS/JS 重构为模块化 **Vue 3 + Vite** 工程，打包产物仍为纯静态 `dist/`（服务器内存占用 < 10 MB）。
- 集成真实开源组件库：
  - **Tailwind CSS v4**：响应式布局与统一视觉 token。
  - **Swiper.js**：3D Coverflow 书架轮播，电脑鼠标拖拽/箭头/键盘、手机触屏滑动均顺滑。
  - **Lucide Icons**：全站统一矢量图标。
  - **canvas-confetti**：通关与抽卡礼花动效。
  - **Web Speech API**：答题页支持点击喇叭朗读英文单词。

### 3. UI 视觉升级与布局打磨（风格 B：日系温暖绘本 / 手账风）
- 通过 3 套样例图对比，最终选定**风格 B（日系温暖绘本 / 手账风）**：暖米白点阵纸底（`#FFFBF2`）+ 深咖描边与硬投影（`#3A2D28`）+ 奶油黄书架 + 珊瑚橘主按钮 + 马卡龙粉彩单元卡。
- **专项测试整合与对称优化**：合并原有 3 个专项与「更多练习」，并新增第 6 个专项「自然与天气」，在手机端形成完美的 `2×3` 网格；专项配置页改为「左窄主题列表 + 右宽敞主舞台」，消除大面积不对称空白。
- **组件细节优化**：
  - 将原生 `<select>` 难度下拉框替换为绘本风两段式胶囊开关。
  - 手机端顶部栏将音量按钮移至右上角，保证「星星计数器 + 抽卡 + 收藏馆」稳稳排在一行。
  - 修复手机端抽卡屋双卡池卡片文字被星星徽章挤压折行的问题。

### 4. 题库扩充与计分规则优化（100% 真实教材词库）
- **教材版本切换**：书架顶部支持一键切换 **「人教新起点（一年级起点）」** 与 **「人教 PEP（三年级起点）」**：
  - **人教新起点（6 册 36 单元）**：一、二年级原有 4 册 + 新增**三年级上/下册**（12 单元、107 词，抓取真实原版教材封面 `book-5.jpg`、`book-6.jpg`）。
  - **人教 PEP（4 册 24 单元）**：新增**PEP 三年级上/下册、四年级上/下册**（24 单元、203 词，抓取真实原版封面 `pep-3a`～`pep-4b`），贴合四年级使用需求。
- **随机抽题机制**：每册书新增「整册随机闯关」（随机抽 8 题）；词量超过 8 个的大单元自动启用单元内随机抽 8 题。
- **多选题部分得分**：多选题全对 `+10` 分，选对 1 个得 `+5` 分（勾选超过 2 项按多选扣分防全选）。

### 5. 游戏化激励、音效与测试工具
- **双星计数器（`localStorage` 持久化）**：完成任意关卡得 1～3 颗黄色星星，满分额外奖励 1 颗彩色星星。
- **塔罗牌双卡池抽卡屋 & 收藏馆**：
  - 14 张定制绘本风塔罗牌（普通黄星池 8 张 + 珍贵彩星池 6 张），含插画、名字、形容、童话故事与底部无框引言式「脑洞小八卦」。
  - 收藏馆外显「大照片 + 独立名字框」，点击弹出详卡窗口。
- **零延迟 Web Audio 音效系统**（`src/utils/sound.js`）：翻书页声、切换单元泡泡声、确认点击声、抽卡 Bling 琶音、答对/答错提示音、通关号角、默认轻触声，配顶部一键静音开关。
- **统一日志与开发者工具**：
  - 正上方悬浮统一日志弹窗（`TopToast.vue` + `src/utils/toast.js`），全站统一调用 `pushToast()`，不挤动布局。
  - 右下角「开发者」面板（`DevTools.vue`）：支持跳过当前答题直接满分、一键解锁全部塔罗牌、测试发星、等高二次确认清空存档。

### 6. 本机 Android 环境修复与 APK 打包
- 诊断出原 `ANDROID_HOME` 指向已删除的 C 盘目录；在 E 盘全新搭建 `E:\Android\Sdk` 与 `E:\Android\gradle-home`，安装 `cmdline-tools`、`platform-tools`（`adb`）、`android-35`、`android-36`、`build-tools`，并写入用户级环境变量。
- 接入 **Capacitor**（`capacitor.config.json` + `android/`），成功编译出 `E:\Android\单词探险队-WordTrail.apk`（4.97 MB）。

---

## 三、核心目录与常用命令速查

### 项目结构
- `src/App.vue`：主状态机（`setup` / `quiz` / `result` / `gacha` / `collection`）
- `src/components/`：`AppHeader.vue`、`BookShelf.vue`、`UnitPanel.vue`、`TopicSection.vue`、`QuizBoard.vue`、`ResultCard.vue`、`GachaView.vue`、`CollectionView.vue`、`TarotCardModal.vue`、`DevTools.vue`、`TopToast.vue`
- `src/data/`：`index.js`、`grade1.js`、`grade2.js`、`grade3.js`、`pep.js`、`bank.js`、`topics.js`、`tarot.js`
- `src/utils/`：`quiz.js`、`storage.js`、`sound.js`、`toast.js`
- `public/`：离线插画（`art/`）、教材封面（`covers/`）、塔罗牌插画（`tarot/`）、来源页（`credits.html` 等）
- `android/`：Capacitor 安卓原生工程（`android/local.properties` 已指向 `E:\Android\Sdk`）

### 常用开发与打包命令
```powershell
# 1. 本地热更新开发
npm run dev

# 2. 构建网页静态包（输出到 dist/）
npm run build

# 3. 同步并重新打安卓 Debug APK（约 15-30 秒）
npm run build
npx cap sync android
cd android; .\gradlew.bat assembleDebug
# 产物位置：android\app\build\outputs\apk\debug\app-debug.apk
```

---

## 四、后续可选待办
1. **正式给小朋友使用前**：隐藏或移除右下角 `DevTools.vue` 开发者面板（或改为连续点击标题 5 次才呼出的隐藏彩蛋）。
2. **安卓正式版完善**：替换默认 Capacitor 启动图标与开屏图，按需签名打出 `release` 版 APK。
3. **HTTPS 升级（可选）**：若有域名可在服务器用 1Panel / Caddy 反代 `127.0.0.1:8088` 自动签证书，或同步接入 Cloudflare Pages 获得免费 HTTPS。
4. **桌面端打包（可选）**：如需 Windows 离线 `.exe`，可接入 Electron + `electron-builder`。
