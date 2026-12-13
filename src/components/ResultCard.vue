<script setup>
import { computed, onMounted, ref } from 'vue'
import confetti from 'canvas-confetti'
import { RotateCcw, Home, Trophy, Star, Sparkles, CloudUpload, CheckCircle2 } from 'lucide-vue-next'
import { playFanfare, playConfirm, playTap } from '../utils/sound.js'
import SubmitScoreModal from './SubmitScoreModal.vue'

const props = defineProps({
  contextLabel: { type: String, required: true },
  unitShortLabel: { type: String, default: '单词闯关' },
  difficulty: { type: String, default: 'basic' },
  result: { type: Object, required: true }
})

const emit = defineEmits(['again', 'home', 'go-gacha', 'go-leaderboard', 'go-wrong-book'])

const submitMode = ref(null) // null | 'local' | 'cloud'
const localSubmitted = ref(false)
const cloudSubmitted = ref(false)

function openSubmit(mode) {
  playTap()
  if (mode === 'local' && localSubmitted.value) {
    emit('go-leaderboard', 'local')
    return
  }
  if (mode === 'cloud' && cloudSubmitted.value) {
    emit('go-leaderboard', 'cloud')
    return
  }
  submitMode.value = mode
}

function handleSubmitted({ mode }) {
  if (mode === 'local') localSubmitted.value = true
  if (mode === 'cloud') cloudSubmitted.value = true
  submitMode.value = null
}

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
    playFanfare()
    confetti({
      particleCount: ratio.value === 1 ? 120 : 55,
      spread: 75,
      origin: { y: 0.6 }
    })
  } else {
    playTap()
  }
})
</script>

