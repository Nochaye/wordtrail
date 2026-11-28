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

  // 计分：单选全对 +10；多选全对 +10，选对 1 个 +5（若勾选超过 2 个则按多选扣分，防全选）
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

  // 未全对时展示正确答案，约 3.5 秒后自动进入下一题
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

/** 绘本风 2x2 选项卡片状态样式 */
function optionCardClass(option, i) {
  const isPicked = selected.value.has(i)
  if (!solved.value) {
    return isPicked
      ? 'bg-[#c9f2dc] anim-select'
      : 'bg-[#fffdf9] hover:bg-[#fff7df]'
  }
  if (option.correct) {
    return 'bg-[#b9f0d0]'
  }
  if (isPicked) {
    return 'bg-[#ffd3cb] anim-shake'
  }
  return 'bg-[#f5efe2] opacity-60'
}
</script>

<template>
  <section
    class="sb-card max-w-4xl mx-auto rounded-3xl bg-[#fffdf9] p-4 sm:p-8"
  >
    <!-- 顶部栏：返回 + 单元信息 + 题号 -->
    <div class="flex items-center justify-between gap-2">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffbf2] hover:bg-[#fff3c4] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer shrink-0"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回选关</span>
      </button>

      <span class="text-xs sm:text-sm font-extrabold text-[#6b5951] truncate px-2 text-center">
        {{ contextLabel }}
      </span>

      <strong class="sb-card-sm text-xs sm:text-sm font-black text-[#3a2d28] bg-[#ffe89e] px-3 py-1 rounded-full shrink-0">
        第 {{ index + 1 }} / {{ questions.length }} 题
      </strong>
    </div>

    <!-- 绘本风粗描边进度条 -->
    <div class="mt-4 h-4 w-full rounded-full bg-[#f4ebd9] border-2 border-[#3a2d28] overflow-hidden p-0.5">
      <div
        class="h-full rounded-full bg-[#ff6b4a] transition-all duration-300 ease-out"
        :style="{ width: progressPercent + '%' }"
      />
    </div>

    <!-- 英文单词题目手账横幅 -->
    <div
      :key="index"
      class="anim-pop mt-5 mb-5 rounded-2xl bg-[#fff6d6] border-2 border-[#3a2d28] p-4 sm:p-5 text-center shadow-[3px_3px_0_#3a2d28]"
    >
      <span
        class="inline-flex items-center gap-1.5 px-3.5 py-0.5 rounded-full text-xs sm:text-sm font-black border-[1.5px] border-[#3a2d28]"
        :class="currentQ.multi ? 'bg-[#ffd89b] text-[#3a2d28]' : 'bg-[#c9f2dc] text-[#3a2d28]'"
      >
        {{ currentQ.multi ? '多选题' : '单选题' }} · {{ POINTS_PER_QUESTION }} 分
      </span>

      <div class="mt-2 flex items-center justify-center gap-3 flex-wrap">
        <h1
          lang="en"
          class="text-4xl sm:text-6xl font-black tracking-tight text-[#3a2d28] m-0 break-words"
        >
          {{ currentQ.word }}
        </h1>
        <button
          type="button"
          @click="speakWord(currentQ.word)"
          aria-label="朗读单词"
          title="点击听发音"
          class="sb-btn w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#d9ecff] hover:bg-[#c5e2ff] text-[#3a2d28] flex items-center justify-center cursor-pointer"
        >
          <Volume2 class="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
        </button>
      </div>

      <p class="text-sm sm:text-base font-bold text-[#6b5951] mt-1.5 mb-0">
        {{ hintText }}
      </p>
    </div>

    <!-- 2x2 看词选图绘本卡片网格 -->
    <div :key="'grid-' + index" class="grid grid-cols-2 gap-3.5 sm:gap-4 max-w-3xl mx-auto">
      <button
        v-for="(option, i) in currentQ.options"
        :key="index + '-' + i"
        type="button"
        :disabled="solved"
        :aria-pressed="String(selected.has(i))"
        @click="toggleOption(i)"
        class="sb-btn anim-pop relative rounded-2xl p-3 pt-8 sm:p-4 sm:pt-4 h-36 sm:h-44 grid grid-cols-[1.25fr_1fr] items-center gap-2 cursor-pointer text-left"
        :class="optionCardClass(option, i)"
        :style="{ animationDelay: i * 40 + 'ms' }"
      >
        <!-- 左上角邮票式 A/B/C/D 徽章 -->
        <span
          class="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-black border-[1.5px] border-[#3a2d28]"
          :class="
            solved && option.correct
              ? 'bg-[#2eb872] text-white'
              : solved && selected.has(i) && !option.correct
                ? 'bg-[#ff5a45] text-white'
                : selected.has(i)
                  ? 'bg-[#3a2d28] text-[#fffdf9]'
                  : 'bg-[#fffbf2] text-[#3a2d28]'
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
        <span class="text-base sm:text-2xl font-black text-[#3a2d28] text-center leading-snug break-words">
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
        @click="playTap(); showTip = !showTip"
        :aria-expanded="String(showTip)"
        class="sb-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#ffe89e] hover:bg-[#ffdf7a] text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <Lightbulb class="w-4 h-4 text-[#3a2d28]" />
        <span>{{ showTip ? '收起提示图' : '看提示图' }}</span>
      </button>
      <div v-else />

      <!-- 判分反馈条 -->
      <div
        v-if="feedbackText"
        role="status"
        class="anim-pop sb-card-sm flex-1 min-w-[200px] text-center sm:text-left px-4 py-2 rounded-xl text-sm sm:text-base font-black text-[#3a2d28]"
        :class="
          lastEarned === POINTS_PER_QUESTION
            ? 'bg-[#c9f2dc]'
            : lastEarned > 0
              ? 'bg-[#ffe89e]'
              : 'bg-[#ffd3cb]'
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
        class="sb-btn ml-auto inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] font-black text-base cursor-pointer"
      >
        <Check class="w-5 h-5 stroke-[2.8]" />
        <span>确认选择</span>
      </button>

      <!-- 下一题 / 查看结果按钮 -->
      <button
        v-if="solved"
        type="button"
        @click="playConfirm(); goNext()"
        class="sb-btn ml-auto inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] font-black text-base cursor-pointer"
      >
        <span>{{ index + 1 === questions.length ? '查看闯关结果' : '下一题' }}</span>
        <ArrowRight class="w-5 h-5 stroke-[2.5]" />
      </button>
    </div>

    <!-- 基础模式的提示图手账贴纸 -->
    <div
      v-if="difficulty === 'basic' && showTip"
      class="anim-pop sb-card-sm max-w-3xl mx-auto mt-4 p-3 rounded-2xl bg-[#fff6d6] inline-flex items-center gap-3"
    >
      <img
        :src="currentQ.example"
        alt="本题单词的示例图"
        class="w-24 h-20 object-contain bg-[#fffdf9] rounded-xl p-1.5 border-2 border-[#3a2d28]"
      />
      <span class="text-xs sm:text-sm font-black text-[#3a2d28]">
        提示示例图：找一找和它意思一样的图片吧！
      </span>
    </div>
  </section>
</template>
