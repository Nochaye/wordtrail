<script setup>
import { ref } from 'vue'
import { Wrench, Unlock, FastForward, Sparkles, Trash2, X } from 'lucide-vue-next'
import { devUnlockAllTarot, devAddStars, devResetAll } from '../utils/storage.js'

defineProps({
  inQuiz: { type: Boolean, default: false }
})

const emit = defineEmits(['skip-quiz-perfect'])

const open = ref(false)
const toast = ref('')

function showToast(msg) {
  toast.value = msg
  setTimeout(() => {
    if (toast.value === msg) toast.value = ''
  }, 1800)
}

function handleUnlockAll() {
  devUnlockAllTarot()
  showToast('已解锁全部 14 张塔罗牌！')
}

function handleAddStars() {
  devAddStars()
  showToast('已增加 +10 黄星、+10 彩星！')
}

function handleSkipPerfect() {
  emit('skip-quiz-perfect')
  open.value = false
}

function handleReset() {
  devResetAll()
  showToast('已清空星星与图鉴存档')
}
</script>

<template>
  <div class="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
    <!-- 展开的开发者面板 -->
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
          @click="open = false"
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
          class="sb-btn w-full inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#c9f2dc] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <FastForward class="w-4 h-4 shrink-0" />
          <span>{{ inQuiz ? '跳过当前答题 · 直接满分' : '进入答题后可一键满分' }}</span>
        </button>

        <button
          type="button"
          @click="handleUnlockAll"
          class="sb-btn w-full inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#ffe89e] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <Unlock class="w-4 h-4 shrink-0" />
          <span>一键解锁全部塔罗牌</span>
        </button>

        <button
          type="button"
          @click="handleAddStars"
          class="sb-btn w-full inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#ffd6e8] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <Sparkles class="w-4 h-4 shrink-0" />
          <span>测试发星（+10黄 / +10彩）</span>
        </button>

        <button
          type="button"
          @click="handleReset"
          class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-transparent hover:bg-[#ffe5df] border border-dashed border-[#c9b7a6] text-xs font-bold text-[#8a776d] hover:text-[#b8503c] cursor-pointer transition"
        >
          <Trash2 class="w-3.5 h-3.5" />
          <span>清空本地存档</span>
        </button>
      </div>

      <p v-if="toast" class="mt-2.5 mb-0 text-center text-[11px] font-black text-[#2a7d52]">
        {{ toast }}
      </p>
    </div>

    <!-- 右下角低调入口按钮 -->
    <button
      type="button"
      @click="open = !open"
      class="sb-card-sm inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#fffdf9]/90 hover:bg-[#ffe89e] text-xs font-black text-[#6b5951] hover:text-[#3a2d28] cursor-pointer transition"
      title="开发者测试选项"
    >
      <Wrench class="w-3.5 h-3.5 text-[#ff6b4a]" />
      <span>开发者</span>
    </button>
  </div>
</template>
