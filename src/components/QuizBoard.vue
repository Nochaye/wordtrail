<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { ArrowLeft, Check, Lightbulb, Volume2, X, ArrowRight } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'
import { matches, speakWord } from '../utils/quiz.js'
import { playConfirm, playCorrect, playWrong, playTap } from '../utils/sound.js'

const props = defineProps({
  contextLabel: { type: String, required: true },
  questions: { type: Array, required: true },
  difficulty: { type: String, required: true }
})

const emit = defineEmits(['back', 'finish'])

const index = ref(0)
const selected = ref(new Set())
const solved = ref(false)
const lastEarned = ref(0)
const totalScore = ref(0)
const missed = ref(new Set())
const showTip = ref(false)

let advanceTimer = null

const currentQ = computed(() => props.questions[index.value])

const progressPercent = computed(() => {
  const done = solved.value ? index.value + 1 : index.value
  return Math.round((done / props.questions.length) * 100)
})

const hintText = computed(() => {
  if (!currentQ.value.multi) return '点一张符合单词的图片。'
  return props.difficulty === 'basic'
    ? '选出两张符合单词的图片，再点确认。'
    : '选出所有符合单词的图片，再点确认。'
})

const correctLetters = computed(() =>
  currentQ.value.options
    .map((opt, i) => (opt.correct ? 'ABCD'[i] : null))
    .filter(Boolean)
    .join('、')
)

const feedbackText = computed(() => {
  if (!solved.value) return ''
  let prefix = '本题 0 分，记住正确图片哦。'
  if (lastEarned.value === POINTS_PER_QUESTION) {
    prefix = `答对了，+${POINTS_PER_QUESTION} 分！`
  } else if (lastEarned.value > 0) {
    prefix = `选对 1 个，+${lastEarned.value} 分！`
  }
  return `${prefix}正确答案：${correctLetters.value}`
})

function clearTimer() {
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = null
  }
}

onBeforeUnmount(clearTimer)

function toggleOption(i) {
  if (solved.value) return
  const next = new Set(selected.value)
  if (!currentQ.value.multi) next.clear()
  if (next.has(i)) next.delete(i)
  else next.add(i)
  selected.value = next

  if (!currentQ.value.multi) {
    submitAnswer()
  } else {
    playTap()
  }
}

function submitAnswer() {
  if (solved.value || selected.value.size === 0) return
  const q = currentQ.value
  const fullCorrect = matches(q, selected.value)

  let earned = 0
  if (fullCorrect) {
    earned = POINTS_PER_QUESTION
  } else if (q.multi) {
    let rightPicked = 0
    for (const i of selected.value) {
      if (q.options[i]?.correct) rightPicked += 1
    }
    const extraPicks = Math.max(0, selected.value.size - 2)
    earned = Math.min(5, Math.max(0, (rightPicked - extraPicks) * 5))
  }

  lastEarned.value = earned
  totalScore.value += earned

  if (fullCorrect) {
    playCorrect()
  } else {
    if (earned > 0) playCorrect()
    else playWrong()
    const nextMissed = new Set(missed.value)
    nextMissed.add(index.value)
    missed.value = nextMissed
  }
  solved.value = true

  if (!fullCorrect) {
    clearTimer()
    advanceTimer = setTimeout(() => {
      goNext()
    }, 3500)
  }
}

function goNext() {
  if (!solved.value) return
  clearTimer()
  if (index.value + 1 < props.questions.length) {
    index.value += 1
    selected.value = new Set()
    solved.value = false
    showTip.value = false
  } else {
    emit('finish', {
      total: props.questions.length,
      missedWords: [...missed.value].map(i => props.questions[i].word),
      score: totalScore.value,
      maxScore: props.questions.length * POINTS_PER_QUESTION
    })
  }
}

function optionCardClass(option, i) {
  const isPicked = selected.value.has(i)
  if (!solved.value) {
    return isPicked ? 'is-selected anim-select' : ''
  }
  if (option.correct) return 'is-correct'
  if (isPicked) return 'is-wrong anim-shake'
  return 'is-dimmed'
}
</script>

