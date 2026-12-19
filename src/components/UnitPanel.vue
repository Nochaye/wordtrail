<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronDown, Play, BookText, Lightbulb, Flame, Shuffle } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'
import { playBubble, playConfirm, playTap } from '../utils/sound.js'

const props = defineProps({
  units: { type: Array, default: () => [] },
  fullBookUnit: { type: Object, default: null },
  selectedUnit: { type: Object, required: true },
  isTopicMode: { type: Boolean, default: false },
  difficulty: { type: String, required: true }
})

const emit = defineEmits(['select-unit', 'update:difficulty', 'start'])

const showWords = ref(false)

watch(
  () => props.selectedUnit,
  () => {
    showWords.value = false
  }
)

const questionCount = computed(() => {
  const limit = props.selectedUnit.drawCount || (props.selectedUnit.book ? props.selectedUnit.words.length : 8)
  return Math.min(limit, props.selectedUnit.words.length)
})

const maxScore = computed(() => questionCount.value * POINTS_PER_QUESTION)

const isRandomDraw = computed(
  () =>
    Boolean(props.selectedUnit.isFullBook) ||
    props.isTopicMode ||
    (props.selectedUnit.drawCount && props.selectedUnit.words.length > props.selectedUnit.drawCount)
)

const previewSamples = computed(() => props.selectedUnit.words.slice(0, 4))

function parseUnitTitle(name) {
  if (!name.startsWith('Unit ')) return { badge: '', title: name }
  const parts = name.slice(5).split(' ')
  return { badge: 'Unit ' + parts[0], title: parts.slice(1).join(' ') }
}
</script>

