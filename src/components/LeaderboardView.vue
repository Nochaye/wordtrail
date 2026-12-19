<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ArrowLeft, Trophy, Cloud, RefreshCw, Trash2, Sparkles } from 'lucide-vue-next'
import {
  localRankEntries,
  deleteLocalEntry,
  fetchCloudLeaderboard,
  formatRankDate
} from '../utils/leaderboard.js'
import { playTap, playConfirm } from '../utils/sound.js'
import { pushToast } from '../utils/toast.js'

const props = defineProps({
  initialTab: { type: String, default: 'local' }
})

const emit = defineEmits(['back'])

const activeTab = ref(props.initialTab === 'cloud' ? 'cloud' : 'local')
const cloudEntries = ref([])
const loadingCloud = ref(false)
const cloudError = ref('')
const refreshing = ref(false)

/** 长按删除状态（仅本地排行榜） */
const pressingId = ref(null)
const pendingDelete = ref(null)
let pressTimer = null
let touchStartX = 0
let touchStartY = 0

const currentEntries = computed(() =>
  activeTab.value === 'local' ? localRankEntries.value : cloudEntries.value
)

function clearPressTimer() {
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
  pressingId.value = null
}

function startLongPress(entry, ev) {
  if (activeTab.value !== 'local') return
  clearPressTimer()
  pressingId.value = entry.id

  if (ev.touches && ev.touches[0]) {
    touchStartX = ev.touches[0].clientX
    touchStartY = ev.touches[0].clientY
  }

  pressTimer = setTimeout(() => {
    pressingId.value = null
    pendingDelete.value = entry
    playTap()
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(25)
    }
  }, 600)
}

function handleTouchMove(ev) {
  if (!pressTimer || !ev.touches || !ev.touches[0]) return
  const dx = Math.abs(ev.touches[0].clientX - touchStartX)
  const dy = Math.abs(ev.touches[0].clientY - touchStartY)
  if (dx > 10 || dy > 10) {
    clearPressTimer()
  }
}

function confirmDelete() {
  if (!pendingDelete.value) return
  const name = pendingDelete.value.name
  deleteLocalEntry(pendingDelete.value.id)
  pendingDelete.value = null
  playConfirm()
  pushToast(`已删除「${name}」的本地记录`, 'warn')
}

async function loadCloud(showToast = false) {
  loadingCloud.value = true
  cloudError.value = ''
  try {
    cloudEntries.value = await fetchCloudLeaderboard()
    if (showToast) {
      pushToast(`云端排行榜已刷新（共 ${cloudEntries.value.length} 条）`, 'success')
    }
  } catch (err) {
    cloudError.value = err?.message || '暂时连不上云端服务器'
    if (showToast) {
      pushToast(cloudError.value, 'warn')
    }
  } finally {
    loadingCloud.value = false
  }
}

function switchTab(tab) {
  if (activeTab.value === tab) return
  playTap()
  clearPressTimer()
  activeTab.value = tab
  if (tab === 'cloud' && !cloudEntries.value.length && !loadingCloud.value) {
    loadCloud(false)
  }
}

async function handleRefresh() {
  if (refreshing.value) return
  playTap()
  refreshing.value = true
  if (activeTab.value === 'cloud') {
    await loadCloud(true)
  } else {
    await new Promise(resolve => setTimeout(resolve, 260))
    pushToast(`本地排行榜已刷新（共 ${localRankEntries.value.length} 条）`, 'info')
  }
  refreshing.value = false
}

function rankBadgeStyle(index) {
  if (index === 0) return 'background: #fec195; color: #181818;'
  if (index === 1) return 'background: #cbd5e1; color: #181818;'
  if (index === 2) return 'background: #f59e0b; color: #181818;'
  return 'background: var(--star-surface-2); color: var(--star-muted); border: 1px solid var(--star-border-strong);'
}

onMounted(() => {
  if (activeTab.value === 'cloud') {
    loadCloud(false)
  }
})

onUnmounted(() => {
  clearPressTimer()
})
</script>

