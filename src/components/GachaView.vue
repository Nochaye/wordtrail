<script setup>
import { computed, onUnmounted, ref } from 'vue'
import confetti from 'canvas-confetti'
import { ArrowLeft, Sparkles, Star, BookHeart } from 'lucide-vue-next'
import { NORMAL_CARDS, RARE_CARDS, TAROT_CARDS } from '../data/tarot.js'
import { authState, drawCloudCard, pendingCount } from '../utils/cloudApi.js'
import { pushToast } from '../utils/toast.js'
import { sessionVersion } from '../utils/session.js'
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

const totalStars = computed(() => rewardStore.yellowStars + rewardStore.rainbowStars)
const starGoalRatio = computed(() => Math.min(1, totalStars.value / 30))

const ownedTarotCount = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)
const tarotPct = computed(() =>
  TAROT_CARDS.length ? Math.round((ownedTarotCount.value / TAROT_CARDS.length) * 100) : 0
)

function switchPool(next) {
  if (drawing.value) return
  playTap()
  pool.value = next
  lastDraw.value = null
}

let revealTimer
let mounted = true
onUnmounted(() => {
  mounted = false
  clearTimeout(revealTimer)
})

async function handleDraw() {
  if (!canDraw.value || drawing.value) return
  drawing.value = true
  lastDraw.value = null
  playPageFlip()

  const version = sessionVersion.value
  const active = () => mounted && version === sessionVersion.value
  try {
    // Commit on tap. Only the reveal belongs to this view's animation lifecycle.
    const res = authState.user ? await drawCloudCard(pool.value) : drawTarotCard(pool.value)
    if (!active()) return
    revealTimer = setTimeout(() => {
      if (!active()) return
      drawing.value = false
      lastDraw.value = res
      if (!res) return
      playBling(res.card.rarity === 'rare')
      confetti({
        particleCount: res.card.rarity === 'rare' ? 120 : 65,
        spread: res.card.rarity === 'rare' ? 85 : 65,
        origin: { y: 0.55 }
      })
    }, 420)
  } catch (err) {
    if (!active()) return
    drawing.value = false
    pushToast(pendingCount.value ? '抽卡待确认，联网后将同步图鉴' : err.message, 'warn')
  }
}
</script>

