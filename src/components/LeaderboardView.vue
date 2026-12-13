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

function rankBadgeClass(index) {
  if (index === 0) return 'bg-[#ffd23f] text-[#3a2d28]'
  if (index === 1) return 'bg-[#e2e8f0] text-[#3a2d28]'
  if (index === 2) return 'bg-[#f4b37a] text-[#3a2d28]'
  return 'bg-[#f4ebd9] text-[#78655c]'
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
        class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回</span>
      </button>

      <h1 class="text-xl sm:text-2xl font-black text-[#3a2d28] m-0">
        {{ activeTab === 'local' ? '本地排行榜' : '云端排行榜' }}
      </h1>

      <button
        type="button"
        :disabled="refreshing || loadingCloud"
        @click="handleRefresh"
        class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ffe89e] hover:bg-[#ffdf7a] text-sm font-black text-[#3a2d28] cursor-pointer"
        title="刷新排行榜"
      >
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': refreshing || loadingCloud }" />
        <span>刷新</span>
      </button>
    </div>

    <!-- 本地榜 / 云端榜 切换 -->
    <div class="grid grid-cols-2 gap-3 mb-4">
      <button
        type="button"
        @click="switchTab('local')"
        class="sb-btn rounded-2xl py-2.5 px-3 text-sm sm:text-base font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
        :class="
          activeTab === 'local'
            ? 'bg-[#ffe89e] text-[#3a2d28] ring-2 ring-[#3a2d28]'
            : 'bg-[#fffdf9] text-[#78655c]'
        "
      >
        <Trophy class="w-4 h-4 text-[#ff6b4a]" />
        <span>本地榜 ({{ localRankEntries.length }})</span>
      </button>

      <button
        type="button"
        @click="switchTab('cloud')"
        class="sb-btn rounded-2xl py-2.5 px-3 text-sm sm:text-base font-black cursor-pointer inline-flex items-center justify-center gap-1.5"
        :class="
          activeTab === 'cloud'
            ? 'bg-[#cbe8ff] text-[#3a2d28] ring-2 ring-[#3a2d28]'
            : 'bg-[#fffdf9] text-[#78655c]'
        "
      >
        <Cloud class="w-4 h-4 text-[#1f5f99]" />
        <span>云端榜</span>
      </button>
    </div>

    <!-- 主排行榜卡片（按草图紧凑一列排布） -->
    <div class="sb-card rounded-3xl bg-[#fffdf9] overflow-hidden">
      <!-- 卡片顶栏提示 -->
      <div
        class="px-4 py-2.5 border-b-2 border-[#3a2d28] flex items-center justify-between gap-2 text-xs font-extrabold"
        :class="activeTab === 'local' ? 'bg-[#fff6d6] text-[#6b5951]' : 'bg-[#e6f3ff] text-[#3a5a78]'"
      >
        <span>
          {{
            activeTab === 'local'
              ? '按原始分排序 · 长按任意一条可删除'
              : '全服探险家成绩 · 按原始分排序'
          }}
        </span>
        <span class="shrink-0">共 {{ currentEntries.length }} 条</span>
      </div>

      <!-- 云端加载态 -->
      <div
        v-if="activeTab === 'cloud' && loadingCloud && !cloudEntries.length"
        class="py-12 px-4 text-center text-sm font-bold text-[#78655c]"
      >
        <RefreshCw class="w-6 h-6 mx-auto mb-2 animate-spin text-[#4ea8de]" />
        正在连接云端排行榜...
      </div>

      <!-- 云端错误态 -->
      <div
        v-else-if="activeTab === 'cloud' && cloudError && !cloudEntries.length"
        class="py-10 px-5 text-center"
      >
        <p class="text-sm font-black text-[#b8503c] m-0 mb-3">{{ cloudError }}</p>
        <button
          type="button"
          @click="handleRefresh"
          class="sb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#cbe8ff] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" />
          <span>重新加载</span>
        </button>
      </div>

      <!-- 空状态 -->
      <div
        v-else-if="!currentEntries.length"
        class="py-12 px-5 text-center text-[#78655c]"
      >
        <Sparkles class="w-8 h-8 mx-auto mb-2 text-[#ff9f43]" />
        <p class="text-sm font-black text-[#3a2d28] m-0">暂时还没有上榜成绩</p>
        <p class="text-xs font-bold mt-1 mb-0">完成任意一关后，就能把你的名字写上排行榜啦！</p>
      </div>

      <!-- 列表行：左圆头像 + 姓名/左下小日期，右单元缩写 + 原始分 -->
      <ul v-else class="list-none m-0 p-0 divide-y-2 divide-[#ece2ce]">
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
          :class="[
            pressingId === entry.id ? 'bg-[#ffe5df] scale-[0.99]' : 'hover:bg-[#fffaf0]',
            activeTab === 'local' ? 'cursor-pointer' : ''
          ]"
        >
          <!-- 左侧：头像 + 左下小日期 + 姓名 -->
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <!-- 圆形头像 + 排名角标 -->
            <div class="relative shrink-0">
              <div class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#fff6d6] border-2 border-[#3a2d28] overflow-hidden flex items-center justify-center p-0.5">
                <img
                  :src="entry.avatar"
                  :alt="entry.name"
                  class="w-full h-full object-contain pointer-events-none"
                />
              </div>
              <span
                class="absolute -top-1 -left-1 min-w-[20px] h-5 px-1 rounded-full border-2 border-[#3a2d28] text-[10px] font-black flex items-center justify-center leading-none"
                :class="rankBadgeClass(idx)"
              >
                {{ idx + 1 }}
              </span>
            </div>

            <!-- 姓名与左下小时间 -->
            <div class="min-w-0 leading-tight">
              <div class="flex items-center gap-1.5">
                <strong class="block text-sm sm:text-base font-black text-[#3a2d28] truncate">
                  {{ entry.name }}
                </strong>
                <span
                  v-if="entry.platform"
                  class="shrink-0 px-1.5 py-0.2 rounded-md border border-[#3a2d28] text-[10px] font-black"
                  :class="
                    entry.platform === 'ANDROID'
                      ? 'bg-[#d5f5e3] text-[#1c623d]'
                      : entry.platform === 'MINIPROGRAM'
                        ? 'bg-[#d8eeff] text-[#1f5378]'
                        : 'bg-[#fff6d6] text-[#5d4c45]'
                  "
                >
                  {{ entry.platform === 'ANDROID' ? '安卓' : entry.platform === 'MINIPROGRAM' ? '小程序' : 'Web' }}
                </span>
              </div>
              <span class="block text-[11px] font-bold text-[#8a776d] mt-0.5 tabular-nums">
                {{ formatRankDate(entry.createdAt) }}
              </span>
            </div>
          </div>

          <!-- 右侧：单元短信息 + 原始分数 -->
          <div class="flex items-center gap-2 sm:gap-3 shrink-0 text-right">
            <span
              class="px-2 py-0.5 rounded-lg bg-[#f6efe2] border border-[#d9ccb4] text-[11px] sm:text-xs font-extrabold text-[#5d4c45] whitespace-nowrap"
              :title="entry.fullContext || entry.unitLabel"
            >
              {{ entry.unitLabel }}
            </span>

            <strong class="min-w-[54px] sm:min-w-[64px] text-base sm:text-lg font-black text-[#ff6b4a] tabular-nums">
              {{ entry.score }}分
            </strong>
          </div>
        </li>
      </ul>
    </div>

    <!-- 底部上拉刷新按钮 -->
    <div class="mt-4 flex justify-center">
      <button
        type="button"
        :disabled="refreshing || loadingCloud"
        @click="handleRefresh"
        class="sb-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-[#fffdf9] hover:bg-[#fff3c4] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': refreshing || loadingCloud }" />
        <span>{{ refreshing || loadingCloud ? '正在刷新中...' : '上拉 / 点击刷新最新排行' }}</span>
      </button>
    </div>

    <!-- 本地长按删除确认弹窗 -->
    <div
      v-if="pendingDelete"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3a2d28]/50 backdrop-blur-[2px]"
      @click.self="pendingDelete = null"
    >
      <div class="anim-pop sb-card w-full max-w-xs rounded-3xl bg-[#fffdf9] p-5 text-center">
        <div class="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#ffdcd4] border-2 border-[#3a2d28] flex items-center justify-center text-[#c93c2b]">
          <Trash2 class="w-6 h-6" />
        </div>
        <h3 class="text-base font-black text-[#3a2d28] m-0">删除这条本地记录？</h3>
        <p class="text-xs font-bold text-[#6b5951] mt-2 mb-4">
          {{ pendingDelete.name }} · {{ pendingDelete.unitLabel }} · {{ pendingDelete.score }}分
        </p>
        <div class="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            @click="playTap(); pendingDelete = null"
            class="sb-btn py-2 rounded-xl bg-[#fffbf2] text-sm font-black text-[#3a2d28] cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            @click="confirmDelete"
            class="sb-btn py-2 rounded-xl bg-[#ff5a45] text-sm font-black text-[#fffdf9] cursor-pointer"
          >
            确认删除
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