<template>
  <section
    class="anim-pop sb-card max-w-2xl mx-auto rounded-3xl bg-[#fffdf9] p-6 sm:p-10 text-center"
  >
    <div class="sb-card-sm inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-[#ffe89e] text-[#3a2d28] mb-3 -rotate-3">
      <Trophy class="w-10 h-10 text-[#ff6b4a] stroke-[2.4]" />
    </div>

    <p class="text-sm font-extrabold text-[#6b5951] m-0">{{ contextLabel }}</p>
    <h1 class="text-3xl sm:text-5xl font-black text-[#3a2d28] mt-1 mb-3">本关完成！</h1>

    <!-- 星星评定 -->
    <div class="flex items-center justify-center gap-2.5 mb-4" aria-hidden="true">
      <Star
        v-for="n in 3"
        :key="n"
        class="w-10 h-10 transition-transform"
        :class="
          n <= starCount
            ? 'text-[#3a2d28] fill-[#ffd23f] scale-110'
            : 'text-[#d4c8b4] fill-[#f4ebd9]'
        "
      />
    </div>

    <p class="inline-block px-6 py-2 rounded-2xl bg-[#c9f2dc] border-2 border-[#3a2d28] shadow-[3px_3px_0_#3a2d28] text-2xl sm:text-4xl font-black text-[#3a2d28] my-2">
      总分 {{ result.score }} / {{ result.maxScore }} 分
    </p>

    <!-- 本关获得的星星奖励 -->
    <div class="mt-4 flex flex-wrap items-center justify-center gap-3">
      <span class="sb-card-sm inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#ffe89e] text-sm font-black text-[#3a2d28]">
        <Star class="w-4 h-4 fill-[#ffd23f] text-[#3a2d28]" />
        获得 +{{ result.yellowEarned }} 颗黄星
      </span>

      <span
        v-if="result.rainbowEarned > 0"
        class="sb-card-sm inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#ffd6e8] via-[#ffe89e] to-[#c8e7ff] text-sm font-black text-[#3a2d28]"
      >
        <Sparkles class="w-4 h-4 text-[#ff4d8d]" />
        满分奖励 +{{ result.rainbowEarned }} 颗彩星！
      </span>
    </div>

    <!-- 错词回顾或满分表扬 -->
    <div
      class="mt-5 p-4 rounded-2xl border-2 border-[#3a2d28] text-sm sm:text-base font-extrabold text-[#3a2d28]"
      :class="result.missedWords.length ? 'bg-[#ffdcd4]' : 'bg-[#fff6d6]'"
    >
      <template v-if="result.missedWords.length">
        <p class="m-0 mb-2.5">已自动收录进错词本，再练一练这些单词：</p>
        <div class="flex flex-wrap justify-center gap-2" lang="en">
          <span
            v-for="word in result.missedWords"
            :key="word"
            class="px-3 py-1 rounded-full bg-[#fffdf9] border-2 border-[#3a2d28] text-[#3a2d28] font-black shadow-[2px_2px_0_#3a2d28]"
          >
            {{ word }}
          </span>
        </div>
        <div class="mt-3">
          <button
            type="button"
            @click="playTap(); emit('go-wrong-book')"
            class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#fffdf9] hover:bg-[#ffe89e] text-xs font-black text-[#3a2d28] cursor-pointer"
          >
            <span>打开绘本错词本 · 看图听音巩固 →</span>
          </button>
        </div>
      </template>
      <p v-else class="m-0">太棒了！这一关的单词全部一次答对。</p>
    </div>

    <!-- 成绩提交到排行榜（本地 / 云端） -->
    <div class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        type="button"
        @click="openSubmit('local')"
        class="sb-btn inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm sm:text-base font-black cursor-pointer"
        :class="
          localSubmitted
            ? 'bg-[#c9f2dc] text-[#3a2d28]'
            : 'bg-[#fff6d6] hover:bg-[#ffe89e] text-[#3a2d28]'
        "
      >
        <CheckCircle2 v-if="localSubmitted" class="w-4 h-4 text-[#2d8a5b]" />
        <Trophy v-else class="w-4 h-4 text-[#ff6b4a]" />
        <span>{{ localSubmitted ? '已提交本地 · 查看排行' : '提交成绩到本地排行榜' }}</span>
      </button>

      <button
        type="button"
        @click="openSubmit('cloud')"
        class="sb-btn inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm sm:text-base font-black cursor-pointer"
        :class="
          cloudSubmitted
            ? 'bg-[#c9f2dc] text-[#3a2d28]'
            : 'bg-[#d8eeff] hover:bg-[#bfe3ff] text-[#3a2d28]'
        "
      >
        <CheckCircle2 v-if="cloudSubmitted" class="w-4 h-4 text-[#2d8a5b]" />
        <CloudUpload v-else class="w-4 h-4 text-[#1f5f99]" />
        <span>{{ cloudSubmitted ? '已上传云端 · 查看排行' : '提交成绩到云端排行榜' }}</span>
      </button>
    </div>

    <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        @click="playConfirm(); emit('go-gacha')"
        class="sb-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#ffe89e] hover:bg-[#ffdf7a] text-[#3a2d28] font-black text-base cursor-pointer"
      >
        <Sparkles class="w-5 h-5 text-[#ff6b4a]" />
        <span>去抽塔罗牌</span>
      </button>

      <button
        type="button"
        @click="playConfirm(); emit('again')"
        class="sb-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] font-black text-base cursor-pointer"
      >
        <RotateCcw class="w-5 h-5 stroke-[2.5]" />
        <span>再玩一关</span>
      </button>

      <button
        type="button"
        @click="playTap(); emit('home')"
        class="sb-btn inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#fffbf2] hover:bg-[#fff3c4] text-[#3a2d28] font-black text-base cursor-pointer"
      >
        <Home class="w-5 h-5 stroke-[2.5]" />
        <span>重新选关</span>
      </button>
    </div>

    <!-- 提交成绩填名选头像弹窗 -->
    <SubmitScoreModal
      v-if="submitMode"
      :mode="submitMode"
      :unit-label="unitShortLabel"
      :full-context="contextLabel"
      :difficulty="difficulty"
      :score="result.score"
      :max-score="result.maxScore"
      @close="submitMode = null"
      @submitted="handleSubmitted"
    />
  </section>
</template>
