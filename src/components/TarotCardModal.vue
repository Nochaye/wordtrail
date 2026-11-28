<script setup>
import { X, Sparkles } from 'lucide-vue-next'

defineProps({
  card: { type: Object, required: true },
  count: { type: Number, default: 1 }
})

const emit = defineEmits(['close'])
</script>

<template>
  <!-- 严格按照草图「卡片点击里面」：最上名字 -> 中间大照片 -> 中下形容 -> 故事 + 底部幕后小八卦 -->
  <div
    class="fixed inset-0 z-50 bg-[#3a2d28]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    @click.self="emit('close')"
  >
    <div
      class="anim-pop sb-card relative w-full max-w-sm rounded-3xl p-4 sm:p-5 max-h-[92vh] overflow-y-auto"
      :class="card.rarity === 'rare' ? 'bg-gradient-to-b from-[#fff2f8] via-[#fffdf9] to-[#eef6ff]' : 'bg-[#fffdf9]'"
      role="dialog"
      aria-modal="true"
      :aria-label="card.name"
    >
      <!-- 关闭按钮 -->
      <button
        type="button"
        @click="emit('close')"
        aria-label="关闭"
        class="sb-btn absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-[#fffdf9] hover:bg-[#ffe89e] text-[#3a2d28] flex items-center justify-center cursor-pointer"
      >
        <X class="w-4 h-4 stroke-[2.5]" />
      </button>

      <!-- 1. 顶部框：名字 -->
      <div
        class="rounded-xl border-2 border-[#3a2d28] px-3 py-2 pr-10 flex items-center justify-between gap-2 mb-3 shadow-[2px_2px_0_#3a2d28]"
        :class="card.rarity === 'rare' ? 'bg-gradient-to-r from-[#ffd6e8] via-[#ffe89e] to-[#c8e7ff]' : 'bg-[#ffe89e]'"
      >
        <span class="text-xs font-black text-[#3a2d28]/80">{{ card.roman }}</span>
        <h2 class="text-lg sm:text-xl font-black text-[#3a2d28] m-0 tracking-wide">
          {{ card.name }}
        </h2>
        <span class="inline-flex items-center gap-0.5 text-[11px] font-black px-2 py-0.5 rounded-full bg-[#fffdf9] border border-[#3a2d28] text-[#3a2d28]">
          <Sparkles v-if="card.rarity === 'rare'" class="w-3 h-3 text-[#ff4d8d]" />
          {{ card.rarity === 'rare' ? '珍贵' : '普通' }}
          <template v-if="count > 1"> ×{{ count }}</template>
        </span>
      </div>

      <!-- 2. 中间大框：照片 / 插画 -->
      <div class="rounded-2xl border-2 border-[#3a2d28] bg-[#fffbf2] p-2 mb-3 flex items-center justify-center shadow-[3px_3px_0_#3a2d28]">
        <img
          :src="card.image"
          :alt="card.name"
          class="w-full max-h-56 object-contain rounded-xl select-none"
        />
      </div>

      <!-- 3. 中下小框：形容 -->
      <div class="flex justify-center mb-3">
        <div
          class="inline-block rounded-xl border-2 border-[#3a2d28] px-4 py-1 text-xs sm:text-sm font-black text-[#3a2d28] shadow-[2px_2px_0_#3a2d28]"
          :class="card.rarity === 'rare' ? 'bg-[#ffe0f0]' : 'bg-[#c9f2dc]'"
        >
          {{ card.trait }}
        </div>
      </div>

      <!-- 4. 下方大框：正经故事 -->
      <div class="rounded-2xl border-2 border-[#3a2d28] bg-[#fffbf2] p-3.5 text-sm leading-relaxed font-bold text-[#4a3b35] shadow-[2px_2px_0_#3a2d28]">
        {{ card.story }}
      </div>

      <!-- 5. 最底部：幕后小八卦 / 脑洞彩蛋 -->
      <div
        v-if="card.secret"
        class="mt-3 rounded-xl border-2 border-dashed border-[#3a2d28]/45 bg-[#fff6d6]/75 px-3 py-2 text-xs leading-relaxed font-bold text-[#6b5448]"
      >
        <span class="font-black text-[#ff6b4a] mr-1">🤫 幕后小八卦：</span>
        <span>{{ card.secret }}</span>
      </div>
    </div>
  </div>
</template>