<template>
  <section class="star-card max-w-4xl mx-auto p-4 sm:p-8">
    <!-- 顶部栏：返回 + 单元信息 + 题号 -->
    <div class="flex items-center justify-between gap-2">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm shrink-0"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.4]" />
        <span>返回选关</span>
      </button>

      <span class="text-xs sm:text-sm font-bold star-muted truncate px-2 text-center">
        {{ contextLabel }}
      </span>

      <span class="ver-tag shrink-0 tabular-nums text-xs px-3 py-1">
        第 {{ index + 1 }} / {{ questions.length }} 题
      </span>
    </div>

    <!-- 丝滑进度条 -->
    <div class="mt-4 h-2.5 w-full rounded-full overflow-hidden" style="background: var(--star-well);">
      <div
        class="h-full rounded-full bg-gradient-to-r from-[#fec195] to-[#10B981] transition-[width] duration-300 ease-out"
        :style="{ width: progressPercent + '%' }"
      />
    </div>

    <!-- 英文单词题目主横幅 -->
    <div
      :key="index"
      class="anim-pop star-surface-2 mt-5 mb-5 p-4 sm:p-6 text-center"
    >
      <span
        class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold border"
        :style="
          currentQ.multi
            ? 'background: var(--star-indigo-soft); color: var(--star-indigo-text); border-color: rgba(99, 102, 241, 0.3);'
            : 'background: var(--star-emerald-soft); color: var(--star-emerald-text); border-color: rgba(16, 185, 129, 0.3);'
        "
      >
        {{ currentQ.multi ? '多选题' : '单选题' }} · {{ POINTS_PER_QUESTION }} 分
      </span>

      <div class="mt-2.5 min-h-[52px] sm:min-h-[64px] flex flex-wrap sm:flex-nowrap items-center justify-center gap-2.5 sm:gap-3">
        <h1
          lang="en"
          class="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight star-text m-0 leading-tight break-words text-center min-w-0"
        >
          {{ currentQ.word }}
        </h1>
        <button
          type="button"
          @click="speakWord(currentQ.word)"
          aria-label="朗读单词"
          title="点击听发音"
          class="icon-btn w-10 h-10 sm:w-12 sm:h-12 rounded-2xl text-[var(--star-peach-text)] shrink-0"
        >
          <Volume2 class="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.3]" />
        </button>
      </div>

      <p class="text-xs sm:text-sm font-semibold star-muted mt-2 mb-0">
        {{ hintText }}
      </p>
    </div>

    <!-- 2x2 看词选图触感卡片网格（手机端上下排布，平板/桌面端左右排布，角标留足顶部空间） -->
    <div :key="'grid-' + index" class="grid grid-cols-2 gap-3 sm:gap-4 max-w-3xl mx-auto">
      <button
        v-for="(option, i) in currentQ.options"
        :key="index + '-' + i"
        type="button"
        :disabled="solved"
        :aria-pressed="String(selected.has(i))"
        @click="toggleOption(i)"
        class="star-opt relative p-2.5 pt-8 sm:p-4 sm:pt-9 min-h-[158px] sm:h-46 flex flex-col sm:grid sm:grid-cols-[1.2fr_1fr] items-center justify-center gap-2 sm:gap-2.5 text-center sm:text-left"
        :class="optionCardClass(option, i)"
      >
        <!-- 左上角 A/B/C/D 徽章 -->
        <span
          class="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 inline-flex items-center gap-0.5 px-2 sm:px-2.5 py-0.5 rounded-lg text-xs font-extrabold"
          :class="
            solved && option.correct
              ? 'bg-[#10B981] text-white'
              : solved && selected.has(i) && !option.correct
                ? 'bg-[#ef4444] text-white'
                : selected.has(i)
                  ? 'bg-[#181818] text-[#fec195]'
                  : 'star-surface-2 star-text'
          "
        >
          {{ 'ABCD'[i] }}
          <Check v-if="solved && option.correct" class="w-3.5 h-3.5 stroke-[3]" />
          <X v-else-if="solved && selected.has(i) && !option.correct" class="w-3.5 h-3.5 stroke-[3]" />
        </span>

        <!-- 配图（柔光插画底台，深色模式下同样清晰明亮） -->
        <div class="star-art-box w-full h-22 sm:h-full min-h-0 p-2 flex items-center justify-center">
          <img
            :src="option.image"
            alt=""
            class="max-w-full max-h-full object-contain select-none pointer-events-none"
          />
        </div>

        <!-- 中文图注 -->
        <span class="text-sm sm:text-xl font-extrabold text-center leading-tight break-words line-clamp-2 w-full">
          {{ option.zh }}
        </span>
      </button>
    </div>

    <!-- 底部操作与反馈栏（预留最小高度，答题出反馈时界面不跳动） -->
    <div class="max-w-3xl mx-auto mt-5 min-h-[52px] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
      <button
        v-if="difficulty === 'basic'"
        type="button"
        @click="playTap(); showTip = !showTip"
        :aria-expanded="String(showTip)"
        class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm shrink-0"
      >
        <Lightbulb class="w-4 h-4 text-[var(--star-peach-text)] shrink-0" />
        <span>{{ showTip ? '收起提示图' : '看提示图' }}</span>
      </button>

      <div
        v-if="feedbackText"
        role="status"
        class="anim-pop w-full sm:w-auto sm:flex-1 min-w-0 text-center sm:text-left px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold border"
        :style="
          lastEarned === POINTS_PER_QUESTION
            ? 'background: var(--star-emerald-soft); border-color: rgba(16, 185, 129, 0.4); color: var(--star-emerald-text);'
            : lastEarned > 0
              ? 'background: var(--star-peach-soft); border-color: rgba(254, 193, 149, 0.5); color: var(--star-text);'
              : 'background: var(--star-danger-soft); border-color: rgba(239, 68, 68, 0.4); color: var(--star-danger-text);'
        "
      >
        {{ feedbackText }}
      </div>

      <button
        v-if="currentQ.multi && !solved"
        type="button"
        :disabled="selected.size === 0"
        @click="submitAnswer"
        class="star-btn ml-auto inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 text-sm sm:text-base shrink-0"
      >
        <Check class="w-5 h-5 stroke-[2.8]" />
        <span>确认选择</span>
      </button>

      <button
        v-if="solved"
        type="button"
        @click="playConfirm(); goNext()"
        class="star-btn ml-auto inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 text-sm sm:text-base shrink-0"
      >
        <span>{{ index + 1 === questions.length ? '查看闯关结果' : '下一题' }}</span>
        <ArrowRight class="w-5 h-5 stroke-[2.5]" />
      </button>
    </div>

    <!-- 基础模式的提示图卡 -->
    <div
      v-if="difficulty === 'basic' && showTip"
      class="anim-pop star-surface-2 max-w-3xl mx-auto mt-4 p-3 flex w-full items-center gap-3"
    >
      <div class="star-art-box w-24 h-20 p-2 flex items-center justify-center shrink-0">
        <img
          :src="currentQ.example"
          alt="本题单词的示例图"
          class="w-full h-full object-contain"
        />
      </div>
      <span class="text-xs sm:text-sm font-bold star-text">
        提示示例图：找一找和它意思一样的图片吧！
      </span>
    </div>
  </section>
</template>
