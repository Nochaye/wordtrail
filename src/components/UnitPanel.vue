<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronDown, Play, BookText } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'

const props = defineProps({
  /** 课本模式传入当前教材的 6 个单元；专项模式传空数组 */
  units: { type: Array, default: () => [] },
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

const questionCount = computed(() =>
  props.selectedUnit.book
    ? props.selectedUnit.words.length
    : Math.min(8, props.selectedUnit.words.length)
)

const maxScore = computed(() => questionCount.value * POINTS_PER_QUESTION)

/** 专项模式下的前 6 个词条图卡预览（让界面饱满直观） */
const previewSamples = computed(() => props.selectedUnit.words.slice(0, 6))

/** 6 个单元卡片的绘本粉彩色盘 */
const pastelBgs = [
  'bg-[#fff3c4]',
  'bg-[#d5f5e3]',
  'bg-[#d9ecff]',
  'bg-[#ffdcd4]',
  'bg-[#ece0ff]',
  'bg-[#ffe6c7]'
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
    class="sb-card rounded-3xl bg-[#fffdf9] p-5 sm:p-7 flex flex-col justify-between"
  >
    <div>
      <!-- 顶部标题 -->
      <div class="flex items-center justify-between gap-3 mb-4">
        <h2 class="text-xl sm:text-2xl font-black text-[#3a2d28] m-0">
          {{ isTopicMode ? selectedUnit.name + ' · 专项设置' : '选择单元' }}
        </h2>
        <span class="px-2.5 py-0.5 rounded-full bg-[#fff3c4] border-[1.5px] border-[#3a2d28] text-xs font-black text-[#3a2d28]">
          {{ selectedUnit.words.length }} 个词
        </span>
      </div>

      <!-- 课本模式：6 个绘本粉彩单元网格 -->
      <div
        v-if="!isTopicMode && units.length"
        class="grid grid-cols-2 gap-2.5 sm:gap-3 mb-5"
        role="group"
        aria-label="选择单元"
      >
        <button
          v-for="(unit, idx) in units"
          :key="unit.book + '-' + unit.name"
          type="button"
          :aria-pressed="String(unit.name === selectedUnit.name)"
          @click="emit('select-unit', unit)"
          class="sb-btn anim-pop flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl text-left cursor-pointer min-w-0"
          :class="
            unit.name === selectedUnit.name
              ? 'bg-[#c9f2dc] ring-2 ring-[#3a2d28] anim-select'
              : pastelBgs[idx % pastelBgs.length]
          "
        >
          <img
            :src="unit.words[0].images[0]"
            alt=""
            class="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 rounded-xl bg-[#fffdf9] border-[1.5px] border-[#3a2d28] p-1"
          />
          <span class="min-w-0 leading-tight">
            <small
              v-if="parseUnitTitle(unit.name).badge"
              class="block text-[11px] font-black uppercase tracking-wide text-[#6b5951]"
            >
              {{ parseUnitTitle(unit.name).badge }}
            </small>
            <strong class="block text-sm sm:text-base font-black text-[#3a2d28] truncate">
              {{ parseUnitTitle(unit.name).title }}
            </strong>
          </span>
        </button>
      </div>

      <!-- 专项模式：精选词汇图卡预览，消除空白感 -->
      <div v-else class="mb-5">
        <p class="text-xs font-extrabold text-[#78655c] mb-2 mt-0">本专项部分词卡预览</p>
        <div class="grid grid-cols-3 gap-2.5">
          <div
            v-for="(item, idx) in previewSamples"
            :key="item.word"
            class="sb-card-sm rounded-2xl p-2.5 flex flex-col items-center text-center gap-1"
            :class="pastelBgs[idx % pastelBgs.length]"
          >
            <img
              :src="item.images[0]"
              alt=""
              class="w-10 h-10 object-contain bg-[#fffdf9] rounded-xl p-1 border-[1.5px] border-[#3a2d28]"
            />
            <strong class="text-xs sm:text-sm font-black text-[#3a2d28] truncate w-full" lang="en">
              {{ item.word }}
            </strong>
            <span class="text-[11px] font-bold text-[#66564f]">{{ item.zh }}</span>
          </div>
        </div>
      </div>

      <!-- 难度选择 + 词表预览 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        <label class="block">
          <span class="block text-xs font-black text-[#6b5951] mb-1.5">练习难度</span>
          <select
            :value="difficulty"
            @change="emit('update:difficulty', $event.target.value)"
            class="w-full h-11 px-3 rounded-xl bg-[#fffbf2] border-2 border-[#3a2d28] text-sm font-extrabold text-[#3a2d28] focus:outline-none cursor-pointer shadow-[2px_2px_0_#3a2d28]"
          >
            <option value="basic">基础 · 可查看图片提示</option>
            <option value="challenge">挑战 · 独立作答</option>
          </select>
        </label>

        <div>
          <span class="block text-xs font-black text-[#6b5951] mb-1.5">完整词汇</span>
          <button
            type="button"
            @click="showWords = !showWords"
            :aria-expanded="String(showWords)"
            class="w-full h-11 px-3 rounded-xl bg-[#fffbf2] hover:bg-[#fff3c4] border-2 border-[#3a2d28] text-sm font-extrabold text-[#3a2d28] flex items-center justify-between cursor-pointer transition shadow-[2px_2px_0_#3a2d28]"
          >
            <span class="inline-flex items-center gap-1.5">
              <BookText class="w-4 h-4 text-[#ff6b4a]" />
              <span>查看本关词表（{{ selectedUnit.words.length }} 词）</span>
            </span>
            <ChevronDown
              class="w-4 h-4 text-[#3a2d28] transition-transform duration-200"
              :class="{ 'rotate-180': showWords }"
            />
          </button>
        </div>
      </div>

      <!-- 展开的词表手账标签 -->
      <div
        v-if="showWords"
        class="anim-pop mt-3 p-3.5 rounded-2xl bg-[#fffbf2] border-2 border-dashed border-[#3a2d28]/50 flex flex-wrap gap-1.5"
        lang="en"
      >
        <span
          v-for="entry in selectedUnit.words"
          :key="entry.word"
          class="px-2.5 py-0.5 rounded-full bg-[#fffdf9] border-[1.5px] border-[#3a2d28] text-xs sm:text-sm font-extrabold text-[#3a2d28]"
        >
          {{ entry.word }}
          <span class="text-[#78655c] font-bold ml-0.5">{{ entry.zh }}</span>
        </span>
      </div>
    </div>

    <!-- 底部开考栏 -->
    <div class="mt-5 pt-4 border-t-2 border-dashed border-[#3a2d28]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <strong class="block text-base sm:text-lg font-black text-[#3a2d28]">
          {{ selectedUnit.name }}
        </strong>
        <small class="block text-xs sm:text-sm font-bold text-[#6b5951] mt-0.5">
          {{ questionCount }} 题 · 每题 {{ POINTS_PER_QUESTION }} 分 · 满分 {{ maxScore }} 分
        </small>
      </div>

      <button
        type="button"
        @click="emit('start')"
        class="sb-btn inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] font-black text-base sm:text-lg cursor-pointer"
      >
        <Play class="w-5 h-5 fill-current" />
        <span>开始测试</span>
      </button>
    </div>
  </section>
</template>
