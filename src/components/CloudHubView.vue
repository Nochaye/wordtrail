<script setup>
import { computed, onMounted, ref, watch } from 'vue'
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
  syncAll, pendingCount, syncError, canExportCloud,
  fetchBackendOverview,
  exportStatsCsv,
  buildOfflineOverviewFallback
} from '../utils/cloudApi.js'
import { checkSession, sessionVersion } from '../utils/session.js'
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
watch(sessionVersion, () => { overview.value = buildOfflineOverviewFallback() })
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
    title: '网页端',
    badge: '当前端',
    iconColor: 'var(--star-peach-text)',
    iconBg: 'var(--star-peach-soft)',
    icon: Laptop
  },
  ANDROID: {
    key: 'ANDROID',
    title: '安卓端',
    badge: '当前端',
    iconColor: '#10B981',
    iconBg: 'var(--star-emerald-soft)',
    icon: Smartphone
  },
  MINIPROGRAM: {
    key: 'MINIPROGRAM',
    title: '小程序',
    badge: '当前端',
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
      mode: authMode.value,
      username: formUsername.value,
      password: formPassword.value,
      nickname: authMode.value === 'register' ? formNickname.value : '',
      gradeLabel: authMode.value === 'register' ? formGrade.value : ''
    })
    formPassword.value = ''
    showAuthModal.value = false
    const version = sessionVersion.value
    await refreshOverview(true)
    checkSession(version)
    pushToast(
      `登录成功！欢迎回来，${res.user.nickname}`,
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
  try {
    setServerOrigin(formServerOrigin.value)
  } catch (err) {
    pushToast(err.message, 'warn')
    return
  }
  formPassword.value = ''
  showAuthModal.value = false
  refreshOverview(false)
}