<template>
  <section class="star-card h-full min-w-0 p-5 sm:p-6 flex flex-col justify-between">
    <div class="min-w-0 flex-1 flex flex-col">
      <!-- 顶部标题 + 右侧题目与满分摘要（固定单行/换行结构，切单元绝不跳动） -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 mb-5">
        <h2 class="text-xl sm:text-2xl font-extrabold star-text m-0 whitespace-nowrap leading-none tracking-tight">
          {{ isTopicMode ? selectedUnit.name : '选单元' }}
        </h2>
        <span class="self-start sm:self-auto px-3.5 py-1.5 rounded-full star-well text-xs sm:text-sm font-extrabold star-muted tabular-nums whitespace-nowrap shrink-0 leading-none">
          {{ questionCount }} 题 · {{ maxScore }} 分
        </span>
      </div>

      <!-- 课本模式：放大宽敞的 3x2 单元网格 + 整册随机闯关 -->
      <div v-if="!isTopicMode && units.length" class="mb-6">
        <div
          class="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3.5"
          role="group"
          aria-label="选择单元"
        >
          <button
            v-for="unit in units"
            :key="unit.book + '-' + unit.name"
            type="button"
            :aria-pressed="String(unit.name === selectedUnit.name)"
            @click="playBubble(); emit('select-unit', unit)"
            class="star-opt flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-4 text-left min-w-0"
            :class="{ 'is-selected': unit.name === selectedUnit.name }"
          >
            <span class="star-art-box w-10 h-10 sm:w-12 sm:h-12 shrink-0 p-1.5 flex items-center justify-center">
              <img
                :src="unit.words[0].images[0]"
                alt=""
                class="w-full h-full object-contain"
              />
            </span>
            <span class="min-w-0 flex-1 leading-tight">
              <small
                v-if="parseUnitTitle(unit.name).badge"
                class="star-opt-sub block text-[11px] sm:text-xs font-bold uppercase tracking-wide star-muted whitespace-nowrap"
              >
                {{ parseUnitTitle(unit.name).badge }}
              </small>
              <strong class="block text-sm sm:text-base font-extrabold truncate mt-0.5">
                {{ parseUnitTitle(unit.name).title }}
              </strong>
            </span>
          </button>
        </div>

        <!-- 整册综合随机测（手机端固定双行 / 桌面端固定单行，点击不跳动） -->
        <button
          v-if="fullBookUnit"
          type="button"
          :aria-pressed="String(Boolean(selectedUnit.isFullBook))"
          @click="playBubble(); emit('select-unit', fullBookUnit)"
          class="star-opt mt-3 w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2 px-4 py-3 text-left"
          :class="{ 'is-selected': selectedUnit.isFullBook }"
        >
          <span class="inline-flex items-center gap-2 font-extrabold text-sm whitespace-nowrap shrink-0">
            <Shuffle class="w-4 h-4 shrink-0" :class="selectedUnit.isFullBook ? 'text-[#181818]' : 'text-[var(--star-peach-text)]'" />
            <span>整册随机</span>
          </span>
          <span class="star-opt-sub text-xs font-semibold star-muted tabular-nums whitespace-nowrap">
            {{ fullBookUnit.words.length }} 词
          </span>
        </button>
      </div>

      <!-- 专项模式：均衡留白的 4 词条预览区 -->
      <div v-else class="mb-5 flex-1 flex items-center">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
          <div
            v-for="item in previewSamples"
            :key="item.word"
            class="star-surface-2 p-4 sm:py-6 sm:px-3.5 flex flex-col items-center justify-center text-center gap-2.5"
          >
            <span class="star-art-box w-16 h-16 sm:w-20 sm:h-20 p-2.5 flex items-center justify-center">
              <img :src="item.images[0]" alt="" class="w-full h-full object-contain" />
            </span>
            <strong class="text-sm sm:text-base font-extrabold star-text truncate w-full" lang="en">
              {{ item.word }}
            </strong>
            <span class="text-xs font-semibold star-muted">{{ item.zh }}</span>
          </div>
        </div>
      </div>

      <!-- 难度切换 + 词表入口（固定断点不抖动） -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div class="star-seg w-full sm:w-auto shrink-0" role="radiogroup" aria-label="练习难度">
          <button
            type="button"
            role="radio"
            :aria-checked="String(difficulty === 'basic')"
            @click="playTap(); emit('update:difficulty', 'basic')"
            class="star-seg-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
            :class="{ 'is-active': difficulty === 'basic' }"
          >
            <Lightbulb class="w-3.5 h-3.5 shrink-0" />
            <span>基础</span>
          </button>

          <button
            type="button"
            role="radio"
            :aria-checked="String(difficulty === 'challenge')"
            @click="playTap(); emit('update:difficulty', 'challenge')"
            class="star-seg-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
            :class="{ 'is-active': difficulty === 'challenge' }"
          >
            <Flame class="w-3.5 h-3.5 shrink-0" />
            <span>挑战</span>
          </button>
        </div>

        <button
          type="button"
          @click="playTap(); showWords = !showWords"
          :aria-expanded="String(showWords)"
          class="star-btn-ghost w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
        >
          <BookText class="w-4 h-4 text-[var(--star-peach-text)] shrink-0" />
          <span>{{ showWords ? '收起' : '词表' }}</span>
          <ChevronDown
            class="w-4 h-4 transition-transform duration-200 shrink-0"
            :class="{ 'rotate-180': showWords }"
          />
        </button>
      </div>

      <!-- 展开的词表 -->
      <div
        v-if="showWords"
        class="anim-pop star-surface-2 mt-3 p-3.5 flex flex-wrap gap-1.5"
        lang="en"
      >
        <span
          v-for="entry in selectedUnit.words"
          :key="entry.word"
          class="px-2.5 py-1 rounded-full star-well text-xs sm:text-sm font-bold star-text"
        >
          {{ entry.word }}
          <span class="star-muted font-normal ml-1">{{ entry.zh }}</span>
        </span>
      </div>
    </div>

    <!-- 底部开始测试按钮（固定高度避免单元名变化时跳动） -->
    <div class="mt-5 pt-4 border-t star-divider flex items-center justify-between gap-3">
      <div class="min-w-0 h-[40px] flex items-center">
        <strong v-if="!isTopicMode" class="block text-base sm:text-lg font-extrabold star-text truncate leading-6">
          {{ selectedUnit.name }}
        </strong>
        <span v-else class="text-sm font-bold star-muted tabular-nums">
          共 {{ selectedUnit.words.length }} 词
        </span>
      </div>

      <button
        type="button"
        @click="playConfirm(); emit('start')"
        class="star-btn shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-2.5 sm:py-3 text-sm sm:text-base"
      >
        <Play class="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
        <span>开始</span>
      </button>
    </div>
  </section>
</template>