<template>
  <section class="max-w-4xl mx-auto">
    <!-- 顶部栏 -->
    <div class="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mb-5">
      <button
        type="button"
        @click="playTap(); emit('back')"
        class="order-1 star-btn-ghost inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.4]" />
        <span>返回</span>
      </button>

      <h1 class="order-3 w-full text-center sm:order-2 sm:w-auto text-2xl sm:text-3xl font-extrabold star-text m-0 leading-none tracking-tight">
        塔罗抽卡
      </h1>

      <button
        type="button"
        @click="playTap(); emit('go-collection')"
        class="order-2 sm:order-3 star-btn-emerald inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
      >
        <BookHeart class="w-4 h-4" />
        <span>图鉴</span>
      </button>
    </div>

    <!-- 双卡池切换 -->
    <div class="grid grid-cols-2 gap-3 mb-5">
      <button
        type="button"
        @click="switchPool('normal')"
        class="star-opt p-3.5 sm:p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        :class="pool === 'normal' ? 'is-selected' : ''"
      >
        <div class="min-w-0">
          <strong class="block text-sm sm:text-base font-extrabold leading-snug">
            普通池
          </strong>
          <span class="star-opt-sub block text-[11px] sm:text-xs font-semibold star-muted mt-0.5">
            1 黄星
          </span>
        </div>
        <span
          class="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold tabular-nums"
          :style="pool === 'normal' ? 'background: rgba(24,24,24,0.14); color: #181818;' : 'background: var(--star-surface); color: var(--star-text);'"
        >
          <Star class="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
          {{ rewardStore.yellowStars }}
        </span>
      </button>

      <button
        type="button"
        @click="switchPool('rare')"
        class="star-opt p-3.5 sm:p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        :style="
          pool === 'rare'
            ? 'background: #6366F1; border-color: #6366F1; color: #ffffff; box-shadow: 0 6px 16px rgba(99, 102, 241, 0.3);'
            : ''
        "
      >
        <div class="min-w-0">
          <strong class="block text-sm sm:text-base font-extrabold leading-snug">
            珍贵池
          </strong>
          <span
            class="block text-[11px] sm:text-xs font-semibold mt-0.5"
            :style="pool === 'rare' ? 'color: rgba(255,255,255,0.82);' : 'color: var(--star-muted);'"
          >
            1 彩星
          </span>
        </div>
        <span
          class="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold tabular-nums"
          :style="pool === 'rare' ? 'background: rgba(255,255,255,0.2); color: #ffffff;' : 'background: var(--star-surface); color: var(--star-text);'"
        >
          <Sparkles class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          {{ rewardStore.rainbowStars }}
        </span>
      </button>
    </div>

    <!-- 中央抽卡舞台 -->
    <div class="star-card p-6 sm:p-10 text-center relative overflow-hidden">
      <div
        class="pointer-events-none absolute inset-x-0 -top-20 h-56 opacity-45"
        :style="
          pool === 'rare'
            ? 'background: radial-gradient(circle at 50% 30%, rgba(99, 102, 241, 0.38), transparent 68%);'
            : 'background: radial-gradient(circle at 50% 30%, rgba(254, 193, 149, 0.35), transparent 68%);'
        "
        aria-hidden="true"
      />

      <p class="relative z-10 text-xs font-bold star-muted mt-0 mb-4 tabular-nums">
        {{ ownedInPool }} / {{ poolCards.length }}
      </p>

      <!-- 展示区：固定最小高度避免翻牌前后界面上下跳动 -->
      <div class="relative z-10 flex flex-col items-center justify-center min-h-[344px]">
        <div
          v-if="!lastDraw"
          class="w-52 sm:w-56 aspect-[5/6] rounded-3xl flex flex-col items-center justify-center p-4 transition-transform duration-300 select-none border"
          :style="
            pool === 'rare'
              ? 'background: linear-gradient(145deg, #4f46e5, #6366f1 55%, #ec4899); border-color: rgba(255,255,255,0.24); box-shadow: 0 14px 32px rgba(99,102,241,0.34);'
              : 'background: linear-gradient(145deg, #2d2b3e, #4e5d94); border-color: rgba(254,193,149,0.45); box-shadow: 0 14px 32px rgba(0,0,0,0.28);'
          "
          :class="drawing ? 'scale-95 rotate-6 animate-pulse' : 'hover:-rotate-2'"
        >
          <div class="w-full h-full rounded-2xl border border-dashed border-[#fec195]/55 flex flex-col items-center justify-center gap-3 bg-black/15">
            <Sparkles class="w-11 h-11 text-[#fec195]" />
            <span class="text-sm font-extrabold text-[#f8fafc] tracking-widest">
              {{ drawing ? '召唤中...' : pool === 'rare' ? '珍贵塔罗' : '星光塔罗' }}
            </span>
          </div>
        </div>

        <!-- 抽出的卡牌 -->
        <div v-else class="anim-pop flex flex-col items-center">
          <div class="mb-2.5 flex items-center gap-2">
            <span
              v-if="lastDraw.isNew"
              class="px-3 py-0.5 rounded-full bg-[#10B981] text-xs font-extrabold text-white"
            >
              NEW
            </span>
            <span
              v-else
              class="ver-tag"
            >
              ×{{ rewardStore.collection[lastDraw.card.id] }}
            </span>
          </div>

          <button
            type="button"
            @click="playTap(); inspectedCard = lastDraw.card"
            class="group cursor-pointer bg-transparent border-0 p-0 text-center"
          >
            <div class="star-card w-52 sm:w-56 p-2.5 transition-transform group-hover:-translate-y-1">
              <div class="star-art-box p-1.5">
                <img
                  :src="lastDraw.card.image"
                  :alt="lastDraw.card.name"
                  class="w-full aspect-[5/6] object-contain rounded-lg"
                />
              </div>
            </div>
            <div class="star-surface-2 mt-2.5 px-4 py-1.5 font-extrabold text-base star-text">
              {{ lastDraw.card.name }}
            </div>
          </button>
        </div>
      </div>

      <!-- 抽卡按钮 -->
      <div class="relative z-10 mt-7 flex flex-col items-center gap-2">
        <button
          type="button"
          :disabled="!canDraw || drawing"
          @click="handleDraw"
          class="inline-flex items-center justify-center gap-2 px-5 sm:px-8 py-3 sm:py-3.5 text-sm sm:text-lg whitespace-nowrap"
          :class="pool === 'rare' ? 'star-btn-indigo' : 'star-btn'"
        >
          <Sparkles class="w-5 h-5 shrink-0" />
          <span>
            {{
              drawing
                ? '翻牌中...'
                : pool === 'rare'
                  ? '1 彩星抽卡'
                  : '1 黄星抽卡'
            }}
          </span>
        </button>

        <p class="text-xs font-bold m-0 min-h-[18px]" style="color: var(--star-danger-text);">
          <template v-if="!canDraw">
            {{ pool === 'rare' ? '彩星不足' : '黄星不足' }}
          </template>
        </p>
      </div>
    </div>

    <!-- 底部：星光资产与塔罗图鉴总进度双卡 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
      <div class="uiverse-stat-card is-upload min-w-0">
        <div class="uiverse-stat-title">
          <span class="uiverse-stat-badge">
            <Star class="w-3.5 h-3.5" />
          </span>
          <p class="uiverse-stat-title-text whitespace-nowrap">星光资产</p>
          <p class="uiverse-stat-percent whitespace-nowrap">
            <span>彩星 {{ rewardStore.rainbowStars }}</span>
          </p>
        </div>
        <div class="uiverse-stat-data">
          <p class="uiverse-stat-value">{{ rewardStore.yellowStars }} 黄星</p>
          <div class="uiverse-stat-range">
            <div class="uiverse-stat-fill" :style="{ transform: `scaleX(${starGoalRatio})` }"></div>
          </div>
        </div>
      </div>

      <div class="uiverse-stat-card min-w-0">
        <div class="uiverse-stat-title">
          <span class="uiverse-stat-badge">
            <Sparkles class="w-3.5 h-3.5" />
          </span>
          <p class="uiverse-stat-title-text whitespace-nowrap">塔罗图鉴</p>
          <p class="uiverse-stat-percent whitespace-nowrap">
            <span>{{ tarotPct }}%</span>
          </p>
        </div>
        <div class="uiverse-stat-data">
          <p class="uiverse-stat-value">{{ ownedTarotCount }} / {{ TAROT_CARDS.length }} 张</p>
          <div class="uiverse-stat-range">
            <div class="uiverse-stat-fill" :style="{ transform: `scaleX(${tarotPct / 100})` }"></div>
          </div>
        </div>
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