<template>
  <section class="max-w-2xl mx-auto">
    <!-- 顶部栏 -->
    <div class="flex items-center justify-between gap-2 mb-4">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.4]" />
        <span>返回</span>
      </button>

      <h1 class="text-xl sm:text-2xl font-extrabold star-text m-0 tracking-tight">
        {{ activeTab === 'local' ? '本地排行榜' : '云端排行榜' }}
      </h1>

      <button
        type="button"
        :disabled="refreshing || loadingCloud"
        @click="handleRefresh"
        class="star-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
        title="刷新排行榜"
      >
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': refreshing || loadingCloud }" />
        <span>刷新</span>
      </button>
    </div>

    <!-- 本地榜 / 云端榜 分段切换 -->
    <div class="star-seg grid grid-cols-2 w-full mb-4">
      <button
        type="button"
        @click="switchTab('local')"
        class="star-seg-btn flex-1 py-2.5 px-3 text-sm sm:text-base inline-flex items-center justify-center gap-1.5"
        :class="activeTab === 'local' ? 'is-active' : ''"
      >
        <Trophy class="w-4 h-4 shrink-0" />
        <span>本地榜 ({{ localRankEntries.length }})</span>
      </button>

      <button
        type="button"
        @click="switchTab('cloud')"
        class="star-seg-btn flex-1 py-2.5 px-3 text-sm sm:text-base inline-flex items-center justify-center gap-1.5"
        :class="activeTab === 'cloud' ? 'is-active' : ''"
      >
        <Cloud class="w-4 h-4 shrink-0" />
        <span>云端榜</span>
      </button>
    </div>

    <!-- 主排行榜卡片 -->
    <div class="star-card overflow-hidden">
      <!-- 卡片顶栏提示 -->
      <div
        class="px-4 py-2.5 border-b star-divider flex items-center justify-between gap-2 text-xs font-bold star-muted"
        style="background: var(--star-surface-2);"
      >
        <span>
          {{
            activeTab === 'local'
              ? '按原始分排序 · 长按任意一条可删除'
              : '全服探险家成绩 · 按原始分排序'
          }}
        </span>
        <span class="shrink-0 tabular-nums">共 {{ currentEntries.length }} 条</span>
      </div>

      <!-- 云端加载态 -->
      <div
        v-if="activeTab === 'cloud' && loadingCloud && !cloudEntries.length"
        class="py-12 px-4 text-center text-sm font-semibold star-muted"
      >
        <RefreshCw class="w-6 h-6 mx-auto mb-2 animate-spin text-[#6366F1]" />
        正在连接云端排行榜...
      </div>

      <!-- 云端错误态 -->
      <div
        v-else-if="activeTab === 'cloud' && cloudError && !cloudEntries.length"
        class="py-10 px-5 text-center"
      >
        <p class="text-sm font-bold m-0 mb-3" style="color: var(--star-danger-text);">{{ cloudError }}</p>
        <button
          type="button"
          @click="handleRefresh"
          class="star-btn-ghost inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>重新加载</span>
        </button>
      </div>

      <!-- 空状态 -->
      <div
        v-else-if="!currentEntries.length"
        class="py-12 px-5 text-center star-muted"
      >
        <Sparkles class="w-8 h-8 mx-auto mb-2 text-[var(--star-peach-text)]" />
        <p class="text-sm font-extrabold star-text m-0">暂时还没有上榜成绩</p>
        <p class="text-xs font-medium mt-1 mb-0">完成任意一关后，就能把你的名字写上排行榜啦！</p>
      </div>

      <!-- 列表行 -->
      <ul v-else class="list-none m-0 p-0 divide-y divide-[var(--star-border)]">
        <li
          v-for="(entry, idx) in currentEntries"
          :key="entry.id"
          @touchstart.passive="startLongPress(entry, $event)"
          @touchmove.passive="handleTouchMove"
          @touchend="clearPressTimer"
          @touchcancel="clearPressTimer"
          @mousedown="startLongPress(entry, $event)"
          @mouseup="clearPressTimer"
          @mouseleave="clearPressTimer"
          @contextmenu.prevent="activeTab === 'local' && (pendingDelete = entry)"
          class="flex items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 select-none transition-colors"
          :style="pressingId === entry.id ? 'background: var(--star-danger-soft);' : ''"
          :class="activeTab === 'local' ? 'cursor-pointer hover:bg-[var(--star-well)]' : 'hover:bg-[var(--star-well)]'"
        >
          <!-- 左侧：头像 + 排名角标 + 姓名时间（手机端附带单元短标签，防止挤压昵称） -->
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div class="relative shrink-0">
              <div class="star-art-box w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden flex items-center justify-center p-1">
                <img
                  :src="entry.avatar"
                  :alt="entry.name"
                  class="w-full h-full object-contain pointer-events-none"
                />
              </div>
              <span
                class="absolute -top-1 -left-1 min-w-[20px] h-5 px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center leading-none shadow-sm"
                :style="rankBadgeStyle(idx)"
              >
                {{ idx + 1 }}
              </span>
            </div>

            <div class="min-w-0 flex-1 leading-tight">
              <div class="flex items-center gap-1.5 min-w-0">
                <strong class="block text-sm sm:text-base font-extrabold star-text truncate">
                  {{ entry.name }}
                </strong>
                <span
                  v-if="entry.platform"
                  class="shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold"
                  :style="
                    entry.platform === 'ANDROID'
                      ? 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
                      : entry.platform === 'MINIPROGRAM'
                        ? 'background: var(--star-indigo-soft); color: var(--star-indigo-text);'
                        : 'background: var(--star-peach-soft); color: var(--star-text);'
                  "
                >
                  {{ entry.platform === 'ANDROID' ? '安卓' : entry.platform === 'MINIPROGRAM' ? '小程序' : 'Web' }}
                </span>
              </div>
              <div class="flex items-center gap-1.5 mt-0.5 min-w-0">
                <span class="sm:hidden star-well px-1.5 py-0.5 rounded-md text-[10px] font-bold star-text-2 truncate max-w-[110px]">
                  {{ entry.unitLabel }}
                </span>
                <span class="block text-[11px] font-semibold star-muted tabular-nums whitespace-nowrap shrink-0">
                  {{ formatRankDate(entry.createdAt) }}
                </span>
              </div>
            </div>
          </div>

          <!-- 右侧：桌面端单元短信息 + 原始分数 -->
          <div class="flex items-center gap-2 sm:gap-3 shrink-0 text-right">
            <span
              class="hidden sm:inline-block star-well px-2.5 py-0.5 rounded-lg text-xs font-bold star-text-2 max-w-[160px] truncate"
              :title="entry.fullContext || entry.unitLabel"
            >
              {{ entry.unitLabel }}
            </span>

            <strong
              class="min-w-[50px] sm:min-w-[64px] text-base sm:text-lg font-extrabold tabular-nums"
              style="color: var(--star-emerald-text);"
            >
              {{ entry.score }}分
            </strong>
          </div>
        </li>
      </ul>
    </div>

    <!-- 底部刷新按钮 -->
    <div class="mt-4 flex justify-center">
      <button
        type="button"
        :disabled="refreshing || loadingCloud"
        @click="handleRefresh"
        class="star-btn-ghost inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm"
      >
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': refreshing || loadingCloud }" />
        <span>{{ refreshing || loadingCloud ? '正在刷新中...' : '上拉 / 点击刷新最新排行' }}</span>
      </button>
    </div>

    <!-- 本地长按删除确认弹窗 -->
    <div
      v-if="pendingDelete"
      class="star-overlay"
      @click.self="pendingDelete = null"
    >
      <div class="anim-pop star-sheet w-full max-w-xs p-5 text-center">
        <div
          class="w-12 h-12 mx-auto mb-3 rounded-2xl flex items-center justify-center"
          style="background: var(--star-danger-soft); color: var(--star-danger-text);"
        >
          <Trash2 class="w-6 h-6" />
        </div>
        <h3 class="text-base font-extrabold star-text m-0">删除这条本地记录？</h3>
        <p class="text-xs font-semibold star-muted mt-2 mb-4">
          {{ pendingDelete.name }} · {{ pendingDelete.unitLabel }} · {{ pendingDelete.score }}分
        </p>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            @click="playTap(); pendingDelete = null"
            class="star-btn-ghost py-2 text-sm"
          >
            取消
          </button>
          <button
            type="button"
            @click="confirmDelete"
            class="py-2 rounded-xl bg-[#ef4444] text-white border-0 text-sm font-extrabold cursor-pointer"
          >
            确认删除
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