async function refreshOverview(silent = false) {
  loadingOverview.value = true
  try {
    const version = sessionVersion.value
    const current = await fetchBackendOverview()
    if (version !== sessionVersion.value) return
    overview.value = current
    if (!silent) {
      pushToast(
        overview.value.isOfflineFallback
          ? '云端统计不可用，当前显示本机错词'
          : '已刷新云端错词榜',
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
  refreshOverview(true)
  pushToast('已退出登录并清除本地会话', 'info')
}

async function handleSyncNow() {
  if (!authState.user) return openAuthModal()
  if (syncingAll.value) return
  const version = sessionVersion.value
  playConfirm()
  syncingAll.value = true
  try {
    await syncAll()
    checkSession(version)
    await refreshOverview(true)
    checkSession(version)
    pushToast('星星、塔罗图鉴与错词本已同步', 'success')
  } catch (err) {
    pushToast(err.message || '同步失败，请稍后再试', 'warn')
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
        ? '已导出云榜前 100 名 CSV'
        : '已导出本地成绩单 CSV',
      'success'
    )
  } catch (err) {
    pushToast(err.message, 'warn')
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
        <span>返回</span>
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
          {{ overview.isOfflineFallback ? '本地' : '在线' }}
        </span>

        <button
          type="button"
          @click="playTap(); refreshOverview(false)"
          :disabled="loadingOverview"
          class="star-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="loadingOverview ? 'animate-spin' : ''" />
          <span>刷新</span>
        </button>
      </div>
    </div>

    <!-- 上半区：当前终端同步卡片 + 真实账号登录区 -->
    <div class="star-card p-4 sm:p-6 relative overflow-hidden">
      <div
        class="pointer-events-none absolute -right-14 -top-14 w-48 h-48 rounded-full opacity-35"
        style="background: radial-gradient(circle, rgba(99, 102, 241, 0.38), transparent 70%);"
        aria-hidden="true"
      />
      <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 mb-4">
        <div class="flex items-center gap-3.5 min-w-0">
          <StarMascotCat variant="avatar" :awake-override="!overview.isOfflineFallback" />
          <div class="min-w-0 flex-1 flex flex-wrap items-center gap-3">
            <h1 class="text-2xl sm:text-3xl font-extrabold star-text m-0 leading-none tracking-tight">
              云端同步
            </h1>
            <span class="ver-tag">
              <Cloud class="w-3.5 h-3.5 shrink-0" />
              <span>{{ activePlatformCard.title }}</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          @click="handleSyncNow"
          :disabled="syncingAll"
          class="star-btn w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 text-sm sm:text-base whitespace-nowrap"
        >
          <RefreshCw class="w-4 h-4 stroke-[2.5]" :class="syncingAll ? 'animate-spin' : ''" />
          <span>立即同步</span>
        </button>
      </div>

      <!-- 单张大卡片：只突出展示当前正在使用的客户端 -->
      <div class="star-surface-2 p-4 sm:p-5 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div class="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <span
            class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border star-divider shrink-0"
            :style="{ background: activePlatformCard.iconBg, color: activePlatformCard.iconColor }"
          >
            <component :is="activePlatformCard.icon" class="w-6 h-6 sm:w-7 sm:h-7" />
          </span>
          <div class="min-w-0 flex-1 flex flex-wrap items-center gap-2.5">
            <h2 class="text-lg sm:text-xl font-extrabold star-text m-0 leading-none tracking-tight">
              {{ activePlatformCard.title }}
            </h2>
            <span class="ver-tag">{{ activePlatformCard.badge }}</span>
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
            修改地址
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
                {{ authState.user ? `${authState.user.nickname}（@${authState.user.username}）` : '访客模式' }}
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
                {{ authState.user.role === 'ADMIN' ? '管理员' : authState.user.role === 'TEACHER' ? '教师' : '学生' }} · {{ authState.user.gradeLabel }}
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
              <span>{{ pendingCount ? pendingCount + ' 项待同步' : syncError ? '同步失败' : '同步 ' + lastSyncText }}</span>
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
            <span>登录 / 注册</span>
          </button>
          <template v-else>
            <button
              type="button"
              @click="openAuthModal('login', false)"
              class="star-btn-ghost flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap"
            >
              <LogIn class="w-3.5 h-3.5" />
              <span>切换</span>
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

    <!-- 下半区：错词榜 -->
    <div class="star-card p-4 sm:p-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div class="flex items-center gap-3 min-w-0">
          <span
            class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style="background: var(--star-peach-soft); color: var(--star-peach-text);"
          >
            <Flame class="w-4.5 h-4.5" />
          </span>
          <h2 class="text-xl sm:text-2xl font-extrabold star-text m-0 leading-none tracking-tight">
            {{ overview.isOfflineFallback ? '本机错词' : '云端错词榜' }}
          </h2>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            @click="handleExportCsv"
            :disabled="exporting"
            class="star-btn-ghost flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap"
          >
            <Download class="w-3.5 h-3.5" />
            <span>{{ canExportCloud ? '导出云榜前 100' : '导出本地榜' }}</span>
          </button>
          <button
            type="button"
            @click="playTap(); emit('go-wrong-book')"
            class="star-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
          >
            <span>去特训</span>
          </button>
        </div>
      </div>

      <div v-if="overview.topWrongWords?.length" class="space-y-2.5 sm:space-y-3">
        <div
          v-for="(w, idx) in overview.topWrongWords.slice(0, 8)"
          :key="[w.word, w.zh, w.book].join('|')"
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
        暂无错词数据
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
              {{ authMode === 'register' ? '注册' : '登录' }}
            </h2>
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
            登录
          </button>
          <button
            type="button"
            @click="playTap(); authMode = 'register'"
            class="star-seg-btn flex-1 py-1.5 text-xs sm:text-sm"
            :class="authMode === 'register' ? 'is-active' : ''"
          >
            注册
          </button>
        </div>

        <form class="space-y-3" @submit.prevent="handleAuthSubmit">
          <div>
            <label class="block text-xs font-bold star-text-2 mb-1">账号</label>
            <input
              v-model="formUsername"
              type="text"
              autocomplete="username"
              placeholder="输入账号"
              class="star-input text-sm"
            />
          </div>

          <div>
            <label class="block text-xs font-bold star-text-2 mb-1">密码</label>
            <div class="relative">
              <input
                v-model="formPassword"
                :type="showPassword ? 'text' : 'password'"
                :autocomplete="authMode === 'register' ? 'new-password' : 'current-password'"
                placeholder="输入密码"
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
                  placeholder="输入昵称"
                  class="star-input text-sm"
                />
              </div>
              <div>
                <label class="block text-xs font-bold star-text-2 mb-1">班级</label>
                <input
                  v-model="formGrade"
                  type="text"
                  placeholder="如 一年二班"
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
              <span>{{ showServerField ? '收起地址' : '服务器地址' }}</span>
            </button>

            <div v-if="showServerField" class="mt-2 space-y-1.5">
              <input
                v-model="formServerOrigin"
                type="url"
                placeholder="https://..."
                class="star-input text-xs font-mono"
              />
              <div class="flex items-center justify-end gap-2">
                <button
                  type="button"
                  @click="handleSaveServerOnly"
                  class="text-[11px] font-bold bg-transparent border-0 p-0 cursor-pointer"
                  style="color: var(--star-emerald-text);"
                >
                  保存地址
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            :disabled="submittingAuth"
            class="star-btn w-full py-3 text-sm sm:text-base mt-2"
          >
            {{ submittingAuth ? '处理中...' : authMode === 'register' ? '注册' : '登录' }}
          </button>
        </form>
      </div>
    </div>
  </section>
</template>
