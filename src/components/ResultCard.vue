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

const submitMode = ref(null)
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

const accuracyPct = computed(() => Math.round(ratio.value * 100))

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
  <section class="anim-pop star-card max-w-2xl mx-auto p-6 sm:p-9 text-center">
    <div class="inline-flex items-center justify-center w-18 h-18 rounded-2xl bg-[#fec195]/20 border border-[#fec195]/40 mb-3">
      <Trophy class="w-9 h-9 text-[var(--star-peach-text)] stroke-[2.2]" />
    </div>

    <p class="text-xs sm:text-sm font-bold star-muted m-0">{{ contextLabel }}</p>
    <h1 class="text-2xl sm:text-3xl font-extrabold star-text mt-1 mb-3">通关！</h1>

    <!-- 星星评定 -->
    <div class="flex items-center justify-center gap-2.5 mb-5" aria-hidden="true">
      <Star
        v-for="n in 3"
        :key="n"
        class="w-9 h-9 transition-transform"
        :class="
          n <= starCount
            ? 'text-[#f59e0b] fill-[#ffd43b] scale-110 drop-shadow-[0_0_8px_rgba(255,212,59,0.45)]'
            : 'star-muted opacity-25'
        "
      />
    </div>

    <!-- Uiverse tiny-emu-37 得分与奖励双卡 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left mb-5">
      <div class="uiverse-stat-card">
        <div class="uiverse-stat-title">
          <span class="uiverse-stat-badge">
            <Trophy class="w-3.5 h-3.5" />
          </span>
          <p class="uiverse-stat-title-text">得分</p>
          <p class="uiverse-stat-percent">
            <span>{{ accuracyPct }}%</span>
          </p>
        </div>
        <div class="uiverse-stat-data">
          <p class="uiverse-stat-value">{{ result.score }} / {{ result.maxScore }} 分</p>
          <div class="uiverse-stat-range">
            <div class="uiverse-stat-fill" :style="{ transform: `scaleX(${ratio})` }"></div>
          </div>
        </div>
      </div>

      <div class="uiverse-stat-card is-upload">
        <div class="uiverse-stat-title">
          <span class="uiverse-stat-badge">
            <Sparkles class="w-3.5 h-3.5" />
          </span>
          <p class="uiverse-stat-title-text">奖励</p>
          <p class="uiverse-stat-percent">
            <span v-if="result.notice">—</span>
            <span v-else>{{ result.rainbowEarned > 0 ? `+${result.rainbowEarned} 彩星` : '已获' }}</span>
          </p>
        </div>
        <div class="uiverse-stat-data">
          <p class="uiverse-stat-value">
            <template v-if="result.notice">{{ result.notice }}</template>
            <template v-else>+{{ result.yellowEarned }} 黄星</template><template v-if="result.rainbowEarned > 0"> · +{{ result.rainbowEarned }} 彩星</template>
          </p>
          <div class="uiverse-stat-range">
            <div
              class="uiverse-stat-fill"
              :style="{ transform: `scaleX(${result.rainbowEarned > 0 ? 1 : Math.max(0.35, ratio)})` }"
            ></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 错词回顾或满分表扬 -->
    <div
      class="p-4 rounded-2xl border text-sm font-bold"
      :style="
        result.missedWords.length
          ? 'background: var(--star-danger-soft); border-color: rgba(239, 68, 68, 0.3); color: var(--star-text);'
          : 'background: var(--star-emerald-soft); border-color: rgba(16, 185, 129, 0.3); color: var(--star-emerald-text);'
      "
    >
      <template v-if="result.missedWords.length">
        <p class="m-0 mb-2.5">本关错词：</p>
        <div class="flex flex-wrap justify-center gap-2" lang="en">
          <span
            v-for="(word, i) in result.missedWords"
            :key="result.missedEntries[i].wordSenseId"
            class="px-3 py-1 rounded-full star-surface-2 star-text font-extrabold text-xs sm:text-sm"
          >
            {{ word }}
          </span>
        </div>
        <div class="mt-3">
          <button
            type="button"
            @click="playTap(); emit('go-wrong-book')"
            class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
          >
            <span>去错词本</span>
          </button>
        </div>
      </template>
      <p v-else class="m-0">全对 ✨</p>
    </div>

    <!-- 成绩提交到排行榜（本地 / 云端） -->
    <div class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        type="button"
        @click="openSubmit('local')"
        class="star-btn-ghost inline-flex items-center justify-center gap-2 px-4 py-3 text-sm"
        :class="localSubmitted ? 'border-[#10B981]/50 text-[#10B981]' : ''"
      >
        <CheckCircle2 v-if="localSubmitted" class="w-4 h-4 text-[#10B981]" />
        <Trophy v-else class="w-4 h-4 text-[var(--star-peach-text)]" />
        <span>{{ localSubmitted ? '已存本地' : '存本地榜' }}</span>
      </button>

      <button
        type="button"
        :disabled="!result.roundId || !!result.notice"
        @click="openSubmit('cloud')"
        class="star-btn-ghost inline-flex items-center justify-center gap-2 px-4 py-3 text-sm"
        :class="cloudSubmitted ? 'border-[#10B981]/50 text-[#10B981]' : ''"
      >
        <CheckCircle2 v-if="cloudSubmitted" class="w-4 h-4 text-[#10B981]" />
        <CloudUpload v-else class="w-4 h-4 text-[#6366F1]" />
        <span>{{ cloudSubmitted ? '已传云端' : '传云端榜' }}</span>
      </button>
    </div>

    <div class="mt-6 grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-2.5 sm:gap-3">
      <button
        type="button"
        @click="playConfirm(); emit('again')"
        class="star-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-base"
      >
        <RotateCcw class="w-4 h-4 stroke-[2.5]" />
        <span>再来</span>
      </button>

      <button
        type="button"
        @click="playConfirm(); emit('go-gacha')"
        class="star-btn-indigo w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-base"
      >
        <Sparkles class="w-4 h-4" />
        <span>抽卡</span>
      </button>

      <button
        type="button"
        @click="playTap(); emit('home')"
        class="star-btn-ghost w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm sm:text-base"
      >
        <Home class="w-4 h-4 stroke-[2.3]" />
        <span>选关</span>
      </button>
    </div>

    <SubmitScoreModal
      v-if="submitMode"
      :mode="submitMode"
      :unit-label="unitShortLabel"
      :full-context="contextLabel"
      :difficulty="difficulty"
      :round-id="result.roundId"
      :score="result.score"
      :max-score="result.maxScore"
      @close="submitMode = null"
      @submitted="handleSubmitted"
    />
  </section>
</template>
