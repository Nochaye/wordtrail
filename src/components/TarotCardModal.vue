<script setup>
import { X, Sparkles } from 'lucide-vue-next'
import { playTap } from '../utils/sound.js'

defineProps({
  card: { type: Object, required: true },
  count: { type: Number, default: 1 }
})

const emit = defineEmits(['close'])
</script>

<template>
  <div
    class="star-overlay"
    @click.self="emit('close')"
  >
    <div
      class="anim-pop star-sheet relative w-full max-w-sm p-4 sm:p-5 max-h-[92vh] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      :aria-label="card.name"
    >
      <!-- 关闭按钮 -->
      <button
        type="button"
        @click="playTap(); emit('close')"
        aria-label="关闭"
        class="icon-btn small absolute top-3 right-3 z-10"
      >
        <X class="w-4 h-4 stroke-[2.4]" />
      </button>

      <!-- 1. 顶部框：名字 -->
      <div
        class="rounded-2xl px-3.5 py-2.5 pr-11 flex items-center justify-between gap-2 mb-3 border star-divider"
        :style="
          card.rarity === 'rare'
            ? 'background: var(--star-indigo-soft);'
            : 'background: var(--star-peach-soft);'
        "
      >
        <span class="text-xs font-extrabold star-muted shrink-0 whitespace-nowrap">{{ card.roman }}</span>
        <h2 class="text-base sm:text-xl font-extrabold star-text m-0 tracking-wide min-w-0 truncate">
          {{ card.name }}
        </h2>
        <span
          class="inline-flex items-center gap-0.5 text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap"
          :style="
            card.rarity === 'rare'
              ? 'background: #6366F1; color: #ffffff;'
              : 'background: #fec195; color: #181818;'
          "
        >
          <Sparkles v-if="card.rarity === 'rare'" class="w-3 h-3" />
          {{ card.rarity === 'rare' ? '珍贵' : '普通' }}
          <template v-if="count > 1"> ×{{ count }}</template>
        </span>
      </div>

      <!-- 2. 中间大框：照片 / 插画（柔白内台） -->
      <div class="star-art-box p-2.5 mb-3 flex items-center justify-center">
        <img
          :src="card.image"
          :alt="card.name"
          class="w-full max-h-56 object-contain rounded-xl select-none"
        />
      </div>

      <!-- 3. 中下小框：形容 -->
      <div class="flex justify-center mb-3">
        <div
          class="inline-block rounded-full px-4 py-1 text-xs sm:text-sm font-extrabold"
          :style="
            card.rarity === 'rare'
              ? 'background: var(--star-indigo-soft); color: var(--star-indigo-text);'
              : 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
          "
        >
          {{ card.trait }}
        </div>
      </div>

      <!-- 4. 下方大框：正经故事 -->
      <div class="star-surface-2 p-3.5 text-sm leading-relaxed font-medium star-text-2">
        {{ card.story }}
      </div>

      <!-- 5. 最底部：彩蛋小故事 -->
      <p
        v-if="card.secret"
        class="mt-3 mb-0 px-1 text-xs leading-relaxed italic font-medium star-muted"
      >
        ——{{ card.secret }}
      </p>
    </div>
  </div>
</template>
