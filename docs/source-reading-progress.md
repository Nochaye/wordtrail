# 源码阅读进度记录

> 最后更新：2026-11-30  
> 当前进度：**已完成第 1 站**，下次回来直接从 **第 2 站：词库与数据层** 开始。

## 6 站阅读路线

- [x] **第 1 站：全局鸟瞰 & 总调度室**
  - 文件：`package.json`、`src/main.js`、`src/App.vue`
  - 要点：无路由单变量 `screen` 状态机、`seriesId`/`bookIndex`/`activeTopic` 联动、`startQuiz()` -> `handleFinish()` 一局答题生命周期。
- [ ] **第 2 站：词库与数据层**（← 下次从这里继续）
  - 文件：`src/data/index.js`、`grade1.js`、`grade2.js`、`grade3.js`、`pep.js`、`topics.js`、`bank.js`、`tarot.js`
- [ ] **第 3 站：首页选关与绘本 UI**
  - 文件：`src/style.css`、`AppHeader.vue`、`BookShelf.vue`、`UnitPanel.vue`、`TopicSection.vue`
- [ ] **第 4 站：核心答题引擎**
  - 文件：`src/utils/quiz.js`、`QuizBoard.vue`、`ResultCard.vue`
- [ ] **第 5 站：抽卡养成与声效系统**
  - 文件：`src/utils/storage.js`、`sound.js`、`toast.js`、`GachaView.vue`、`CollectionView.vue`、`TarotCardModal.vue`
- [ ] **第 6 站：开发面板与双端打包**
  - 文件：`DevTools.vue`、`vite.config.js`、`capacitor.config.json`、Go 静态服务
