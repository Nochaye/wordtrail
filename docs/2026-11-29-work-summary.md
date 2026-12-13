# 单词探险队（Word Trail）工作与源码学习总结 · 2026-11-29

> 本文档记录 2026-11-29 的上下文交接整理，以及**源码阅读导览第 1 站**与 **Vue 3 / JS 核心概念深度拆解**的学习成果，便于后续继续推进源码阅读与二次开发。

---

## 一、当日概览

| 项目 | 进展说明 |
| :--- | :--- |
| **代码仓库状态** | 无业务代码改动，继续保持最新提交 `9bdedf3`（网页端线上 `:8088` 与离线 APK 均已同步） |
| **项目交接与整理** | 完成 `docs/2026-11-28-work-summary.md` 阶段总结并执行 `/compact` 压缩上下文 |
| **源码阅读进度** | 完成 **第 1 站：全局鸟瞰 & 总调度室**（共 6 站），彻底打通 Vue 3 组件通信与基础语法核心机制 |

---

## 二、源码阅读 6 站总路线

| 站次 | 主题 | 涉及文件 | 状态 |
| :--- | :--- | :--- | :--- |
| **第 1 站** | **全局鸟瞰 & 总调度室** | `package.json`、`index.html`、`src/main.js`、`src/App.vue` | ✅ 已完成 |
| **第 2 站** | **词库与数据层** | `src/data/*`（课本、专项、塔罗数据） | ⏳ 待阅读 |
| **第 3 站** | **首页选关与绘本 UI** | `src/style.css`、`AppHeader`、`BookShelf`、`UnitPanel`、`TopicSection` | ⏳ 待阅读 |
| **第 4 站** | **核心答题引擎** | `src/utils/quiz.js`、`QuizBoard.vue`、`ResultCard.vue` | ⏳ 待阅读 |
| **第 5 站** | **抽卡养成与声效系统** | `storage.js`、`sound.js`、`toast.js`、`GachaView`、`CollectionView`、`TarotCardModal` | ⏳ 待阅读 |
| **第 6 站** | **开发面板与双端打包** | `DevTools.vue`、`vite.config.js`、`capacitor.config.json`、Go 静态服务 | ⏳ 待阅读 |

---

## 三、第 1 站源码核心收获

### 1. 技术栈与启动挂载流程
- **轻量选型（`package.json`）**：核心仅用 `vue`、`tailwindcss`、`swiper`、`lucide-vue-next`、`canvas-confetti` 与 `@capacitor/*`；刻意不引入 `vue-router` 和 `pinia`，保持体积轻、结构直白。
- **挂载原理（`index.html` → `src/main.js`）**：
  - `index.html` 中先放置空容器 `<div id="app"></div>` 并加载 `/src/main.js`。
  - `createApp(App).mount('#app')` 通过 CSS 选择器 `#app` 找到该容器，把 `App.vue` 及其所有子组件渲染成真实 DOM 塞入其中，并接管后续响应式更新。

### 2. 总调度室 `src/App.vue`
- **单状态机切页**：用 `const screen = ref('setup')`（`'setup' | 'quiz' | 'result' | 'gacha' | 'collection'`）配合 `<Transition>` + `v-if / v-else-if` 实现 5 个视图切换。
- **选关联动**：通过 `watch(seriesId, ...)` 与 `watch(bookIndex, ...)` 保证切换教材版本或翻书时自动重置到对应新书的第 1 单元，避免状态错位。
- **答题生命周期**：`startQuiz()` 调用 `makeRound()` 生成题目并切到 `'quiz'`；答题结束触发 `@finish` → `handleFinish()` 结算双星奖励并切到 `'result'`。

---

## 四、Vue 3 与 JS 核心概念笔记（答疑精华）

### 1. `.vue` 单文件结构与组件边界
- 每个 `.vue` 文件是三合一结构：`<script setup>`（JS 逻辑与数据）、`<template>`（HTML 画面）、`<style>`（CSS 样式）。
- `<script setup>` 是 Vue 3 的编译期语法糖：里面定义的顶层变量、函数与导入的子组件会自动暴露给 `<template>`，省去手写 `export default` 和 `return`。
- **内部 vs 外部的界线就是单个 `.vue` 文件**：谁在自己的 `<template>` 里包裹了谁，谁就是父组件；父子组件变量彼此隔离，必须通过正式接口通信。

### 2. JS 基础符号对照
- **对象 `{ key: value }`**：本质就是键值对集合（类似 Python 字典），只是 JS 允许普通英文键名省略引号，如 `{ type: Boolean, default: false }`。
- **数组 `[...]` 与字符串 `'...'`**：`defineProps(['inQuiz'])` 中必须加单引号，是因为需要把属性名本身作为字符串清单交给 Vue，而不是读取尚未定义的变量 `inQuiz`。

### 3. 父子组件通信（单向数据流）
以 `App.vue` 中挂载 `<DevTools>` 为例：
```html
<DevTools
  :in-quiz="screen === 'quiz'"
  @skip-quiz-perfect="skipQuizPerfect"
/>
```
- **父 → 子（`:属性="JS表达式"` + `defineProps`）**：
  - 冒号 `:`（`v-bind`）表示把引号内当成 JS 表达式实时求值并向下传入。
  - `defineProps(...)` 是 Vue 编译器内置指令，相当于 `<script setup>` 里用来声明外部参数的**“形参括号”**，返回只读的响应式属性对象（类似带实时监听的只读指针）。
- **子 → 父（`defineEmits` + `emit` + `@事件="函数"`）**：
  - 子组件内用 `defineEmits(['skip-quiz-perfect'])` 声明“广播喇叭”，时机到达时调用 `emit('skip-quiz-perfect')` 发出信号。
  - 父组件在子组件标签上用 `@skip-quiz-perfect="skipQuizPerfect"`（`v-on`）挂好监听器，收到信号后执行父组件自己的处理函数。
- **双向语法糖（`v-model:`）**：
  - `<UnitPanel v-model:difficulty="difficulty" />` 严格等价于 `:difficulty="difficulty"` 与 `@update:difficulty="val => difficulty = val"` 的合体简写。

### 4. 软件工程思维方法论沉淀
在拆解“答题中点击按钮跳过并满分”这一需求时，总结并印证了以下专业工程思维：
1. **自顶向下逐步求精（Stepwise Refinement）**：
   - 第一层（需求分析）：什么条件下触发什么业务行为；
   - 第二层（交互与数据流设计）：父管状态 → 下发给子 → 子发事件通知父修改（**单向数据流**）；
   - 第三层（代码实现）：映射到具体框架的 Props / Emits API。
2. **进阶工程三意识**：
   - **单一数据源（Single Source of Truth）**：用派生状态 `screen === 'quiz'` 实时计算，不额外维护容易不同步的布尔变量；
   - **边界异常防御（Edge Cases）**：如 `if (screen.value !== 'quiz' || !questions.value.length) return`；
   - **接口契约先行（Contract First）**：先定好子组件的输入（Props）和输出（Emits），保持组件解耦与可复用。

---

## 五、下一步计划
1. 进入源码导览 **第 2 站：词库与数据层（`src/data/`）**，看懂课本词库组织、整册随机闯关生成与图片资源映射。
2. 逐步推进第 3～6 站，并按需将 `docs/` 下的每日总结提交到 GitHub 留档。
