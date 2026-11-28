<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ChevronDown, Play, BookText } from 'lucide-vue-next'
import { POINTS_PER_QUESTION } from '../data/index.js'

const props = defineProps({
  /** 若为课本模式，传入当前教材的 6 个单元；若为专项模式，传空数组 */
  units: { type: Array, default: () => [] },
  /** 当前选中的单元或专项对象 */
  selectedUnit: { type: Object, required: true },
  /** 是否处于专项测试配置页 */
  isTopicMode: { type: Boolean, default: false },
  /** 难度：'basic' | 'challenge' */
  difficulty: { type: String, required: true }
})

const emit = defineEmits(['select-unit', 'update:difficulty', 'start', 'back-to-books'])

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

/** 拆分单元编号与英文标题，如 "Unit 1 School" -> { badge: "Unit 1", title: "School" } */
function parseUnitTitle(name) {
  if (!name.startsWith('Unit ')) return { badge: '', title: name }
  const parts = name.slice(5).split(' ')
  return { badge: 'Unit ' + parts[0], title: parts.slice(1).join(' ') }
}
</script>

<template>
  <section
    class="rounded-3xl bg-white border-2 border-teal-200/90 p-5 sm:p-7 shadow-[0_6px_0_#c6e4e6] flex flex-col justify-between"
  >
    <div>
      <!-- 顶部返回（仅专项模式显示）与标题 -->
      <div class="flex items-center justify-between gap-3 mb-4">
        <h2 class="text-xl sm:text-2xl font-extrabold text-slate-800 m-0">
          {{ isTopicMode ? selectedUnit.name + '测试' : '选择单元' }}
        </h2>
        <button
          v-if="isTopicMode"
          type="button"
          @click="emit('back-to-books')"
          class="btn-3d inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-50 border-2 border-slate-200 border-b-4 text-sm font-bold text-slate-700 cursor-pointer"
        >
          <ArrowLeft class="w-4 h-4" />
          <span>返回课本</span>
        </button>
      </div>

      <!-- 6 个单元选择网格（仅课本模式） -->
      <div
        v-if="!isTopicMode && units.length"
        class="grid grid-cols-2 gap-2.5 sm:gap-3 mb-5"
        role="group"
        aria-label="选择单元"
      >
        <button
          v-for="unit in units"
          :key="unit.book + '-' + unit.name"
          type="button"
          :aria-pressed="String(unit.name === selectedUnit.name)"
          @click="emit('select-unit', unit)"
          class="btn-3d anim-pop flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl text-left border-2 border-b-4 cursor-pointer min-w-0"
          :class="
            unit.name === selectedUnit.name
              ? 'bg-emerald-50 border-emerald-500 border-b-emerald-600 text-emerald-950 anim-select'
              : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-sky-50/50'
          "
        >
          <img
            :src="unit.words[0].images[0]"
            alt=""
            class="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 rounded-lg bg-white/80 p-0.5"
          />
          <span class="min-w-0 leading-tight">
            <small
              v-if="parseUnitTitle(unit.name).badge"
              class="block text-[11px] font-extrabold uppercase tracking-wide"
              :class="unit.name === selectedUnit.name ? 'text-emerald-700' : 'text-slate-400'"
            >
              {{ parseUnitTitle(unit.name).badge }}
            </small>
            <strong class="block text-sm sm:text-base font-extrabold truncate">
              {{ parseUnitTitle(unit.name).title }}
            </strong>
          </span>
        </button>
      </div>

      <!-- 难度选择 + 词表预览 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
        <label class="block">
          <span class="block text-xs font-extrabold text-slate-500 mb-1.5">练习难度</span>
          <select
            :value="difficulty"
            @change="emit('update:difficulty', $event.target.value)"
            class="w-full h-11 px-3 rounded-xl bg-slate-50 border-2 border-slate-200 text-sm font-bold text-slate-700 focus:border-teal-500 focus:outline-none cursor-pointer"
          >
            <option value="basic">基础 · 可查看图片提示</option>
            <option value="challenge">挑战 · 独立作答</option>
          </select>
        </label>

        <div>
          <span class="block text-xs font-extrabold text-slate-500 mb-1.5">本关词汇</span>
          <button
            type="button"
            @click="showWords = !showWords"
            :aria-expanded="String(showWords)"
            class="w-full h-11 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border-2 border-slate-200 text-sm font-bold text-slate-700 flex items-center justify-between cursor-pointer transition"
          >
            <span class="inline-flex items-center gap-1.5">
              <BookText class="w-4 h-4 text-teal-600" />
              <span>查看本关词表（{{ selectedUnit.words.length }} 词）</span>
            </span>
            <ChevronDown
              class="w-4 h-4 text-slate-400 transition-transform duration-200"
              :class="{ 'rotate-180': showWords }"
            />
          </button>
        </div>
      </div>

      <!-- 展开的词表气泡 -->
      <div
        v-if="showWords"
        class="anim-pop mt-3 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-wrap gap-1.5"
        lang="en"
      >
        <span
          v-for="entry in selectedUnit.words"
          :key="entry.word"
          class="px-2.5 py-0.5 rounded-full bg-white border border-amber-200 text-xs sm:text-sm font-bold text-slate-700"
        >
          {{ entry.word }}
          <span class="text-slate-400 font-normal ml-0.5">{{ entry.zh }}</span>
        </span>
      </div>
    </div>

    <!-- 底部开考栏 -->
    <div class="mt-5 pt-4 border-t-2 border-dashed border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <strong class="block text-base sm:text-lg font-extrabold text-slate-800">
          {{ selectedUnit.name }}
        </strong>
        <small class="block text-xs sm:text-sm font-semibold text-slate-500 mt-0.5">
          {{ questionCount }} 题 · 每题 {{ POINTS_PER_QUESTION }} 分 · 满分 {{ maxScore }} 分
        </small>
      </div>

      <button
        type="button"
        @click="emit('start')"
        class="btn-3d inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-base sm:text-lg border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 cursor-pointer shadow-sm"
      >
        <Play class="w-5 h-5 fill-current" />
        <span>开始测试</span>
      </button>
    </div>
  </section>
</template>
