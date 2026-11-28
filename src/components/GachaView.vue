<script setup>
import { computed, ref } from 'vue'
import confetti from 'canvas-confetti'
import { ArrowLeft, Sparkles, Star, BookHeart } from 'lucide-vue-next'
import { NORMAL_CARDS, RARE_CARDS } from '../data/tarot.js'
import { rewardStore, drawTarotCard } from '../utils/storage.js'
import { playBling, playPageFlip, playTap } from '../utils/sound.js'
import TarotCardModal from './TarotCardModal.vue'

const emit = defineEmits(['back', 'go-collection'])

const pool = ref('normal') // 'normal' | 'rare'
const drawing = ref(false)
const lastDraw = ref(null) // { card, isNew }
const inspectedCard = ref(null)

const poolCards = computed(() => (pool.value === 'normal' ? NORMAL_CARDS : RARE_CARDS))
const ownedInPool = computed(
  () => poolCards.value.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const canDraw = computed(() =>
  pool.value === 'normal' ? rewardStore.yellowStars >= 1 : rewardStore.rainbowStars >= 1
)

function switchPool(next) {
  if (drawing.value) return
  playTap()
  pool.value = next
  lastDraw.value = null
}

function handleDraw() {
  if (!canDraw.value || drawing.value) return
  drawing.value = true
  lastDraw.value = null
  playPageFlip()

  setTimeout(() => {
    const res = drawTarotCard(pool.value)
    lastDraw.value = res
    drawing.value = false
    if (res) {
      playBling(res.card.rarity === 'rare')
      confetti({
        particleCount: res.card.rarity === 'rare' ? 120 : 65,
        spread: res.card.rarity === 'rare' ? 85 : 65,
        origin: { y: 0.55 }
      })
    }
  }, 420)
}
</script>

<template>
  <section class="max-w-4xl mx-auto">
    <!-- 顶部栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
      <button
        type="button"
        @click="emit('back')"
        class="sb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回选关</span>
      </button>

      <h1 class="text-2xl sm:text-3xl font-black text-[#3a2d28] m-0">星光塔罗抽卡屋</h1>

      <button
        type="button"
        @click="emit('go-collection')"
        class="sb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#d5f5e3] hover:bg-[#c0efd5] text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <BookHeart class="w-4 h-4" />
        <span>进入收藏馆</span>
      </button>
    </div>

    <!-- 双卡池切换（手机端上下排布，绝不被星星徽章挤成竖排） -->
    <div class="grid grid-cols-2 gap-3 mb-6">
      <button
        type="button"
        @click="switchPool('normal')"
        class="sb-btn rounded-2xl p-3.5 sm:p-4 text-left cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        :class="pool === 'normal' ? 'bg-[#ffe89e] ring-2 ring-[#3a2d28]' : 'bg-[#fffdf9] opacity-80'"
      >
        <div class="min-w-0">
          <strong class="block text-sm sm:text-lg font-black text-[#3a2d28] leading-snug">
            普通卡池
            <span class="hidden sm:inline"> · 星光绘本</span>
          </strong>
          <span class="block text-[11px] sm:text-xs font-bold text-[#6b5951] mt-0.5">
            1 黄星 / 抽 · 共 {{ NORMAL_CARDS.length }} 张
          </span>
        </div>
        <span class="sb-card-sm self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-[#fffdf9] text-xs sm:text-sm font-black text-[#3a2d28]">
          <Star class="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#ffd23f] text-[#3a2d28]" />
          {{ rewardStore.yellowStars }}
        </span>
      </button>

      <button
        type="button"
        @click="switchPool('rare')"
        class="sb-btn rounded-2xl p-3.5 sm:p-4 text-left cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        :class="
          pool === 'rare'
            ? 'bg-gradient-to-r from-[#ffd6e8] via-[#ffe89e] to-[#c8e7ff] ring-2 ring-[#3a2d28]'
            : 'bg-[#fffdf9] opacity-80'
        "
      >
        <div class="min-w-0">
          <strong class="block text-sm sm:text-lg font-black text-[#3a2d28] leading-snug">
            珍贵卡池
            <span class="hidden sm:inline"> · 彩虹秘境</span>
          </strong>
          <span class="block text-[11px] sm:text-xs font-bold text-[#6b5951] mt-0.5">
            1 彩星 / 抽 · 共 {{ RARE_CARDS.length }} 张
          </span>
        </div>
        <span class="sb-card-sm self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-[#fffdf9] text-xs sm:text-sm font-black text-[#3a2d28]">
          <Sparkles class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff4d8d]" />
          {{ rewardStore.rainbowStars }}
        </span>
      </button>
    </div>

    <!-- 中央抽卡舞台 -->
    <div
      class="sb-card rounded-3xl p-6 sm:p-10 text-center"
      :class="
        pool === 'rare'
          ? 'bg-gradient-to-b from-[#fff2f8] via-[#fffdf9] to-[#eef6ff]'
          : 'bg-[#fffdf9]'
      "
    >
      <p class="text-xs font-extrabold text-[#78655c] mt-0 mb-5">
        本池已收集 {{ ownedInPool }} / {{ poolCards.length }} 张
      </p>

      <!-- 展示区：未抽时是神秘塔罗卡背，抽出后显示卡牌（点击看故事） -->
      <div class="flex flex-col items-center justify-center min-h-[300px]">
        <div
          v-if="!lastDraw"
          class="w-52 sm:w-56 aspect-[5/6] rounded-3xl border-[3px] border-[#3a2d28] shadow-[6px_6px_0_#3a2d28] flex flex-col items-center justify-center p-5 transition-transform duration-300 select-none"
          :class="[
            pool === 'rare'
              ? 'bg-gradient-to-br from-[#ff8fab] via-[#ffd166] to-[#72c8ff]'
              : 'bg-[#ffe89e]',
            drawing ? 'scale-95 rotate-6 animate-pulse' : 'hover:-rotate-2'
          ]"
        >
          <div class="w-full h-full rounded-2xl border-2 border-dashed border-[#3a2d28]/50 flex flex-col items-center justify-center gap-3 bg-[#fffdf9]/30">
            <Sparkles class="w-12 h-12 text-[#3a2d28]" />
            <span class="text-sm font-black text-[#3a2d28] tracking-widest">
              {{ drawing ? '星光召唤中...' : pool === 'rare' ? '珍贵秘境卡背' : '星光绘本卡背' }}
            </span>
          </div>
        </div>

        <!-- 抽出的卡牌：严格按草图「外面」样式（大照片 + 底部名字），点击打开详卡 -->
        <div v-else class="anim-pop flex flex-col items-center">
          <div class="mb-2 flex items-center gap-2">
            <span
              v-if="lastDraw.isNew"
              class="px-2.5 py-0.5 rounded-full bg-[#ff6b4a] border-2 border-[#3a2d28] text-xs font-black text-white"
            >
              NEW! 新收录
            </span>
            <span
              v-else
              class="px-2.5 py-0.5 rounded-full bg-[#ffe89e] border-2 border-[#3a2d28] text-xs font-black text-[#3a2d28]"
            >
              已收录 ×{{ rewardStore.collection[lastDraw.card.id] }}
            </span>
          </div>

          <button
            type="button"
            @click="playTap(); inspectedCard = lastDraw.card"
            class="group cursor-pointer bg-transparent border-0 p-0 text-center"
          >
            <div class="sb-card w-52 sm:w-56 rounded-2xl bg-[#fffdf9] p-2 transition-transform group-hover:-translate-y-1">
              <img
                :src="lastDraw.card.image"
                :alt="lastDraw.card.name"
                class="w-full aspect-[5/6] object-contain rounded-xl"
              />
            </div>
            <div class="sb-card-sm mt-2.5 px-4 py-1.5 rounded-xl bg-[#fffdf9] font-black text-base text-[#3a2d28]">
              {{ lastDraw.card.name }}
            </div>
          </button>

          <p class="text-xs font-bold text-[#78655c] mt-2 mb-0">
            点击卡片查看形容与童话故事
          </p>
        </div>
      </div>

      <!-- 抽卡按钮 -->
      <div class="mt-7 flex flex-col items-center gap-2">
        <button
          type="button"
          :disabled="!canDraw || drawing"
          @click="handleDraw"
          class="sb-btn inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl text-base sm:text-lg font-black cursor-pointer"
          :class="
            pool === 'rare'
              ? 'bg-gradient-to-r from-[#ff6b9d] to-[#ff924c] text-white'
              : 'bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9]'
          "
        >
          <Sparkles class="w-5 h-5" />
          <span>
            {{
              drawing
                ? '正在翻牌...'
                : pool === 'rare'
                  ? '消耗 1 颗彩星抽珍贵塔罗'
                  : '消耗 1 颗黄星抽普通塔罗'
            }}
          </span>
        </button>

        <p v-if="!canDraw" class="text-xs font-bold text-[#b8503c] m-0">
          {{
            pool === 'rare'
              ? '彩色星星不足！满分通关任意关卡即可获得 1 颗彩色星星。'
              : '黄色星星不足！完成任意一关即可获得黄色星星。'
          }}
        </p>
      </div>
    </div>

    <!-- 点击卡牌弹出的「里面」故事模态框 -->
    <TarotCardModal
      v-if="inspectedCard"
      :card="inspectedCard"
      :count="rewardStore.collection[inspectedCard.id] || 1"
      @close="inspectedCard = null"
    />
  </section>
</template>
