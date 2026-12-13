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
  <div class="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
    <!-- 展开的开发者面板（固定高度布局，绝不因日志抖动） -->
    <div
      v-if="open"
      class="anim-pop sb-card w-64 rounded-2xl bg-[#fffdf9] p-3.5 text-left"
    >
      <div class="flex items-center justify-between mb-2.5 pb-2 border-b border-dashed border-[#dfd3bd]">
        <span class="inline-flex items-center gap-1.5 text-xs font-black text-[#3a2d28]">
          <Wrench class="w-3.5 h-3.5 text-[#ff6b4a]" />
          开发者测试工具
        </span>
        <button
          type="button"
          @click="togglePanel"
          aria-label="收起开发者面板"
          class="bg-transparent border-0 p-0.5 text-[#78655c] hover:text-[#3a2d28] cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <div class="flex flex-col gap-2">
        <button
          type="button"
          :disabled="!inQuiz"
          @click="handleSkipPerfect"
          class="sb-btn w-full h-9 inline-flex items-center gap-2 px-3 rounded-xl bg-[#c9f2dc] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <FastForward class="w-4 h-4 shrink-0" />
          <span>{{ inQuiz ? '跳过当前答题 · 直接满分' : '进入答题后可一键满分' }}</span>
        </button>

        <button
          type="button"
          @click="handleUnlockAll"
          class="sb-btn w-full h-9 inline-flex items-center gap-2 px-3 rounded-xl bg-[#ffe89e] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <Unlock class="w-4 h-4 shrink-0" />
          <span>一键解锁全部塔罗牌</span>
        </button>

        <button
          type="button"
          @click="handleAddStars"
          class="sb-btn w-full h-9 inline-flex items-center gap-2 px-3 rounded-xl bg-[#ffd6e8] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <Sparkles class="w-4 h-4 shrink-0" />
          <span>测试发星（+10黄 / +10彩）</span>
        </button>

        <button
          type="button"
          @click="handleSeedRank"
          class="sb-btn w-full h-9 inline-flex items-center gap-2 px-3 rounded-xl bg-[#d8eeff] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <Trophy class="w-4 h-4 shrink-0" />
          <span>填充本地排行榜测试数据</span>
        </button>

        <!-- 清空存档：等高二次确认条，防止误触 -->
        <button
          v-if="!confirmingReset"
          type="button"
          @click="requestReset"
          class="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-transparent hover:bg-[#ffe5df] border border-dashed border-[#c9b7a6] text-xs font-bold text-[#8a776d] hover:text-[#b8503c] cursor-pointer transition"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>清空本地存档</span>
        </button>

        <div v-else class="h-9 grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="confirmReset"
            class="sb-btn h-full rounded-xl bg-[#ff5a45] text-[#fffdf9] text-xs font-black cursor-pointer"
          >
            确认清空
          </button>
          <button
            type="button"
            @click="cancelReset"
            class="sb-btn h-full rounded-xl bg-[#fffbf2] text-[#3a2d28] text-xs font-black cursor-pointer"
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
      class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fffdf9]/90 hover:bg-[#ffe89e] text-xs font-black text-[#6b5951] hover:text-[#3a2d28] cursor-pointer transition"
      title="开发者测试选项"
    >
      <Wrench class="w-3.5 h-3.5 text-[#ff6b4a]" />
      <span>开发者</span>
    </button>
  </div>
</template>
