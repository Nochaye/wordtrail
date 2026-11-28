<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { ArrowLeft, Check, Lightbulb, Volume2, X, ArrowRight } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'
import { matches, speakWord } from '../utils/quiz.js'

const props = defineProps({
  contextLabel: { type: String, required: true },
  questions: { type: Array, required: true },
  difficulty: { type: String, required: true }
})

const emit = defineEmits(['back', 'finish'])

const index = ref(0)
const selected = ref(new Set())
const solved = ref(false)
const lastCorrect = ref(false)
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
  const prefix = lastCorrect.value
    ? `答对了，+${POINTS_PER_QUESTION} 分！`
    : '本题 0 分，记住正确图片哦。'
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
  }
}

function submitAnswer() {
  if (solved.value || selected.value.size === 0) return
  const correct = matches(currentQ.value, selected.value)
  lastCorrect.value = correct
  if (!correct) {
    const nextMissed = new Set(missed.value)
    nextMissed.add(index.value)
    missed.value = nextMissed
  }
  solved.value = true

  // 答错时展示正确答案，约 3.5 秒后自动进入下一题
  if (!correct) {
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
      score: (props.questions.length - missed.value.size) * POINTS_PER_QUESTION,
      maxScore: props.questions.length * POINTS_PER_QUESTION
    })
  }
}

/** 计算每张图片卡片的状态样式 */
function optionCardClass(option, i) {
  const isPicked = selected.value.has(i)
  if (!solved.value) {
    return isPicked
      ? 'bg-emerald-50 border-emerald-500 border-b-emerald-600 ring-2 ring-emerald-400/50 anim-select'
      : 'bg-white border-slate-200 border-b-slate-300 hover:border-teal-300 hover:bg-sky-50/40'
  }
  if (option.correct) {
    return 'bg-emerald-50 border-emerald-500 border-b-emerald-600 ring-2 ring-emerald-400/50'
  }
  if (isPicked) {
    return 'bg-rose-50 border-rose-500 border-b-rose-600 anim-shake'
  }
  return 'bg-slate-50/70 border-slate-200 opacity-65'
}
</script>

