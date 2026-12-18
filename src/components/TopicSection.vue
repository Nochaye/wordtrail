<script setup>
import { Sparkles } from 'lucide-vue-next'
import { playBubble } from '../utils/sound.js'

defineProps({
  topics: { type: Array, required: true }
})

const emit = defineEmits(['select-topic'])

function topicCover(topic) {
  const preferred = ['blue', 'tiger', 'apple', 'bread', 'bike', 'sunny']
  const match = topic.words.find(w => preferred.includes(w.word)) || topic.words[0]
  return match.images[0]
}

function handleSelect(topic) {
  playBubble()
  emit('select-topic', topic)
}

const badgeDots = [
  'bg-[#fec195]',
  'bg-[#10B981]',
  'bg-[#6366F1]',
  'bg-[#38bdf8]',
  'bg-[#a78bfa]',
  'bg-[#34D399]'
]
</script>

<template>
  <section class="mt-6">
    <div class="flex items-center flex-wrap gap-2.5 mb-3.5">
      <span class="w-7 h-7 rounded-xl bg-[#10B981]/18 border border-[#10B981]/35 flex items-center justify-center">
        <Sparkles class="w-3.5 h-3.5 text-[#10B981]" />
      </span>
      <h2 class="text-base sm:text-lg font-extrabold star-text m-0">主题专项特训</h2>
      <span class="ver-tag">6 大主题</span>
      <span class="text-xs font-semibold star-muted">每次随机抽取 8 题</span>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      <button
        v-for="(topic, idx) in topics"
        :key="topic.name"
        type="button"
        @click="handleSelect(topic)"
        class="star-card p-3.5 flex flex-col items-center text-center gap-2.5 cursor-pointer hover:-translate-y-0.5 active:scale-[0.97] hover:border-[#fec195]/60"
      >
        <div class="star-art-box w-14 h-14 p-2 flex items-center justify-center shrink-0">
          <img :src="topicCover(topic)" alt="" class="w-full h-full object-contain" />
        </div>
        <div class="min-w-0">
          <strong class="block text-sm sm:text-base font-extrabold star-text">
            {{ topic.name }}
          </strong>
          <small class="inline-flex items-center gap-1.5 text-xs font-semibold star-muted mt-0.5 tabular-nums">
            <span class="w-1.5 h-1.5 rounded-full" :class="badgeDots[idx % badgeDots.length]" />
            {{ topic.words.length }} 个词
          </small>
        </div>
      </button>
    </div>
  </section>
</template>
