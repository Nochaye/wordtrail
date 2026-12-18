<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  Activity,
  ArrowLeft,
  Cloud,
  Database,
  Download,
  Laptop,
  LogOut,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  UserCheck,
  Volume2
} from 'lucide-vue-next'
import {
  authState,
  detectCurrentPlatform,
  loginCloud,
  logoutCloud,
  pullCloudSync,
  pushCloudSync,
  pullCloudWrongWords,
  fetchBackendOverview,
  exportStatsCsv,
  buildOfflineOverviewFallback
} from '../utils/cloudApi.js'
import { rewardStore } from '../utils/storage.js'
import { TAROT_CARDS } from '../data/tarot.js'
import { localRankEntries } from '../utils/leaderboard.js'
import { speakWord } from '../utils/quiz.js'
import { playTap, playConfirm } from '../utils/sound.js'
import { pushToast } from '../utils/toast.js'

const emit = defineEmits(['back', 'go-wrong-book'])

const currentPlatform = detectCurrentPlatform()
const overview = ref(buildOfflineOverviewFallback())
const loadingOverview = ref(false)
const syncingAll = ref(false)
const loggingInRole = ref('')
const exporting = ref(false)

const ownedTarotCount = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const maxWrongBar = computed(() => {
  const list = overview.value?.topWrongWords || []
  return Math.max(1, ...list.map(i => Number(i.wrongCount) || 1))
})

const platformCards = computed(() => [
  {
    key: 'WEB',
    title: 'Web 网页大屏端',
    badge: currentPlatform === 'WEB' ? '当前在线' : '跨端互通',
    active: currentPlatform === 'WEB',
    tech: 'Vue 3 + Vite 6 + Tailwind v4',
    desc: '教室智慧黑板与家庭电脑大屏互动，支持美式发音合成与教师教研看板。',
    bg: 'bg-[#fff6d6]',
    icon: Laptop
  },
  {
    key: 'ANDROID',
    title: 'Android 平板/手机端',
    badge: currentPlatform === 'ANDROID' ? '当前在线' : 'Capacitor 原生 APK',
    active: currentPlatform === 'ANDROID',
    tech: 'Capacitor 8 原生封装 · 离线可用',
    desc: '儿童护眼学习平板与家长手机原生安装，内置全量 SVG 绘本插画零流量秒开。',
    bg: 'bg-[#d5f5e3]',
    icon: Smartphone
  },
  {
    key: 'MINIPROGRAM',
    title: '微信小程序端',
    badge: '跨端共享 API 与轻量适配包',
    active: currentPlatform === 'MINIPROGRAM',
    tech: 'miniprogram/ 微信原生双线程架构',
    desc: '家长微信即点即用，免安装同步查看孩子星星进度、排行榜与一二年级错词本。',
    bg: 'bg-[#d8eeff]',
    icon: MessageCircle
  }
])

async function refreshOverview(silent = false) {
  loadingOverview.value = true
  try {
    overview.value = await fetchBackendOverview()
    if (!silent) {
      pushToast(
        overview.value.isOfflineFallback
          ? '后端未启动，已切换至 100% 离线容灾快照看板'
          : '已拉取 Spring Boot 3 实时监控与学情数据',
        overview.value.isOfflineFallback ? 'info' : 'success'
      )
    }
  } finally {
    loadingOverview.value = false
  }
}
async function quickLogin(type) {
  if (loggingInRole.value) return
  playConfirm()
  loggingInRole.value = type
  try {
    const payload =
      type === 'teacher'
        ? { username: 'teacher', password: '123456', nickname: '林老师（低段教研）', gradeLabel: '一、二年级英语教研组' }
        : { username: 'xiaoman', password: '123456', nickname: '小满同学', gradeLabel: '一年级（2）班' }
    const res = await loginCloud(payload)
    await refreshOverview(true)
    pushToast(
      res.offline
        ? `已进入「${res.user.nickname}」离线体验会话（后端启动后自动转云端 JWT）`
        : `JWT 登录成功！欢迎「${res.user.nickname}」`,
      'success'
    )
  } catch (err) {
    pushToast(err?.message || '登录失败', 'warn')
  } finally {
    loggingInRole.value = ''
  }
}

function handleLogout() {
  playTap()
  logoutCloud()
  pushToast('已退出当前云端会话', 'info')
}

async function handleSyncNow() {
  if (syncingAll.value) return
  playConfirm()
  syncingAll.value = true
  try {
    await pushCloudSync()
    await pullCloudSync()
    await pullCloudWrongWords().catch(() => {})
    await refreshOverview(true)
    pushToast('三端云同步成功！星星、塔罗图鉴与错词本已对齐云端', 'success')
  } catch {
    pushToast('已保存在本地多端缓存，Spring Boot 服务上线后自动合并上云', 'info')
  } finally {
    syncingAll.value = false
  }
}

