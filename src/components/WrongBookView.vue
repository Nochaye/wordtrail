<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
  Volume2
} from 'lucide-vue-next'
import {
  wrongWordsStore,
  unmasteredWrongWords,
  masterWrongWord,
  pullCloudWrongWords,
  restoreWrongWordSeeds,
  getGrade12DistractorPool
} from '../utils/cloudApi.js'
import { speakWord } from '../utils/quiz.js'
import { playTap, playConfirm, playCorrect } from '../utils/sound.js'
import { pushToast } from '../utils/toast.js'

const emit = defineEmits(['back', 'start-wrong-quiz'])

const filterTab = ref('unmastered') // 'unmastered' | 'mastered' | 'all'
const syncing = ref(false)

const masteredCount = computed(
  () => wrongWordsStore.items.filter(item => item.mastered).length
)

const filteredList = computed(() => {
  if (filterTab.value === 'unmastered') {
    return wrongWordsStore.items.filter(item => !item.mastered)
  }
  if (filterTab.value === 'mastered') {
    return wrongWordsStore.items.filter(item => item.mastered)
  }
  return wrongWordsStore.items
})

function handleListen(word) {
  playTap()
  speakWord(word)
}

async function handleMaster(item) {
  playCorrect()
  await masterWrongWord(item.word)
  pushToast(`太棒啦！「${item.word}（${item.zh}）」已标记为掌握`, 'success')
}

async function handleSyncCloud() {
  if (syncing.value) return
  playTap()
  syncing.value = true
  try {
    await pullCloudWrongWords()
    pushToast('已与 Spring Boot 云端错词库完成同步', 'success')
  } catch {
    pushToast('当前为本地离线错词模式，联网后将自动同步', 'info')
  } finally {
    syncing.value = false
  }
}

function handleRestoreSeeds() {
  playConfirm()
  restoreWrongWordSeeds()
  filterTab.value = 'unmastered'
  pushToast('已载入一、二年级经典早教启蒙错词包（5 词）', 'success')
}

/** 构造错词特训虚拟单元（不足 4 词时自动从一上 Unit 1/2 补齐干扰项，确保 4 图选项完整） */
function startSpecialTraining() {
  const candidates = unmasteredWrongWords.value.length
    ? unmasteredWrongWords.value
    : wrongWordsStore.items
  if (!candidates.length) {
    handleRestoreSeeds()
    return
  }
  playConfirm()
  const chosen = candidates.slice(0, 8).map(item => ({
    word: item.word,
    zh: item.zh,
    images: Array.isArray(item.images) && item.images.length ? [...item.images] : ['art/om-1f4d6.svg']
  }))
  const seen = new Set(chosen.map(w => w.word))
  if (chosen.length < 4) {
    for (const pad of getGrade12DistractorPool()) {
      if (!seen.has(pad.word)) {
        seen.add(pad.word)
        chosen.push({ word: pad.word, zh: pad.zh, images: [...pad.images] })
      }
      if (chosen.length >= 4) break
    }
  }
  emit('start-wrong-quiz', {
    book: '一二年级启蒙错词本',
    name: '看图听音特训闯关',
    drawCount: chosen.length,
    words: chosen
  })
}

onMounted(() => {
  pullCloudWrongWords().catch(() => {})
})
</script>

