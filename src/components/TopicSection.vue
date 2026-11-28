<script setup>
import { ref } from 'vue'
import { ChevronDown, Sparkles } from 'lucide-vue-next'

defineProps({
  topics: { type: Array, required: true },
  extraUnits: { type: Array, required: true }
})

const emit = defineEmits(['select-topic'])

const showExtra = ref(false)

/** 为颜色、动物、水果挑选最直观的代表插画 */
function topicCover(topic) {
  const match = topic.words.find(w => ['blue', 'tiger', 'apple'].includes(w.word)) || topic.words[0]
  return match.images[0]
}

const cardThemes = [
  'bg-amber-50/90 border-amber-200 border-b-amber-300 hover:bg-amber-50',
  'bg-emerald-50/90 border-emerald-200 border-b-emerald-300 hover:bg-emerald-50',
  'bg-rose-50/90 border-rose-200 border-b-rose-300 hover:bg-rose-50'
]
</script>

<template>
  <section class="mt-7">
    <div class="flex items-center gap-2 mb-3.5">
      <Sparkles class="w-5 h-5 text-teal-600" />
      <h2 class="text-lg sm:text-xl font-extrabold text-slate-800 m-0">专项测试</h2>
      <span class="text-xs font-semibold text-slate-400">跨年级主题强化 · 每次随机 8 题</span>
    </div>

    <div class="grid grid-cols-3 gap-2.5 sm:gap-4">
      <button
        v-for="(topic, idx) in topics"
        :key="topic.name"
        type="button"
        @click="emit('select-topic', topic)"
        class="btn-3d rounded-2xl border-2 border-b-4 p-3 sm:p-4 flex flex-col sm:flex-row items-center gap-2 sm:gap-3.5 text-center sm:text-left cursor-pointer"
        :class="cardThemes[idx % cardThemes.length]"
      >
        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/90 border border-white shadow-xs flex items-center justify-center shrink-0">
          <img :src="topicCover(topic)" alt="" class="w-9 h-9 sm:w-11 sm:h-11 object-contain" />
        </div>
        <div class="min-w-0 flex-1">
          <strong class="block text-sm sm:text-lg font-extrabold text-slate-800">
            {{ topic.name }}测试
          </strong>
          <small class="block text-xs font-bold text-slate-500 mt-0.5">
            {{ topic.words.length }} 个词
          </small>
        </div>
      </button>
    </div>

    <!-- 更多练习（折叠区） -->
    <div class="mt-5">
      <button
        type="button"
        @click="showExtra = !showExtra"
        :aria-expanded="String(showExtra)"
        class="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-teal-700 cursor-pointer bg-transparent border-0 p-0"
      >
        <ChevronDown
          class="w-4 h-4 transition-transform duration-200"
          :class="{ 'rotate-180': showExtra }"
        />
        <span>更多练习</span>
      </button>

      <div v-if="showExtra" class="anim-pop mt-3 flex flex-wrap gap-2.5">
        <button
          v-for="unit in extraUnits"
          :key="unit.name"
          type="button"
          @click="emit('select-topic', unit)"
          class="btn-3d inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border-2 border-slate-200 border-b-4 text-sm font-bold text-slate-700 cursor-pointer"
        >
          <img :src="unit.words[0].images[0]" alt="" class="w-6 h-6 object-contain" />
          <span>{{ unit.name }}</span>
        </button>
      </div>
    </div>
  </section>
</template>