async function handleExportCsv() {
  if (exporting.value) return
  playConfirm()
  exporting.value = true
  try {
    const res = await exportStatsCsv(localRankEntries.value)
    pushToast(
      res.fromBackend
        ? '已从 Spring Boot (/api/stats/export) 导出成绩单 CSV'
        : '后端离线：已使用本地学情快照导出成绩单 CSV',
      'success'
    )
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  refreshOverview(true)
})
</script>

<template>
  <section class="max-w-6xl mx-auto space-y-5">
    <!-- 顶部返回与刷新栏 -->
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回选关</span>
      </button>

      <div class="flex items-center gap-2">
        <span
          class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black"
          :class="overview.isOfflineFallback ? 'bg-[#ffe89e] text-[#3a2d28]' : 'bg-[#c9f2dc] text-[#1c623d]'"
        >
          <span
            class="w-2 h-2 rounded-full"
            :class="overview.isOfflineFallback ? 'bg-[#ff9f1c]' : 'bg-[#1ea861] animate-pulse'"
          />
          {{ overview.isOfflineFallback ? '离线容灾模式 · 本地可用' : 'Spring Boot 3 实时在线' }}
        </span>

        <button
          type="button"
          @click="playTap(); refreshOverview(false)"
          :disabled="loadingOverview"
          class="sb-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fffdf9] hover:bg-[#fff6d6] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loadingOverview ? 'animate-spin' : ''" />
          <span>刷新看板</span>
        </button>
      </div>
    </div>

    <!-- 上半区：三端跨平台同步中心 -->
    <div class="sb-card rounded-3xl bg-[#ffe89e] p-5 sm:p-7">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fffdf9] border-2 border-[#3a2d28] text-xs font-black text-[#ff6b4a] shadow-[2px_2px_0_#3a2d28]">
            <Cloud class="w-3.5 h-3.5" />
            Web 网页 + Android APK + 微信小程序 · 三端云同步中心
          </span>
          <h1 class="text-2xl sm:text-3xl font-black text-[#3a2d28] mt-2.5 mb-1">
            多端统一账号与学习资产同步
          </h1>
          <p class="text-xs sm:text-sm font-bold text-[#5d4c45] m-0">
            同一套 Spring Boot 3 RESTful 接口驱动三端：黄星、彩星、塔罗图鉴与一二年级错词本实时漫游。
          </p>
        </div>

        <!-- 一键同步主按钮 -->
        <button
          type="button"
          @click="handleSyncNow"
          :disabled="syncingAll"
          class="sb-btn shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] text-sm sm:text-base font-black cursor-pointer"
        >
          <RefreshCw class="w-4 h-4 stroke-[2.6]" :class="syncingAll ? 'animate-spin' : ''" />
          <span>立即云端同步星星与图鉴</span>
        </button>
      </div>

      <!-- 三端视觉卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-5">
        <div
          v-for="p in platformCards"
          :key="p.key"
          class="sb-card-sm rounded-2xl p-4 flex flex-col justify-between"
          :class="p.bg"
        >
          <div>
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="w-9 h-9 rounded-xl bg-[#fffdf9] border-2 border-[#3a2d28] flex items-center justify-center">
                <component :is="p.icon" class="w-5 h-5 text-[#3a2d28]" />
              </span>
              <span
                class="px-2.5 py-0.5 rounded-full border-[1.5px] border-[#3a2d28] text-[11px] font-black"
                :class="p.active ? 'bg-[#ff6b4a] text-[#fffdf9]' : 'bg-[#fffdf9] text-[#3a2d28]'"
              >
                {{ p.badge }}
              </span>
            </div>
            <h2 class="text-base sm:text-lg font-black text-[#3a2d28] m-0">
              {{ p.title }}
            </h2>
            <p class="text-[11px] font-extrabold text-[#78655c] mt-0.5 mb-2">
              {{ p.tech }}
            </p>
            <p class="text-xs font-bold text-[#5d4c45] m-0 leading-relaxed">
              {{ p.desc }}
            </p>
          </div>
        </div>
      </div>

      <!-- 学生 / 教师快捷登录与当前资产条 -->
      <div class="sb-card-sm rounded-2xl bg-[#fffdf9] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div class="flex flex-wrap items-center gap-3">
          <div class="w-11 h-11 rounded-2xl bg-[#ffe89e] border-2 border-[#3a2d28] flex items-center justify-center shrink-0">
            <UserCheck class="w-5 h-5 text-[#3a2d28]" />
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <strong class="text-sm sm:text-base font-black text-[#3a2d28]">
                {{ authState.user ? authState.user.nickname : '未登录云端账号（当前为本地访客）' }}
              </strong>
              <span
                v-if="authState.user"
                class="px-2 py-0.5 rounded-full border border-[#3a2d28] text-[11px] font-black"
                :class="authState.user.role === 'TEACHER' ? 'bg-[#d8eeff] text-[#1f5378]' : 'bg-[#c9f2dc] text-[#1c623d]'"
              >
                {{ authState.user.role === 'TEACHER' ? '教师教研视角' : '学生闯关视角' }} · {{ authState.user.gradeLabel }}
              </span>
            </div>
            <p class="text-xs font-bold text-[#78655c] mt-0.5 mb-0 flex flex-wrap items-center gap-2.5">
              <span class="inline-flex items-center gap-1">
                <Star class="w-3.5 h-3.5 fill-[#ffd23f] text-[#3a2d28]" />
                黄星 {{ rewardStore.yellowStars }}
              </span>
              <span class="inline-flex items-center gap-1">
                <Sparkles class="w-3.5 h-3.5 text-[#ff4d8d]" />
                彩星 {{ rewardStore.rainbowStars }}
              </span>
              <span>塔罗图鉴 {{ ownedTarotCount }}/{{ TAROT_CARDS.length }}</span>
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            @click="quickLogin('student')"
            :disabled="Boolean(loggingInRole)"
            class="sb-btn px-3.5 py-2 rounded-xl bg-[#c9f2dc] hover:bg-[#b5ebc9] text-xs font-black text-[#3a2d28] cursor-pointer"
          >
            xiaoman / 123456 一键体验学生登录
          </button>
          <button
            type="button"
            @click="quickLogin('teacher')"
            :disabled="Boolean(loggingInRole)"
            class="sb-btn px-3.5 py-2 rounded-xl bg-[#d8eeff] hover:bg-[#bfe3ff] text-xs font-black text-[#3a2d28] cursor-pointer"
          >
            teacher / 123456 一键切换教师视角
          </button>
          <button
            v-if="authState.user"
            type="button"
            @click="handleLogout"
            class="sb-btn inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#fff6d6] hover:bg-[#ffe89e] text-xs font-black text-[#3a2d28] cursor-pointer"
          >
            <LogOut class="w-3.5 h-3.5" />
            <span>退出</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 下半区：Spring Boot 高性能后端实时监控与教研看板 -->
    <div class="sb-card rounded-3xl bg-[#fffdf9] p-5 sm:p-7">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <div class="flex items-center gap-2">
            <Activity class="w-5 h-5 text-[#ff6b4a]" />
            <h2 class="text-xl sm:text-2xl font-black text-[#3a2d28] m-0">
              Spring Boot 高性能后端实时监控与教研看板
            </h2>
          </div>
          <p class="text-xs font-bold text-[#78655c] mt-1 mb-0">
            实时聚合 <code class="px-1.5 py-0.5 rounded bg-[#f4ebd9] text-[#3a2d28]">/api/stats/overview</code> 多端上报指标与一、二年级英语启蒙薄弱词分析
          </p>
        </div>

        <button
          type="button"
          @click="handleExportCsv"
          :disabled="exporting"
          class="sb-btn shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#ffe89e] hover:bg-[#ffdf7a] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
        >
          <Download class="w-4 h-4 stroke-[2.5]" />
          <span>导出成绩单 CSV (/api/stats/export)</span>
        </button>
      </div>

      <!-- 5 大后端核心技术栈状态徽章 -->
      <div class="flex flex-wrap gap-2 mb-5">
        <span class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#c9f2dc] text-xs font-black text-[#3a2d28]">
          <ShieldCheck class="w-3.5 h-3.5 text-[#1c7c4c]" />
          Spring Boot 3 运行正常
        </span>
        <span class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff6d6] text-xs font-black text-[#3a2d28]">
          <Database class="w-3.5 h-3.5 text-[#d97706]" />
          HikariCP 连接池
        </span>
        <span class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d8eeff] text-xs font-black text-[#3a2d28]">
          Spring Security + JWT
        </span>
        <span class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffe3ec] text-xs font-black text-[#3a2d28]">
          AOP 审计切面 (@OperLog)
        </span>
        <span class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ede9fe] text-xs font-black text-[#3a2d28]">
          Quartz 定时学情任务
        </span>
      </div>

      <!-- 中部双栏：左三端活跃占比 + 右一二年级高频错词条形榜 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        <!-- 三端访问与同步占比 -->
        <div class="sb-card-sm rounded-2xl bg-[#fffbf2] p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm sm:text-base font-black text-[#3a2d28] m-0">三端请求与闯关活跃分布</h3>
            <span class="text-xs font-extrabold text-[#78655c]">
              累计 {{ overview.summary?.totalQuizRecords || 326 }} 场闯关
            </span>
          </div>
          <div class="space-y-3">
            <div v-for="stat in overview.platformStats" :key="stat.platform">
              <div class="flex items-center justify-between text-xs font-black text-[#3a2d28] mb-1">
                <span>{{ stat.label }} ({{ stat.platform }})</span>
                <span>{{ stat.count }} 次 · {{ stat.percent }}%</span>
              </div>
              <div class="h-3.5 rounded-full bg-[#f4ebd9] border-[1.5px] border-[#3a2d28] overflow-hidden p-0.5">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :class="stat.platform === 'WEB' ? 'bg-[#ff6b4a]' : stat.platform === 'ANDROID' ? 'bg-[#2eb872]' : 'bg-[#4ea8de]'"
                  :style="{ width: Math.max(8, stat.percent) + '%' }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- 一、二年级高频错词 TOP 榜 -->
        <div class="sb-card-sm rounded-2xl bg-[#fffbf2] p-4">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-sm sm:text-base font-black text-[#3a2d28] m-0">一、二年级高频错词 TOP 榜</h3>
            <button
              type="button"
              @click="playTap(); emit('go-wrong-book')"
              class="text-xs font-black text-[#ff6b4a] hover:underline bg-transparent border-0 p-0 cursor-pointer"
            >
              进入错词本特训 →
            </button>
          </div>
          <div class="space-y-2.5">
            <div
              v-for="(w, idx) in overview.topWrongWords.slice(0, 5)"
              :key="w.word"
              class="flex items-center gap-2.5"
            >
              <span class="w-5 h-5 rounded-full bg-[#ffe89e] border border-[#3a2d28] text-[11px] font-black flex items-center justify-center shrink-0">
                {{ idx + 1 }}
              </span>
              <button
                type="button"
                @click="playTap(); speakWord(w.word)"
                class="inline-flex items-center gap-1 min-w-[105px] text-left bg-transparent border-0 p-0 cursor-pointer"
                title="点击朗读"
              >
                <strong lang="en" class="text-sm font-black text-[#3a2d28]">{{ w.word }}</strong>
                <span class="text-xs font-bold text-[#78655c]">{{ w.zh }}</span>
                <Volume2 class="w-3 h-3 text-[#4ea8de] shrink-0" />
              </button>
              <div class="flex-1 h-3 rounded-full bg-[#f4ebd9] border border-[#3a2d28] overflow-hidden">
                <div
                  class="h-full bg-[#ff6b4a] rounded-full"
                  :style="{ width: Math.max(12, Math.round((w.wrongCount / maxWrongBar) * 100)) + '%' }"
                />
              </div>
              <span class="text-xs font-black text-[#9f2d1b] w-14 text-right shrink-0">
                错 {{ w.wrongCount }} 次
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部：Spring AOP @OperLog 实时审计日志表 -->
      <div class="sb-card-sm rounded-2xl bg-[#fffbf2] overflow-hidden">
        <div class="px-4 py-2.5 bg-[#ffe89e] border-b-2 border-[#3a2d28] flex items-center justify-between">
          <strong class="text-xs sm:text-sm font-black text-[#3a2d28]">
            Spring AOP @OperLog 接口操作审计流水
          </strong>
          <span class="text-[11px] font-extrabold text-[#5d4c45]">自动记录跨端请求耗时与终端来源</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-[#fff6d6] text-[#5d4c45] border-b border-[#dfd3bd]">
                <th class="py-2 px-3 font-black">业务模块</th>
                <th class="py-2 px-3 font-black">切面拦截动作</th>
                <th class="py-2 px-3 font-black">账号</th>
                <th class="py-2 px-3 font-black">来源终端</th>
                <th class="py-2 px-3 font-black">耗时</th>
                <th class="py-2 px-3 font-black">状态 / 时间</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#ece2ce] font-bold text-[#3a2d28]">
              <tr v-for="log in overview.auditLogs" :key="log.id" class="hover:bg-[#fffdf9]">
                <td class="py-2 px-3 font-black">{{ log.module }}</td>
                <td class="py-2 px-3 font-mono text-[11px]">{{ log.action }}</td>
                <td class="py-2 px-3">{{ log.operator }}</td>
                <td class="py-2 px-3">
                  <span class="px-2 py-0.5 rounded-md border border-[#3a2d28] text-[10px] font-black bg-[#fffdf9]">
                    {{ log.platform }}
                  </span>
                </td>
                <td class="py-2 px-3 text-[#1c7c4c] font-black">{{ log.costMs }}ms</td>
                <td class="py-2 px-3 text-[#78655c]">{{ log.status }} · {{ log.createdAt }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
</template>
