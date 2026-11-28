<script setup>
import { Sparkles } from 'lucide-vue-next'
import { playBubble } from '../utils/sound.js'

defineProps({
  topics: { type: Array, required: true }
})

const emit = defineEmits(['select-topic'])

/** 为每个专项挑选最直观的代表插画 */
function topicCover(topic) {
  const preferred = ['blue', 'tiger', 'apple', 'bread', 'bike', 'sunny']
  const match = topic.words.find(w => preferred.includes(w.word)) || topic.words[0]
  return match.images[0]
}

function handleSelect(topic) {
  playBubble()
  emit('select-topic', topic)
}

const cardColors = [
  'bg-[#fff0b8] hover:bg-[#ffe89e]',
  'bg-[#d5f5e3] hover:bg-[#c0efd5]',
  'bg-[#ffdcd4] hover:bg-[#ffcbc0]',
  'bg-[#d9ecff] hover:bg-[#c5e2ff]',
  'bg-[#ece0ff] hover:bg-[#e1d0ff]',
  'bg-[#ffe6c7] hover:bg-[#ffd9ab]'
]
</script>

<template>
  <section class="mt-7">
    <div class="flex items-center flex-wrap gap-2 mb-3.5">
      <span class="w-7 h-7 rounded-lg bg-[#c9f2dc] border-2 border-[#3a2d28] flex items-center justify-center">
        <Sparkles class="w-4 h-4 text-[#3a2d28]" />
      </span>
      <h2 class="text-lg sm:text-xl font-black text-[#3a2d28] m-0">专项测试</h2>
      <span class="text-xs font-bold text-[#78655c]">全部 6 大主题 · 每次随机抽取 8 题</span>
    </div>

    <!-- 6 个专项统一排布：手机 2×3、平板 3×2、电脑 6×1 完美对称 -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-3.5">
      <button
        v-for="(topic, idx) in topics"
        :key="topic.name"
        type="button"
        @click="handleSelect(topic)"
        class="sb-btn rounded-2xl p-3.5 flex flex-col items-center text-center gap-2 cursor-pointer"
        :class="cardColors[idx % cardColors.length]"
      >
        <div class="w-14 h-14 rounded-2xl bg-[#fffdf9] border-2 border-[#3a2d28] flex items-center justify-center shrink-0">
          <img :src="topicCover(topic)" alt="" class="w-10 h-10 object-contain" />
        </div>
        <div class="min-w-0">
          <strong class="block text-sm sm:text-base font-black text-[#3a2d28]">
            {{ topic.name }}
          </strong>
          <small class="block text-xs font-bold text-[#66564f] mt-0.5">
            {{ topic.words.length }} 个词
          </small>
        </div>
      </button>
    </div>
  </section>
</template>
