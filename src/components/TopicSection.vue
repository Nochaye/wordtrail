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
    <div class="flex items-center flex-wrap gap-3 mb-4 px-0.5">
      <span class="w-9 h-9 rounded-xl bg-[#10B981]/18 border border-[#10B981]/35 flex items-center justify-center shrink-0">
        <Sparkles class="w-4.5 h-4.5 text-[#10B981]" />
      </span>
      <h2 class="text-xl sm:text-2xl font-extrabold star-text leading-none tracking-tight m-0">主题特训</h2>
      <span class="ver-tag">6 主题</span>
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
            {{ topic.words.length }} 词
          </small>
        </div>
      </button>
    </div>
  </section>
</template>
