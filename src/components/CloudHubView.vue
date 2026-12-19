<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowLeft,
  Cloud,
  Download,
  Eye,
  EyeOff,
  Flame,
  Laptop,
  LogIn,
  LogOut,
  MessageCircle,
  RefreshCw,
  Server,
  Smartphone,
  Sparkles,
  Star,
  UserCheck,
  Volume2,
  X
} from 'lucide-vue-next'
import {
  authState,
  serverConfig,
  setServerOrigin,
  getActiveServerDisplay,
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
import StarMascotCat from './StarMascotCat.vue'

const emit = defineEmits(['back', 'go-wrong-book'])

const currentPlatform = detectCurrentPlatform()
const overview = ref(buildOfflineOverviewFallback())
const loadingOverview = ref(false)
const syncingAll = ref(false)
const exporting = ref(false)

/** 账号登录 / 注册与云服务器配置弹窗 */
const showAuthModal = ref(false)
const authMode = ref('login') // 'login' | 'register'
const showPassword = ref(false)
const submittingAuth = ref(false)
const formUsername = ref('')
const formPassword = ref('')
const formNickname = ref('')
const formGrade = ref('一年级（2）班')
const formServerOrigin = ref(serverConfig.customOrigin)
const showServerField = ref(false)

const ownedTarotCount = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const activeServerLabel = computed(() => getActiveServerDisplay())

const maxWrongBar = computed(() => {
  const list = overview.value?.topWrongWords || []
  return Math.max(1, ...list.map(i => Number(i.wrongCount) || 1))
})

const PLATFORM_MAP = {
  WEB: {
    key: 'WEB',
    title: 'Web 网页端',
    badge: '当前设备在线',
    tech: 'Vue 3 + Vite 6 + Tailwind CSS · Spring Boot 3 API',
    desc: '电脑浏览器与教室大屏直接访问，支持标准美式发音、实时云端同步、成绩排行与教研数据导出。',
    iconColor: 'var(--star-peach-text)',
    iconBg: 'var(--star-peach-soft)',
    icon: Laptop
  },
  ANDROID: {
    key: 'ANDROID',
    title: 'Android 客户端',
    badge: '当前设备在线',
    tech: 'Capacitor 原生封装 · 离线绘本词库 + 云端同步',
    desc: '平板与手机原生流畅运行，全量 SVG 绘本插画内置本地零流量秒开，联网后自动同步进度至云端服务器。',
    iconColor: '#10B981',
    iconBg: 'var(--star-emerald-soft)',
    icon: Smartphone
  },
  MINIPROGRAM: {
    key: 'MINIPROGRAM',
    title: '微信小程序端',
    badge: '当前设备在线',
    tech: '微信原生轻量端 · 共享 Spring Boot REST API',
    desc: '微信内即点即用，与网页端、安卓端共用同一账号体系，实时同步星星、塔罗图鉴与错词本。',
    iconColor: '#6366F1',
    iconBg: 'var(--star-indigo-soft)',
    icon: MessageCircle
  }
}

const activePlatformCard = computed(
  () => PLATFORM_MAP[currentPlatform] || PLATFORM_MAP.WEB
)

const lastSyncText = computed(() => {
  if (!authState.lastSyncAt) return '尚未同步'
  const d = new Date(authState.lastSyncAt)
  return Number.isNaN(d.getTime()) ? '刚刚' : d.toLocaleTimeString('zh-CN', { hour12: false })
})

function openAuthModal(mode = 'login', openServer = false) {
  playTap()
  authMode.value = mode
  showServerField.value = openServer || Boolean(serverConfig.customOrigin)
  formUsername.value = authState.user?.username || ''
  formPassword.value = ''
  formNickname.value = authState.user?.nickname || ''
  formGrade.value = authState.user?.gradeLabel || '一年级（2）班'
  formServerOrigin.value = serverConfig.customOrigin
  showAuthModal.value = true
}

async function handleAuthSubmit() {
  if (submittingAuth.value) return
  if (!formUsername.value.trim()) {
    pushToast('请输入登录账号', 'warn')
    return
  }
  if (!formPassword.value.trim()) {
    pushToast('请输入密码', 'warn')
    return
  }
  playConfirm()
  submittingAuth.value = true
  try {
    setServerOrigin(formServerOrigin.value)
    const res = await loginCloud({
      username: formUsername.value,
      password: formPassword.value,
      nickname: authMode.value === 'register' ? formNickname.value : '',
      gradeLabel: authMode.value === 'register' ? formGrade.value : ''
    })
    showAuthModal.value = false
    await refreshOverview(true)
    pushToast(
      res.offline
        ? `已保存本地账号「${res.user.nickname}」，云端服务器上线后自动同步`
        : `登录成功！欢迎回来，${res.user.nickname}`,
      'success'
    )
  } catch (err) {
    pushToast(err?.message || '登录失败，请检查账号或密码', 'warn')
  } finally {
    submittingAuth.value = false
  }
}

function handleSaveServerOnly() {
  playConfirm()
  setServerOrigin(formServerOrigin.value)
  showAuthModal.value = false
  refreshOverview(false)
}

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
function handleLogout() {
  playTap()
  logoutCloud()
  pushToast('已退出登录并清除本地会话', 'info')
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
        class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.4]" />
        <span>返回选关</span>
      </button>

      <div class="flex items-center gap-2">
        <span
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold border star-divider"
          :style="
            overview.isOfflineFallback
              ? 'background: var(--star-peach-soft); color: var(--star-text);'
              : 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
          "
        >
          <span
            class="w-2 h-2 rounded-full"
            :class="overview.isOfflineFallback ? 'bg-[#f59e0b]' : 'bg-[#10B981] animate-pulse'"
          />
          {{ overview.isOfflineFallback ? '离线容灾模式 · 本地可用' : 'Spring Boot 3 实时在线' }}
        </span>

        <button
          type="button"
          @click="playTap(); refreshOverview(false)"
          :disabled="loadingOverview"
          class="star-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loadingOverview ? 'animate-spin' : ''" />
          <span>刷新看板</span>
        </button>
      </div>
    </div>

    <!-- 上半区：当前终端同步卡片 + 真实账号登录区 -->
    <div class="star-card p-5 sm:p-7 relative overflow-hidden">
      <div
        class="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full opacity-35"
        style="background: radial-gradient(circle, rgba(99, 102, 241, 0.38), transparent 70%);"
        aria-hidden="true"
      />
      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <StarMascotCat variant="avatar" :awake-override="!overview.isOfflineFallback" />
          <div class="min-w-0 flex-1">
            <span class="ver-tag">
              <Cloud class="w-3.5 h-3.5" />
              云端同步中心 · {{ activePlatformCard.title }}
            </span>
            <h1 class="text-xl sm:text-3xl font-extrabold star-text mt-2 mb-1 tracking-tight">
              账号登录与学习资产云同步
            </h1>
            <p class="text-xs sm:text-sm font-medium star-muted m-0">
              登录后自动保存 JWT 会话，黄星、彩星、塔罗图鉴与错词本实时同步至后端服务器。
            </p>
          </div>
        </div>

        <button
          type="button"
          @click="handleSyncNow"
          :disabled="syncingAll"
          class="star-btn shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm sm:text-base whitespace-nowrap"
        >
          <RefreshCw class="w-4 h-4 stroke-[2.5]" :class="syncingAll ? 'animate-spin' : ''" />
          <span>立即云端同步</span>
        </button>
      </div>

      <!-- 单张大卡片：只突出展示当前正在使用的客户端 -->
      <div class="star-surface-2 p-4 sm:p-6 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex items-start gap-3.5 sm:gap-4 min-w-0">
          <span
            class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border star-divider shrink-0"
            :style="{ background: activePlatformCard.iconBg, color: activePlatformCard.iconColor }"
          >
            <component :is="activePlatformCard.icon" class="w-6 h-6 sm:w-7 sm:h-7" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2 mb-1">
              <h2 class="text-base sm:text-xl font-extrabold star-text m-0">
                {{ activePlatformCard.title }}
              </h2>
              <span class="ver-tag">{{ activePlatformCard.badge }}</span>
            </div>
            <p class="text-xs font-semibold star-muted mt-0 mb-1.5 break-words">
              {{ activePlatformCard.tech }}
            </p>
            <p class="text-xs sm:text-sm font-medium star-text-2 m-0 leading-relaxed max-w-2xl">
              {{ activePlatformCard.desc }}
            </p>
          </div>
        </div>

        <!-- 当前连接的后端服务器地址（部署云服务器后一键可改） -->
        <div class="shrink-0 flex flex-col md:items-end gap-1.5 min-w-0">
          <span class="star-well inline-flex items-center gap-1.5 px-3 py-1.5 !rounded-xl text-xs font-bold star-text-2 max-w-full">
            <Server class="w-3.5 h-3.5 text-[#10B981] shrink-0" />
            <span class="max-w-full sm:max-w-[220px] truncate">{{ activeServerLabel }}</span>
          </span>
          <button
            type="button"
            @click="openAuthModal('login', true)"
            class="text-xs font-bold hover:underline bg-transparent border-0 p-0 cursor-pointer self-start md:self-end"
            style="color: var(--star-indigo-text);"
          >
            配置云端服务器地址 →
          </button>
        </div>
      </div>

      <!-- 账号会话栏：已登录显示个人档案，未登录弹出正规登录/注册窗口 -->
      <div class="star-well p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            :style="
              authState.user
                ? 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
                : 'background: var(--star-peach-soft); color: var(--star-peach-text);'
            "
          >
            <UserCheck class="w-5 h-5" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <strong class="text-sm sm:text-base font-extrabold star-text truncate max-w-full">
                {{ authState.user ? `${authState.user.nickname}（@${authState.user.username}）` : '当前为本地访客模式' }}
              </strong>
              <span
                v-if="authState.user"
                class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0"
                :style="
                  authState.user.role === 'TEACHER'
                    ? 'background: var(--star-indigo-soft); color: var(--star-indigo-text);'
                    : 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
                "
              >
                {{ authState.user.role === 'TEACHER' ? '教师' : '学生' }} · {{ authState.user.gradeLabel }}
              </span>
            </div>
            <p class="text-xs font-semibold star-muted mt-1 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span class="inline-flex items-center gap-1">
                <Star class="w-3.5 h-3.5 fill-[#ffd43b] text-[#f59e0b]" />
                黄星 {{ rewardStore.yellowStars }}
              </span>
              <span class="inline-flex items-center gap-1">
                <Sparkles class="w-3.5 h-3.5 text-[#6366F1]" />
                彩星 {{ rewardStore.rainbowStars }}
              </span>
              <span>图鉴 {{ ownedTarotCount }}/{{ TAROT_CARDS.length }}</span>
              <span>上次同步：{{ lastSyncText }}</span>
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            v-if="!authState.user"
            type="button"
            @click="openAuthModal('login', false)"
            class="star-btn-indigo flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap"
          >
            <LogIn class="w-4 h-4" />
            <span>登录 / 注册云账号</span>
          </button>
          <template v-else>
            <button
              type="button"
              @click="openAuthModal('login', false)"
              class="star-btn-ghost flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap"
            >
              <LogIn class="w-3.5 h-3.5" />
              <span>切换账号</span>
            </button>
            <button
              type="button"
              @click="handleLogout"
              class="star-btn-danger flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 py-2 text-xs whitespace-nowrap"
            >
              <LogOut class="w-3.5 h-3.5" />
              <span>退出</span>
            </button>
          </template>
        </div>
      </div>
    </div>

    <!-- 下半区：高频错词榜 -->
    <div class="star-card p-4 sm:p-7">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-5">
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style="background: var(--star-peach-soft); color: var(--star-peach-text);"
          >
            <Flame class="w-5 h-5" />
          </span>
          <div class="min-w-0">
            <h2 class="text-lg sm:text-xl font-extrabold star-text m-0 tracking-tight">
              高频错词榜
            </h2>
            <p class="text-xs font-medium star-muted mt-0.5 mb-0">
              点击任意单词可听标准发音，集中攻克易错词
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            @click="handleExportCsv"
            :disabled="exporting"
            class="star-btn-ghost flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Download class="w-3.5 h-3.5" />
            <span>导出成绩单</span>
          </button>
          <button
            type="button"
            @click="playTap(); emit('go-wrong-book')"
            class="star-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
          >
            <span>进入错词本特训 →</span>
          </button>
        </div>
      </div>

      <div v-if="overview.topWrongWords?.length" class="space-y-2.5 sm:space-y-3">
        <div
          v-for="(w, idx) in overview.topWrongWords.slice(0, 8)"
          :key="w.word"
          class="star-surface-2 px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3"
        >
          <!-- 手机端第一行：序号 + 单词/中文/喇叭 + 错次；桌面端用 contents 展平为同一行 -->
          <div class="flex items-center justify-between gap-2 sm:contents">
            <div class="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-none">
              <span
                class="w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums"
                :style="
                  idx === 0
                    ? 'background: #fec195; color: #181818;'
                    : idx === 1
                      ? 'background: #cbd5e1; color: #181818;'
                      : idx === 2
                        ? 'background: #f59e0b; color: #181818;'
                        : 'background: var(--star-well); color: var(--star-muted);'
                "
              >
                {{ idx + 1 }}
              </span>

              <button
                type="button"
                @click="playTap(); speakWord(w.word)"
                class="inline-flex items-center gap-1.5 sm:gap-2 min-w-0 sm:w-[180px] text-left bg-transparent border-0 p-0 cursor-pointer"
                title="点击朗读单词"
              >
                <strong lang="en" class="text-sm sm:text-base font-extrabold star-text truncate">{{ w.word }}</strong>
                <span class="text-xs sm:text-sm font-medium star-muted shrink-0 truncate max-w-[84px]">{{ w.zh }}</span>
                <Volume2 class="w-4 h-4 text-[#6366F1] shrink-0" />
              </button>
            </div>

            <span class="sm:hidden text-xs font-extrabold shrink-0 tabular-nums whitespace-nowrap" style="color: var(--star-danger-text);">
              错 {{ w.wrongCount }} 次
            </span>
          </div>

          <span
            v-if="w.book"
            class="hidden md:inline-block star-well px-2.5 py-0.5 !rounded-full text-[11px] font-semibold star-muted shrink-0 max-w-[180px] truncate"
          >
            {{ w.book }}
          </span>

          <!-- 手机端独立进度条行（与单词左对齐）；桌面端占满中间自适应空间 -->
          <div class="flex items-center gap-3 sm:flex-1 min-w-0 pl-9 sm:pl-0">
            <div
              class="flex-1 h-2 sm:h-2.5 rounded-full overflow-hidden"
              style="background: var(--star-well);"
            >
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style="background: linear-gradient(90deg, #fec195, #f59e0b);"
                :style="{ width: Math.max(12, Math.round((w.wrongCount / maxWrongBar) * 100)) + '%' }"
              />
            </div>

            <span class="hidden sm:inline-block text-xs sm:text-sm font-extrabold w-16 text-right shrink-0 tabular-nums" style="color: var(--star-danger-text);">
              错 {{ w.wrongCount }} 次
            </span>
          </div>
        </div>
      </div>

      <p v-else class="text-center text-sm font-semibold star-muted py-8 m-0">
        暂无错词统计数据，去闯关练习后会自动更新。
      </p>
    </div>

    <!-- 正规账号登录 / 注册 & 云端服务器地址配置弹窗 -->
    <div
      v-if="showAuthModal"
      class="star-overlay"
      @click.self="showAuthModal = false"
    >
      <div
        class="anim-pop star-sheet w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 relative"
        role="dialog"
        aria-modal="true"
        aria-label="云端账号登录与注册"
      >
        <button
          type="button"
          @click="playTap(); showAuthModal = false"
          aria-label="关闭"
          class="icon-btn small absolute top-3.5 right-3.5"
        >
          <X class="w-4 h-4" />
        </button>

        <div class="flex items-center gap-3 pr-9 mb-4 min-w-0">
          <StarMascotCat variant="mini" :awake-override="true" />
          <div class="min-w-0 flex-1">
            <h2 class="text-lg font-extrabold star-text m-0">
              {{ authMode === 'register' ? '注册新学习账号' : '登录云端账号' }}
            </h2>
            <p class="text-xs font-medium star-muted mt-0.5 mb-0">
              登录信息将保存在本机，连接后端后自动跨端同步
            </p>
          </div>
        </div>

        <!-- 登录 / 注册切换 -->
        <div class="star-seg w-full mb-4">
          <button
            type="button"
            @click="playTap(); authMode = 'login'"
            class="star-seg-btn flex-1 py-1.5 text-xs sm:text-sm"
            :class="authMode === 'login' ? 'is-active' : ''"
          >
            账号登录
          </button>
          <button
            type="button"
            @click="playTap(); authMode = 'register'"
            class="star-seg-btn flex-1 py-1.5 text-xs sm:text-sm"
            :class="authMode === 'register' ? 'is-active' : ''"
          >
            新账号注册
          </button>
        </div>

        <form class="space-y-3" @submit.prevent="handleAuthSubmit">
          <div>
            <label class="block text-xs font-bold star-text-2 mb-1">学习账号</label>
            <input
              v-model="formUsername"
              type="text"
              autocomplete="username"
              placeholder="输入用户名（如 xiaoman 或自定义账号）"
              class="star-input text-sm"
            />
          </div>

          <div>
            <label class="block text-xs font-bold star-text-2 mb-1">密码</label>
            <div class="relative">
              <input
                v-model="formPassword"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="输入密码（内置账号默认 123456）"
                class="star-input text-sm pr-10"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 bg-transparent border-0 p-1 star-muted cursor-pointer"
                :aria-label="showPassword ? '隐藏密码' : '显示密码'"
              >
                <EyeOff v-if="showPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <template v-if="authMode === 'register'">
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block text-xs font-bold star-text-2 mb-1">昵称</label>
                <input
                  v-model="formNickname"
                  type="text"
                  placeholder="如：乐乐同学"
                  class="star-input text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-bold star-text-2 mb-1">年级 / 班级</label>
                <input
                  v-model="formGrade"
                  type="text"
                  placeholder="如：一年级（2）班"
                  class="star-input text-sm"
                />
              </div>
            </div>
          </template>

          <!-- 可展开：云端服务器地址配置 -->
          <div class="pt-1">
            <button
              type="button"
              @click="playTap(); showServerField = !showServerField"
              class="inline-flex items-center gap-1 text-xs font-bold bg-transparent border-0 p-0 cursor-pointer"
              style="color: var(--star-indigo-text);"
            >
              <Server class="w-3.5 h-3.5" />
              <span>{{ showServerField ? '收起云端服务器地址' : '配置云端服务器地址（部署后填写）' }}</span>
            </button>

            <div v-if="showServerField" class="mt-2 space-y-1.5">
              <input
                v-model="formServerOrigin"
                type="url"
                placeholder="例如 https://api.yourdomain.com（留空使用当前同源）"
                class="star-input text-xs font-mono"
              />
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] star-muted">不填则默认走当前网页同源 / 本地代理</span>
                <button
                  type="button"
                  @click="handleSaveServerOnly"
                  class="text-[11px] font-bold bg-transparent border-0 p-0 cursor-pointer"
                  style="color: var(--star-emerald-text);"
                >
                  仅保存地址
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            :disabled="submittingAuth"
            class="star-btn w-full py-3 text-sm sm:text-base mt-2"
          >
            {{ submittingAuth ? '正在验证并保存会话...' : authMode === 'register' ? '注册并登录' : '立即登录并保存' }}
          </button>
        </form>
      </div>
    </div>
  </section>
</template>
