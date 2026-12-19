<script setup>
import { ref } from 'vue'
import { Wrench, Unlock, FastForward, Sparkles, Trash2, Trophy, X } from 'lucide-vue-next'
import { TAROT_CARDS } from '../data/tarot.js'
import { devUnlockAllTarot, devAddStars, devResetAll } from '../utils/storage.js'
import { seedLocalDemoEntries, clearLocalEntries } from '../utils/leaderboard.js'
import { pushToast } from '../utils/toast.js'
import { playTap, playConfirm } from '../utils/sound.js'

defineProps({
  inQuiz: { type: Boolean, default: false }
})

const emit = defineEmits(['skip-quiz-perfect'])

const open = ref(false)
const confirmingReset = ref(false)

function togglePanel() {
  playTap()
  open.value = !open.value
  if (!open.value) confirmingReset.value = false
}

function handleUnlockAll() {
  playConfirm()
  confirmingReset.value = false
  devUnlockAllTarot()
  pushToast(`已解锁全部 ${TAROT_CARDS.length} 张塔罗牌！`, 'success')
}

function handleAddStars() {
  playConfirm()
  confirmingReset.value = false
  devAddStars()
  pushToast('已发放 +10 颗黄星、+10 颗彩星！', 'success')
}

function handleSkipPerfect() {
  playConfirm()
  confirmingReset.value = false
  emit('skip-quiz-perfect')
  open.value = false
  pushToast('已跳过当前答题并满分结算！', 'info')
}

function handleSeedRank() {
  playConfirm()
  confirmingReset.value = false
  seedLocalDemoEntries()
  pushToast('已填充本地排行榜测试数据！', 'success')
}

function requestReset() {
  playTap()
  confirmingReset.value = true
}

function confirmReset() {
  playConfirm()
  devResetAll()
  clearLocalEntries()
  confirmingReset.value = false
  pushToast('已清空本地星星、图鉴与排行榜存档', 'warn')
}

function cancelReset() {
  playTap()
  confirmingReset.value = false
}
</script>

<template>
  <div class="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 flex flex-col items-end gap-2">
    <!-- 展开的开发者面板 -->
    <div
      v-if="open"
      class="anim-pop star-sheet w-64 max-w-[calc(100vw-24px)] p-3.5 text-left"
    >
      <div class="flex items-center justify-between mb-2.5 pb-2 border-b star-divider">
        <span class="inline-flex items-center gap-1.5 text-xs font-extrabold star-text">
          <Wrench class="w-3.5 h-3.5 text-[var(--star-peach-text)]" />
          开发者测试工具
        </span>
        <button
          type="button"
          @click="togglePanel"
          aria-label="收起开发者面板"
          class="icon-btn small"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <div class="flex flex-col gap-2">
        <button
          type="button"
          :disabled="!inQuiz"
          @click="handleSkipPerfect"
          class="star-opt w-full h-9 inline-flex items-center gap-2 px-3 text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <FastForward class="w-4 h-4 shrink-0 text-[#10B981]" />
          <span>{{ inQuiz ? '跳过当前答题 · 直接满分' : '进入答题后可一键满分' }}</span>
        </button>

        <button
          type="button"
          @click="handleUnlockAll"
          class="star-opt w-full h-9 inline-flex items-center gap-2 px-3 text-xs font-bold"
        >
          <Unlock class="w-4 h-4 shrink-0 text-[var(--star-peach-text)]" />
          <span>一键解锁全部塔罗牌</span>
        </button>

        <button
          type="button"
          @click="handleAddStars"
          class="star-opt w-full h-9 inline-flex items-center gap-2 px-3 text-xs font-bold"
        >
          <Sparkles class="w-4 h-4 shrink-0 text-[#6366F1]" />
          <span>测试发星（+10黄 / +10彩）</span>
        </button>

        <button
          type="button"
          @click="handleSeedRank"
          class="star-opt w-full h-9 inline-flex items-center gap-2 px-3 text-xs font-bold"
        >
          <Trophy class="w-4 h-4 shrink-0 text-[#10B981]" />
          <span>填充本地排行榜测试数据</span>
        </button>

        <button
          v-if="!confirmingReset"
          type="button"
          @click="requestReset"
          class="star-btn-danger w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 text-xs"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>清空本地存档</span>
        </button>

        <div v-else class="h-9 grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="confirmReset"
            class="h-full rounded-xl bg-[#ef4444] text-white border-0 text-xs font-extrabold cursor-pointer"
          >
            确认清空
          </button>
          <button
            type="button"
            @click="cancelReset"
            class="star-btn-ghost h-full text-xs"
          >
            取消
          </button>
        </div>
      </div>
    </div>

    <!-- 右下角低调入口按钮 -->
    <button
      type="button"
      @click="togglePanel"
      class="star-nav-pill inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs"
      title="开发者测试选项"
    >
      <Wrench class="w-3.5 h-3.5 text-[var(--star-peach-text)]" />
      <span class="hidden sm:inline">开发者</span>
    </button>
  </div>
</template>