<template>
  <section class="max-w-5xl mx-auto">
    <!-- 顶部导航栏 -->
    <div class="flex flex-wrap items-center justify-between gap-2.5 mb-4">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="star-btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.4]" />
        <span>返回选关</span>
      </button>

      <div class="flex items-center gap-2">
        <button
          type="button"
          @click="handleRestoreSeeds"
          class="star-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          title="载入一、二年级早教启蒙示范错词"
        >
          <RotateCcw class="w-3.5 h-3.5 text-[var(--star-peach-text)]" />
          <span>示范错词包</span>
        </button>

        <button
          type="button"
          @click="handleSyncCloud"
          :disabled="syncing"
          class="star-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <RefreshCw class="w-3.5 h-3.5 text-[#10B981]" :class="syncing ? 'animate-spin' : ''" />
          <span>云端同步</span>
        </button>
      </div>
    </div>

    <!-- 顶部主视觉横幅：一、二年级早教启蒙 + 一键错词特训闯关 -->
    <div class="star-card p-5 sm:p-7 mb-5 relative overflow-hidden">
      <div
        class="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full opacity-40"
        style="background: radial-gradient(circle, rgba(254, 193, 149, 0.45), transparent 70%);"
        aria-hidden="true"
      />
      <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="ver-tag">
            <Sparkles class="w-3.5 h-3.5" />
            一、二年级早教启蒙 · 看图听音错词巩固
          </span>
          <h1 class="text-2xl sm:text-3xl font-extrabold star-text mt-2.5 mb-1.5 tracking-tight">
            智能绘本错词本
          </h1>
          <p class="text-xs sm:text-sm font-medium star-muted m-0 max-w-xl leading-relaxed">
            专为小学低段零基础儿童设计：闯关答错自动收录，配齐高清全彩绘本插画与标准美式发音跟读，形成「识图 → 听音 → 错词重练」启蒙闭环。
          </p>
        </div>

        <div class="shrink-0 flex flex-col md:items-end gap-2 w-full md:w-auto">
          <button
            type="button"
            @click="startSpecialTraining"
            class="star-btn w-full md:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base"
          >
            <Swords class="w-5 h-5 stroke-[2.4]" />
            <span>一键错词特训闯关</span>
          </button>
          <span class="text-xs font-bold star-muted tabular-nums text-center md:text-right">
            待巩固 {{ unmasteredWrongWords.length }} 词 · 已掌握 {{ masteredCount }} 词
          </span>
        </div>
      </div>
    </div>

    <!-- 分类切换胶囊 -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
      <div class="star-seg w-full sm:w-auto">
        <button
          type="button"
          @click="playTap(); filterTab = 'unmastered'"
          class="star-seg-btn flex-1 sm:flex-none px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
          :class="filterTab === 'unmastered' ? 'is-active' : ''"
        >
          待巩固 ({{ unmasteredWrongWords.length }})
        </button>
        <button
          type="button"
          @click="playTap(); filterTab = 'mastered'"
          class="star-seg-btn flex-1 sm:flex-none px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
          :class="filterTab === 'mastered' ? 'is-active' : ''"
        >
          已掌握 ({{ masteredCount }})
        </button>
        <button
          type="button"
          @click="playTap(); filterTab = 'all'"
          class="star-seg-btn flex-1 sm:flex-none px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm whitespace-nowrap"
          :class="filterTab === 'all' ? 'is-active' : ''"
        >
          全部 ({{ wrongWordsStore.items.length }})
        </button>
      </div>

      <span class="text-xs font-semibold star-muted">
        点击小喇叭听标准发音，记牢后点击「已掌握」
      </span>
    </div>

    <!-- 空状态 -->
    <div
      v-if="!filteredList.length"
      class="star-card p-10 text-center"
    >
      <BookOpen class="w-11 h-11 mx-auto text-[var(--star-peach-text)] mb-2.5" />
      <p class="text-lg font-extrabold star-text m-0">
        {{ filterTab === 'unmastered' ? '太棒啦！当前没有待巩固的错词' : '暂无对应错词记录' }}
      </p>
      <p class="text-xs sm:text-sm font-medium star-muted mt-1.5 mb-4">
        去一、二年级课本闯关练习，或载入早教启蒙示范错词包体验看图听音特训吧！
      </p>
      <button
        type="button"
        @click="handleRestoreSeeds"
        class="star-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-sm"
      >
        <RotateCcw class="w-4 h-4" />
        <span>载入一、二年级示范错词包</span>
      </button>
    </div>

    <!-- 绘本错词卡片网格 -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <article
        v-for="item in filteredList"
        :key="item.word"
        class="star-card p-4 flex flex-col justify-between transition-opacity"
        :class="item.mastered ? 'opacity-85' : ''"
      >
        <div>
          <!-- 顶部标签：课本单元 + 答错次数 -->
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="star-well px-2.5 py-0.5 !rounded-full text-[11px] font-bold star-text-2 truncate min-w-0">
              {{ item.book }} · {{ item.unit }}
            </span>
            <span
              class="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold whitespace-nowrap"
              :style="
                item.mastered
                  ? 'background: var(--star-emerald-soft); color: var(--star-emerald-text);'
                  : 'background: var(--star-danger-soft); color: var(--star-danger-text);'
              "
            >
              {{ item.mastered ? '已掌握' : `答错 ${item.wrongCount} 次` }}
            </span>
          </div>

          <!-- 中部：左绘本插画（柔白内台） + 右大号单词与中文释义 -->
          <div class="star-surface-2 flex items-center gap-3.5 p-3">
            <div class="star-art-box w-18 h-18 sm:w-20 sm:h-20 shrink-0 p-2 flex items-center justify-center">
              <img
                :src="item.images?.[0] || 'art/om-1f4d6.svg'"
                :alt="item.zh"
                class="max-w-full max-h-full object-contain select-none"
              />
            </div>

            <div class="min-w-0 flex-1">
              <h2 lang="en" class="text-xl sm:text-2xl font-extrabold star-text m-0 leading-tight truncate">
                {{ item.word }}
              </h2>
              <p class="text-sm sm:text-base font-bold mt-1 mb-0 truncate" style="color: var(--star-indigo-text);">
                {{ item.zh }}
              </p>
            </div>
          </div>
        </div>

        <!-- 底部按钮栏：听音跟读 + 已掌握 -->
        <div class="mt-3.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            @click="handleListen(item.word)"
            class="star-btn-ghost inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm"
          >
            <Volume2 class="w-4 h-4 text-[#6366F1]" />
            <span>听音跟读</span>
          </button>

          <button
            v-if="!item.mastered"
            type="button"
            @click="handleMaster(item)"
            class="star-btn-emerald inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm"
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>已掌握</span>
          </button>
          <span
            v-else
            class="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-extrabold"
            style="background: var(--star-emerald-soft); color: var(--star-emerald-text);"
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>巩固达标</span>
          </span>
        </div>
      </article>
    </div>
  </section>
</template>
