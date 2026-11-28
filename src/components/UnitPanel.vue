<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronDown, Play, BookText, Lightbulb, Flame, Shuffle } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'
import { playBubble, playConfirm, playTap } from '../utils/sound.js'

const props = defineProps({
  /** 课本模式传入当前教材的 6 个单元；专项模式传空数组 */
  units: { type: Array, default: () => [] },
  /** 课本模式传入「整册随机闯关」单元对象 */
  fullBookUnit: { type: Object, default: null },
  /** 当前选中的单元或专项对象 */
  selectedUnit: { type: Object, required: true },
  /** 是否处于专项测试配置页 */
  isTopicMode: { type: Boolean, default: false },
  /** 难度：'basic' | 'challenge' */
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

/** 专项模式精选 4 张清爽示例图（轻量不拥挤） */
const previewSamples = computed(() => props.selectedUnit.words.slice(0, 4))

/** 6 个单元卡片的柔和绘本色盘 */
const pastelBgs = [
  'bg-[#fff6d6]',
  'bg-[#e2f7eb]',
  'bg-[#e3f1ff]',
  'bg-[#ffe5df]',
  'bg-[#f1e8ff]',
  'bg-[#ffeed9]'
]

/** 拆分单元编号与英文标题，如 "Unit 1 School" -> { badge: "Unit 1", title: "School" } */
function parseUnitTitle(name) {
  if (!name.startsWith('Unit ')) return { badge: '', title: name }
  const parts = name.slice(5).split(' ')
  return { badge: 'Unit ' + parts[0], title: parts.slice(1).join(' ') }
}
</script>

<template>
  <section
    class="sb-card rounded-3xl bg-[#fffdf9] p-5 sm:p-8 flex flex-col justify-between"
  >
    <div>
      <!-- 顶部标题 + 右侧小小的说明信息 -->
      <div class="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <h2 class="text-2xl sm:text-3xl font-black text-[#3a2d28] m-0">
          {{ isTopicMode ? selectedUnit.name : '选择单元' }}
        </h2>
        <span class="text-xs font-bold text-[#8a776d]">
          {{ selectedUnit.words.length }} 个词 · {{ isRandomDraw ? '随机 ' : '' }}{{ questionCount }} 题 · 满分 {{ maxScore }} 分
        </span>
      </div>

      <!-- 课本模式：6 个清爽单元 + 整册随机闯关 -->
      <div v-if="!isTopicMode && units.length" class="mb-6">
        <div
          class="grid grid-cols-2 gap-2.5 sm:gap-3"
          role="group"
          aria-label="选择单元"
        >
          <button
            v-for="(unit, idx) in units"
            :key="unit.book + '-' + unit.name"
            type="button"
            :aria-pressed="String(unit.name === selectedUnit.name)"
            @click="playBubble(); emit('select-unit', unit)"
            class="anim-pop flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl text-left cursor-pointer min-w-0 transition-all border-2"
            :class="
              unit.name === selectedUnit.name
                ? 'bg-[#c9f2dc] border-[#3a2d28] shadow-[3px_3px_0_#3a2d28] anim-select'
                : pastelBgs[idx % pastelBgs.length] + ' border-[#e6dcc8] hover:border-[#3a2d28]'
            "
          >
            <img
              :src="unit.words[0].images[0]"
              alt=""
              class="w-9 h-9 object-contain shrink-0 rounded-xl bg-[#fffdf9] p-1"
            />
            <span class="min-w-0 leading-tight">
              <small
                v-if="parseUnitTitle(unit.name).badge"
                class="block text-[11px] font-extrabold uppercase tracking-wide text-[#8a776d]"
              >
                {{ parseUnitTitle(unit.name).badge }}
              </small>
              <strong class="block text-sm sm:text-base font-black text-[#3a2d28] truncate">
                {{ parseUnitTitle(unit.name).title }}
              </strong>
            </span>
          </button>
        </div>

        <!-- 整册综合随机测（汇集本册全部真实课本词，每次随机抽 8 题） -->
        <button
          v-if="fullBookUnit"
          type="button"
          :aria-pressed="String(Boolean(selectedUnit.isFullBook))"
          @click="playBubble(); emit('select-unit', fullBookUnit)"
          class="mt-3 w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl text-left cursor-pointer transition-all border-2"
          :class="
            selectedUnit.isFullBook
              ? 'bg-[#ffe89e] border-[#3a2d28] shadow-[3px_3px_0_#3a2d28] anim-select'
              : 'bg-[#fffbf2] border-dashed border-[#d8cbb4] hover:border-[#3a2d28]'
          "
        >
          <span class="inline-flex items-center gap-2 font-black text-sm text-[#3a2d28]">
            <Shuffle class="w-4 h-4 text-[#ff6b4a]" />
            <span>整册随机闯关</span>
          </span>
          <span class="text-xs font-bold text-[#78655c]">
            本册全部 {{ fullBookUnit.words.length }} 词 · 随机抽 {{ fullBookUnit.drawCount }} 题
          </span>
        </button>
      </div>

      <!-- 专项模式：清爽轻量的 4 词条预览区 -->
      <div v-else class="mb-6">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            v-for="item in previewSamples"
            :key="item.word"
            class="rounded-2xl bg-[#fffbf2] border border-[#e6dcc8] p-3.5 flex flex-col items-center text-center gap-1.5"
          >
            <img
              :src="item.images[0]"
              alt=""
              class="w-12 h-12 object-contain"
            />
            <strong class="text-sm font-black text-[#3a2d28] truncate w-full" lang="en">
              {{ item.word }}
            </strong>
            <span class="text-xs font-bold text-[#8a776d]">{{ item.zh }}</span>
          </div>
        </div>
      </div>

      <!-- 难度切换（绘本胶囊开关）+ 词表入口 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div
          class="inline-flex items-center p-1 rounded-2xl bg-[#f5eee0] border-2 border-[#3a2d28]"
          role="radiogroup"
          aria-label="练习难度"
        >
          <button
            type="button"
            role="radio"
            :aria-checked="String(difficulty === 'basic')"
            @click="playTap(); emit('update:difficulty', 'basic')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition-all border-0"
            :class="
              difficulty === 'basic'
                ? 'bg-[#fffdf9] text-[#3a2d28] shadow-[2px_2px_0_#3a2d28]'
                : 'bg-transparent text-[#78655c] hover:text-[#3a2d28]'
            "
          >
            <Lightbulb class="w-4 h-4 text-[#f59e0b]" />
            <span>基础 · 有提示</span>
          </button>

          <button
            type="button"
            role="radio"
            :aria-checked="String(difficulty === 'challenge')"
            @click="playTap(); emit('update:difficulty', 'challenge')"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer transition-all border-0"
            :class="
              difficulty === 'challenge'
                ? 'bg-[#fffdf9] text-[#3a2d28] shadow-[2px_2px_0_#3a2d28]'
                : 'bg-transparent text-[#78655c] hover:text-[#3a2d28]'
            "
          >
            <Flame class="w-4 h-4 text-[#ff6b4a]" />
            <span>挑战 · 独立答</span>
          </button>
        </div>

        <button
          type="button"
          @click="playTap(); showWords = !showWords"
          :aria-expanded="String(showWords)"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-transparent hover:bg-[#fff6d6] text-xs sm:text-sm font-extrabold text-[#6b5951] hover:text-[#3a2d28] cursor-pointer border-0 transition"
        >
          <BookText class="w-4 h-4 text-[#ff6b4a]" />
          <span>{{ showWords ? '收起词表' : '查看全部词表' }}</span>
          <ChevronDown
            class="w-4 h-4 transition-transform duration-200"
            :class="{ 'rotate-180': showWords }"
          />
        </button>
      </div>

      <!-- 展开的词表 -->
      <div
        v-if="showWords"
        class="anim-pop mt-3 p-3.5 rounded-2xl bg-[#fffbf2] border border-[#e6dcc8] flex flex-wrap gap-1.5"
        lang="en"
      >
        <span
          v-for="entry in selectedUnit.words"
          :key="entry.word"
          class="px-2.5 py-0.5 rounded-full bg-[#fffdf9] border border-[#dfd3bd] text-xs sm:text-sm font-bold text-[#3a2d28]"
        >
          {{ entry.word }}
          <span class="text-[#8a776d] font-normal ml-0.5">{{ entry.zh }}</span>
        </span>
      </div>
    </div>

    <!-- 底部开始测试按钮 -->
    <div class="mt-6 pt-5 border-t border-dashed border-[#dfd3bd] flex items-center justify-between gap-4">
      <div class="min-w-0">
        <strong class="block text-base sm:text-lg font-black text-[#3a2d28] truncate">
          {{ selectedUnit.name }}
        </strong>
        <small class="block text-xs font-bold text-[#8a776d] mt-0.5">
          通关得黄星 · 满分额外得彩星
        </small>
      </div>

      <button
        type="button"
        @click="playConfirm(); emit('start')"
        class="sb-btn shrink-0 inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] font-black text-base sm:text-lg cursor-pointer"
      >
        <Play class="w-5 h-5 fill-current" />
        <span>开始测试</span>
      </button>
    </div>
  </section>
</template>
