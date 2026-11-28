<script setup>
import { computed, onMounted } from 'vue'
import confetti from 'canvas-confetti'
import { RotateCcw, Home, Trophy, Star } from 'lucide-vue-next'

const props = defineProps({
  contextLabel: { type: String, required: true },
  result: { type: Object, required: true }
})

const emit = defineEmits(['again', 'home'])

const ratio = computed(() =>
  props.result.maxScore ? props.result.score / props.result.maxScore : 0
)

const starCount = computed(() => {
  if (ratio.value === 1) return 3
  if (ratio.value >= 0.7) return 2
  if (ratio.value > 0) return 1
  return 0
})

onMounted(() => {
  if (ratio.value >= 0.6) {
    confetti({
      particleCount: ratio.value === 1 ? 110 : 55,
      spread: 75,
      origin: { y: 0.6 }
    })
  }
})
</script>

<template>
  <section
    class="anim-pop max-w-2xl mx-auto rounded-3xl bg-white border-2 border-teal-200 p-6 sm:p-10 text-center shadow-[0_8px_0_#c6e4e6]"
  >
    <div class="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-amber-100 border-2 border-amber-300 text-amber-500 mb-3">
      <Trophy class="w-11 h-11" />
    </div>

    <p class="text-sm font-bold text-slate-500 m-0">{{ contextLabel }}</p>
    <h1 class="text-3xl sm:text-5xl font-black text-slate-800 mt-1 mb-3">本关完成！</h1>

    <!-- 星星评定 -->
    <div class="flex items-center justify-center gap-2 mb-4" aria-hidden="true">
      <Star
        v-for="n in 3"
        :key="n"
        class="w-9 h-9 transition-transform"
        :class="
          n <= starCount
            ? 'text-amber-400 fill-amber-400 scale-110'
            : 'text-slate-200 fill-slate-100'
        "
      />
    </div>

    <p class="text-3xl sm:text-5xl font-black text-emerald-700 my-2">
      总分 {{ result.score }} / {{ result.maxScore }} 分
    </p>

    <!-- 错词回顾或满分表扬 -->
    <div
      class="mt-5 p-4 rounded-2xl border text-sm sm:text-base font-bold"
      :class="
        result.missedWords.length
          ? 'bg-rose-50/70 border-rose-200 text-rose-900'
          : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
      "
    >
      <template v-if="result.missedWords.length">
        <p class="m-0 mb-2">再练一练这些单词：</p>
        <div class="flex flex-wrap justify-center gap-2" lang="en">
          <span
            v-for="word in result.missedWords"
            :key="word"
            class="px-3 py-1 rounded-full bg-white border border-rose-200 text-rose-800 font-extrabold"
          >
            {{ word }}
          </span>
        </div>
      </template>
      <p v-else class="m-0">太棒了！这一关的单词全部一次答对。</p>
    </div>

    <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        @click="emit('again')"
        class="btn-3d inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-base border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 cursor-pointer"
      >
        <RotateCcw class="w-5 h-5" />
        <span>再玩一关</span>
      </button>

      <button
        type="button"
        @click="emit('home')"
        class="btn-3d inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-extrabold text-base border-2 border-slate-200 border-b-[5px] border-b-slate-300 cursor-pointer"
      >
        <Home class="w-5 h-5" />
        <span>重新选关</span>
      </button>
    </div>
  </section>
</template>
