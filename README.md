# 单词探险队 · Word Trail

面向小学一、二年级课堂的英语看词选图游戏。老师选教材和单元，学生轮流上台，在四张配有中文图注的图片中找出正确答案。电脑端左侧选书、右侧选单元，手机端上下排列，支持手指左右滑动换书。

## 开始使用

- **一键全栈启动（推荐）**　在仓库根目录双击 `start-fullstack.bat`，即可同时启动本地 Spring Boot 3 后端（`:8088`）与 Vue 3 前端热更新页面。
- **前端独立开发**　在仓库根目录运行 `npm install` 后执行 `npm run dev`，未启动后端时会自动降级使用浏览器本地存储运行。
- **构建静态版**　运行 `npm run build` 生成纯静态目录 `dist/`，可直接配合本地后端或用 `python -m http.server 8000 --directory dist` 本地预览。

## 技术架构与开源组件

前端基于 **Vue 3 + Vite** 模块化构建，打包后输出纯静态文件，不增加服务器运行负担：

- **Vue 3 + Vite**：组件化拆分界面与逻辑，开发期热更新，上线一键打包 `dist/`。
- **Tailwind CSS v4**：响应式布局与立体按压交互样式。
- **Swiper.js**：3D 封面流书架，支持电脑拖拽/箭头与手机触摸滑动切换课本。
- **Lucide Icons / canvas-confetti**：清晰矢量图标与通关礼花庆祝动效。
- **Web Speech API**：支持点击喇叭按钮朗读英文单词发音。

## 教材与玩法

教材选用人教新起点《英语（一年级起点）》一年级上、下册及二年级上、下册。一年级上册首单元为 *School*。四册共 24 个教学单元，收录 142 个可配图的词和短语。颜色、动物、水果另设专项，餐桌食物与交通工具可在「更多练习」中找到。

教材测试会打乱所选单元的全部图题。专项每次最多抽 8 题。单选点图即提交，多选选好后点确认。每题 10 分，多选需要全部选对；答错得 0 分，页面标记正确图片和选项，约 3.5 秒后进入下一题。结束时显示总分和错词。成绩只保存在当前页面，刷新后重新开始。基础难度可查看提示图，挑战难度独立作答。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `src/App.vue` | 顶层页面状态管理（选关 / 答题 / 结算） |
| `src/components/BookShelf.vue` | Swiper 3D 书架组件（四册教材滑动切换） |
| `src/components/UnitPanel.vue` | 单元网格、难度选择、词表预览与开考栏 |
| `src/components/TopicSection.vue` | 颜色/动物/水果专项与「更多练习」入口 |
| `src/components/QuizBoard.vue` | 看词选图答题板、单词朗读、提示图与判分 |
| `src/components/ResultCard.vue` | 通关结算、星级评价、礼花动效与错词回顾 |
| `src/data/` | 四册教材及专项题库数据（ES 模块） |
| `src/utils/quiz.js` | 组题、判分与语音朗读工具函数 |
| `public/art/`、`public/covers/` | 离线插画、教材封面与来源署名页 |
| `dist/` | `npm run build` 生成的纯静态部署产物 |
| `deploy/` | Linux 静态文件服务及 systemd 配置 |

新增词条时填写英文 `word`、当前单元中的中文词义 `zh` 和两张不同的本地 `images`。同一单元至少准备四个可区分的词；需要排除歧义时，为词条设置 `distractors`，列出至少三个同单元干扰词。

## 部署与核对版本

任意静态 Web 服务器均可托管整个 `dist/`。本次 Linux 部署由 `wordtrail.service` 管理，监听 HTTP 8088。每个版本存放在 `/opt/wordtrail/releases/<完整提交号>/`，其中包含 `dist/` 和编译后的 `wordtrail`。服务从 `/opt/wordtrail/current` 启动。

在目标 Linux 架构上可用 `go build -o wordtrail deploy/serve.go` 编译服务。将程序和 `dist/` 放入新的版本目录后，切换 `current` 软链接并重启服务。首次安装还需将 `deploy/wordtrail.service` 放入 `/etc/systemd/system/`，执行 `systemctl daemon-reload` 和 `systemctl enable --now wordtrail`。

```sh
systemctl status wordtrail
readlink -f /opt/wordtrail/current
curl -I http://127.0.0.1:8088/
```

双端验收时，手机竖屏滑动换书，电脑用箭头切换，确认两个端都刷新出对应六个单元。各做一道单选和多选，检查中文图注、错误提示及最终分数。
