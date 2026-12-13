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
        class="sb-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回选关</span>
      </button>

      <div class="flex items-center gap-2">
        <button
          type="button"
          @click="handleRestoreSeeds"
          class="sb-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#fff6d6] hover:bg-[#ffe89e] text-xs font-black text-[#3a2d28] cursor-pointer"
          title="载入一、二年级早教启蒙示范错词"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          <span>示范错词包</span>
        </button>

        <button
          type="button"
          @click="handleSyncCloud"
          :disabled="syncing"
          class="sb-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#d8eeff] hover:bg-[#bfe3ff] text-xs font-black text-[#3a2d28] cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="syncing ? 'animate-spin' : ''" />
          <span>云端同步</span>
        </button>
      </div>
    </div>

    <!-- 顶部主视觉横幅：一、二年级早教启蒙 + 一键错词特训闯关 -->
    <div class="sb-card rounded-3xl bg-[#ffe89e] p-5 sm:p-7 mb-5 relative overflow-hidden">
      <div
        class="pointer-events-none absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-[#ffd56b]/65 border-2 border-dashed border-[#3a2d28]/15"
        aria-hidden="true"
      />
      <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fffdf9] border-2 border-[#3a2d28] text-xs font-black text-[#ff6b4a] shadow-[2px_2px_0_#3a2d28]">
            <Sparkles class="w-3.5 h-3.5" />
            一、二年级早教启蒙 · 看图听音错词巩固
          </span>
          <h1 class="text-2xl sm:text-3xl font-black text-[#3a2d28] mt-2.5 mb-1.5">
            智能绘本错词本
          </h1>
          <p class="text-xs sm:text-sm font-bold text-[#5d4c45] m-0 max-w-xl leading-relaxed">
            专为小学低段零基础儿童设计：闯关答错自动收录，配齐高清全彩绘本插画与标准美式发音跟读，形成「识图 → 听音 → 错词重练」启蒙闭环。
          </p>
        </div>

        <div class="shrink-0 flex flex-col sm:items-end gap-2">
          <button
            type="button"
            @click="startSpecialTraining"
            class="sb-btn inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9] text-base sm:text-lg font-black cursor-pointer"
          >
            <Swords class="w-5 h-5 stroke-[2.5]" />
            <span>一键错词特训闯关</span>
          </button>
          <span class="text-xs font-extrabold text-[#6b5951]">
            待巩固 {{ unmasteredWrongWords.length }} 词 · 已掌握 {{ masteredCount }} 词
          </span>
        </div>
      </div>
    </div>

    <!-- 分类切换胶囊 -->
    <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
      <div class="inline-flex p-1 rounded-2xl bg-[#fffdf9] border-2 border-[#3a2d28] shadow-[2px_2px_0_#3a2d28]">
        <button
          type="button"
          @click="playTap(); filterTab = 'unmastered'"
          class="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer border-0 transition-all"
          :class="filterTab === 'unmastered' ? 'bg-[#ff6b4a] text-[#fffdf9]' : 'bg-transparent text-[#6b5951]'"
        >
          待巩固 ({{ unmasteredWrongWords.length }})
        </button>
        <button
          type="button"
          @click="playTap(); filterTab = 'mastered'"
          class="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer border-0 transition-all"
          :class="filterTab === 'mastered' ? 'bg-[#2eb872] text-[#fffdf9]' : 'bg-transparent text-[#6b5951]'"
        >
          已掌握 ({{ masteredCount }})
        </button>
        <button
          type="button"
          @click="playTap(); filterTab = 'all'"
          class="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black cursor-pointer border-0 transition-all"
          :class="filterTab === 'all' ? 'bg-[#3a2d28] text-[#fffdf9]' : 'bg-transparent text-[#6b5951]'"
        >
          全部 ({{ wrongWordsStore.items.length }})
        </button>
      </div>

      <span class="text-xs font-bold text-[#78655c]">
        点击小喇叭听标准发音，记牢后点击「已掌握」
      </span>
    </div>

    <!-- 空状态 -->
    <div
      v-if="!filteredList.length"
      class="sb-card rounded-3xl bg-[#fffdf9] p-10 text-center"
    >
      <BookOpen class="w-11 h-11 mx-auto text-[#ff6b4a] mb-2.5" />
      <p class="text-lg font-black text-[#3a2d28] m-0">
        {{ filterTab === 'unmastered' ? '太棒啦！当前没有待巩固的错词' : '暂无对应错词记录' }}
      </p>
      <p class="text-xs sm:text-sm font-bold text-[#78655c] mt-1.5 mb-4">
        去一、二年级课本闯关练习，或载入早教启蒙示范错词包体验看图听音特训吧！
      </p>
      <button
        type="button"
        @click="handleRestoreSeeds"
        class="sb-btn inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#ffe89e] hover:bg-[#ffdf7a] text-sm font-black text-[#3a2d28] cursor-pointer"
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
        class="anim-pop sb-card rounded-3xl bg-[#fffdf9] p-4 flex flex-col justify-between transition-all"
        :class="item.mastered ? 'opacity-85 bg-[#f7fdf9]' : ''"
      >
        <div>
          <!-- 顶部标签：课本单元 + 答错次数 -->
          <div class="flex items-center justify-between gap-2 mb-3">
            <span class="px-2.5 py-0.5 rounded-full bg-[#fff6d6] border-[1.5px] border-[#3a2d28] text-[11px] font-black text-[#5d4c45] truncate">
              {{ item.book }} · {{ item.unit }}
            </span>
            <span
              class="shrink-0 px-2.5 py-0.5 rounded-full border-[1.5px] border-[#3a2d28] text-[11px] font-black"
              :class="item.mastered ? 'bg-[#c9f2dc] text-[#226b46]' : 'bg-[#ffd3cb] text-[#9f2d1b]'"
            >
              {{ item.mastered ? '已掌握' : `答错 ${item.wrongCount} 次` }}
            </span>
          </div>

          <!-- 中部：左绘本插画 + 右大号单词与中文释义 -->
          <div class="flex items-center gap-3.5 bg-[#fffbf2] border-2 border-[#3a2d28] rounded-2xl p-3">
            <div class="w-20 h-20 shrink-0 rounded-xl bg-[#fffdf9] border-2 border-[#3a2d28] p-2 flex items-center justify-center">
              <img
                :src="item.images?.[0] || 'art/om-1f4d6.svg'"
                :alt="item.zh"
                class="max-w-full max-h-full object-contain select-none"
              />
            </div>

            <div class="min-w-0 flex-1">
              <h2 lang="en" class="text-2xl sm:text-3xl font-black text-[#3a2d28] m-0 leading-tight truncate">
                {{ item.word }}
              </h2>
              <p class="text-base sm:text-lg font-extrabold text-[#ff6b4a] mt-1 mb-0">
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
            class="sb-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#d8eeff] hover:bg-[#bfe3ff] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
          >
            <Volume2 class="w-4 h-4 stroke-[2.5]" />
            <span>听音跟读</span>
          </button>

          <button
            v-if="!item.mastered"
            type="button"
            @click="handleMaster(item)"
            class="sb-btn inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#c9f2dc] hover:bg-[#b2ebc9] text-xs sm:text-sm font-black text-[#3a2d28] cursor-pointer"
          >
            <CheckCircle2 class="w-4 h-4 stroke-[2.5]" />
            <span>已掌握</span>
          </button>
          <span
            v-else
            class="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-[#e9f9ef] border-2 border-[#3a2d28]/30 text-xs font-black text-[#2d8a5b]"
          >
            <CheckCircle2 class="w-4 h-4" />
            <span>巩固达标</span>
          </span>
        </div>
      </article>
    </div>
  </section>
</template>