<template>
  <section
    class="max-w-4xl mx-auto rounded-3xl bg-white border-2 border-teal-200/90 p-4 sm:p-8 shadow-[0_8px_0_#c6e4e6]"
  >
    <!-- 顶部栏：返回 + 单元信息 + 题号 -->
    <div class="flex items-center justify-between gap-2">
      <button
        type="button"
        @click="emit('back')"
        class="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 border-b-4 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer shrink-0"
      >
        <ArrowLeft class="w-4 h-4" />
        <span>返回选关</span>
      </button>

      <span class="text-xs sm:text-sm font-bold text-slate-500 truncate px-2 text-center">
        {{ contextLabel }}
      </span>

      <strong class="text-xs sm:text-sm font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full shrink-0">
        第 {{ index + 1 }} / {{ questions.length }} 题
      </strong>
    </div>

    <!-- 圆润动画进度条 -->
    <div class="mt-3.5 h-3.5 w-full rounded-full bg-slate-100 overflow-hidden p-0.5">
      <div
        class="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-300 ease-out"
        :style="{ width: progressPercent + '%' }"
      />
    </div>

    <!-- 英文单词题目区 -->
    <div :key="index" class="anim-pop text-center mt-5 mb-5">
      <span
        class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs sm:text-sm font-extrabold"
        :class="
          currentQ.multi
            ? 'bg-amber-100 text-amber-900 border border-amber-300'
            : 'bg-teal-100 text-teal-900 border border-teal-300'
        "
      >
        {{ currentQ.multi ? '多选题' : '单选题' }} · {{ POINTS_PER_QUESTION }} 分
      </span>

      <div class="mt-2 flex items-center justify-center gap-3 flex-wrap">
        <h1
          lang="en"
          class="text-4xl sm:text-6xl font-black tracking-tight text-slate-800 m-0 break-words"
        >
          {{ currentQ.word }}
        </h1>
        <button
          type="button"
          @click="speakWord(currentQ.word)"
          aria-label="朗读单词"
          title="点击听发音"
          class="btn-3d w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 border-b-4 text-sky-600 flex items-center justify-center cursor-pointer"
        >
          <Volume2 class="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>

      <p class="text-sm sm:text-base font-semibold text-slate-500 mt-1.5 mb-0">
        {{ hintText }}
      </p>
    </div>

    <!-- 2x2 看词选图卡片网格 -->
    <div :key="'grid-' + index" class="grid grid-cols-2 gap-3 sm:gap-4 max-w-3xl mx-auto">
      <button
        v-for="(option, i) in currentQ.options"
        :key="index + '-' + i"
        type="button"
        :disabled="solved"
        :aria-pressed="String(selected.has(i))"
        @click="toggleOption(i)"
        class="btn-3d anim-pop relative rounded-2xl border-2 border-b-[5px] p-3 pt-8 sm:p-4 sm:pt-4 h-36 sm:h-44 grid grid-cols-[1.25fr_1fr] items-center gap-2 cursor-pointer disabled:cursor-default text-left"
        :class="optionCardClass(option, i)"
        :style="{ animationDelay: i * 40 + 'ms' }"
      >
        <!-- 左上角 A/B/C/D 徽章 -->
        <span
          class="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-xs sm:text-sm font-extrabold border"
          :class="
            solved && option.correct
              ? 'bg-emerald-600 text-white border-emerald-700'
              : solved && selected.has(i) && !option.correct
                ? 'bg-rose-600 text-white border-rose-700'
                : selected.has(i)
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-white text-slate-600 border-slate-200'
          "
        >
          {{ 'ABCD'[i] }}
          <Check v-if="solved && option.correct" class="w-3.5 h-3.5 stroke-[3]" />
          <X v-else-if="solved && selected.has(i) && !option.correct" class="w-3.5 h-3.5 stroke-[3]" />
        </span>

        <!-- 配图 -->
        <div class="w-full h-full min-h-0 flex items-center justify-center">
          <img
            :src="option.image"
            alt=""
            class="max-w-full max-h-full object-contain select-none pointer-events-none"
          />
        </div>

        <!-- 中文图注 -->
        <span class="text-base sm:text-2xl font-extrabold text-slate-800 text-center leading-snug break-words">
          {{ option.zh }}
        </span>
      </button>
    </div>

    <!-- 底部操作与反馈栏 -->
    <div class="max-w-3xl mx-auto mt-5 flex flex-wrap items-center justify-between gap-3">
      <!-- 提示图按钮（仅基础模式） -->
      <button
        v-if="difficulty === 'basic'"
        type="button"
        @click="showTip = !showTip"
        :aria-expanded="String(showTip)"
        class="btn-3d inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 border-b-4 text-sm font-bold text-amber-900 cursor-pointer"
      >
        <Lightbulb class="w-4 h-4 text-amber-500" />
        <span>{{ showTip ? '收起提示图' : '看提示图' }}</span>
      </button>
      <div v-else />

      <!-- 判分反馈文字 -->
      <div
        v-if="feedbackText"
        role="status"
        class="anim-pop flex-1 min-w-[200px] text-center sm:text-left px-4 py-2 rounded-xl text-sm sm:text-base font-extrabold"
        :class="
          lastCorrect
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-rose-50 text-rose-800 border border-rose-200'
        "
      >
        {{ feedbackText }}
      </div>

      <!-- 多选提交按钮 -->
      <button
        v-if="currentQ.multi && !solved"
        type="button"
        :disabled="selected.size === 0"
        @click="submitAnswer"
        class="btn-3d ml-auto inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-base border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 cursor-pointer disabled:opacity-45 disabled:cursor-default"
      >
        <Check class="w-5 h-5 stroke-[2.8]" />
        <span>确认选择</span>
      </button>

      <!-- 下一题 / 查看结果按钮 -->
      <button
        v-if="solved"
        type="button"
        @click="goNext"
        class="btn-3d ml-auto inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-base border-2 border-teal-700 border-b-[5px] border-b-teal-800 cursor-pointer"
      >
        <span>{{ index + 1 === questions.length ? '查看闯关结果' : '下一题' }}</span>
        <ArrowRight class="w-5 h-5" />
      </button>
    </div>

    <!-- 基础模式的提示图卡片 -->
    <div
      v-if="difficulty === 'basic' && showTip"
      class="anim-pop max-w-3xl mx-auto mt-4 p-3 rounded-2xl bg-amber-50/70 border border-amber-200 inline-flex items-center gap-3"
    >
      <img
        :src="currentQ.example"
        alt="本题单词的示例图"
        class="w-24 h-20 object-contain bg-white rounded-xl p-1.5 border border-amber-200"
      />
      <span class="text-xs sm:text-sm font-bold text-amber-900">
        提示示例图：找一找和它意思一样的图片吧！
      </span>
    </div>
  </section>
</template>
