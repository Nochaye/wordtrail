<script setup>
import { computed, ref } from 'vue'
import { ArrowLeft, Sparkles, Lock } from 'lucide-vue-next'
import { TAROT_CARDS } from '../data/tarot.js'
import { rewardStore } from '../utils/storage.js'
import { playTap } from '../utils/sound.js'
import TarotCardModal from './TarotCardModal.vue'

const emit = defineEmits(['back', 'go-gacha'])

const filter = ref('all') // 'all' | 'normal' | 'rare'
const inspectedCard = ref(null)

const ownedTotal = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const filteredCards = computed(() => {
  if (filter.value === 'all') return TAROT_CARDS
  return TAROT_CARDS.filter(c => c.rarity === filter.value)
})

function openCard(card) {
  if ((rewardStore.collection[card.id] || 0) > 0) {
    playTap()
    inspectedCard.value = card
  }
}
</script>

<template>
  <section class="max-w-5xl mx-auto">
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

      <div class="order-3 w-full text-center sm:order-2 sm:w-auto flex items-center justify-center gap-2.5">
        <h1 class="text-2xl sm:text-3xl font-extrabold star-text m-0 leading-none tracking-tight">塔罗图鉴</h1>
        <span class="ver-tag tabular-nums">
          {{ ownedTotal }} / {{ TAROT_CARDS.length }}
        </span>
      </div>

      <button
        type="button"
        @click="playTap(); emit('go-gacha')"
        class="order-2 sm:order-3 star-btn inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
      >
        <Sparkles class="w-4 h-4" />
        <span>抽卡</span>
      </button>
    </div>

    <!-- 筛选标签 -->
    <div class="flex items-center justify-center mb-5">
      <div class="star-seg w-full sm:w-auto">
        <button
          v-for="tab in [
            { id: 'all', label: '全部' },
            { id: 'normal', label: '普通' },
            { id: 'rare', label: '珍贵' }
          ]"
          :key="tab.id"
          type="button"
          @click="playTap(); filter = tab.id"
          class="star-seg-btn flex-1 sm:flex-none px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm whitespace-nowrap"
          :class="filter === tab.id ? 'is-active' : ''"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <!-- 图鉴网格：大照片 + 下方独立名字框 -->
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
      <div
        v-for="card in filteredCards"
        :key="card.id"
        class="flex flex-col"
      >
        <!-- 上方：照片框 -->
        <button
          type="button"
          @click="openCard(card)"
          :disabled="!(rewardStore.collection[card.id] > 0)"
          class="relative w-full aspect-[5/6] p-2.5 transition-all flex items-center justify-center overflow-hidden"
          :class="
            rewardStore.collection[card.id] > 0
              ? 'star-card hover:-translate-y-1 cursor-pointer'
              : 'star-surface-2 opacity-70 cursor-default'
          "
        >
          <!-- 已拥有：柔白底台显示高清插画 -->
          <template v-if="rewardStore.collection[card.id] > 0">
            <div class="star-art-box w-full h-full p-1.5 flex items-center justify-center overflow-hidden">
              <img
                :src="card.image"
                :alt="card.name"
                class="w-full h-full object-contain rounded-lg"
              />
            </div>
            <span
              v-if="card.rarity === 'rare'"
              class="ver-tag absolute top-3 left-3 text-xs py-1 px-2.5 min-h-[24px] shadow-sm"
            >
              珍贵
            </span>
            <span
              v-if="rewardStore.collection[card.id] > 1"
              class="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#181818]/85 text-[10px] font-extrabold text-[#fec195] tabular-nums"
            >
              ×{{ rewardStore.collection[card.id] }}
            </span>
          </template>

          <!-- 未拥有：神秘锁定态 -->
          <div v-else class="flex flex-col items-center justify-center gap-2 star-muted">
            <Lock class="w-7 h-7 opacity-75" />
            <span class="text-xs font-bold">
              {{ card.rarity === 'rare' ? '彩星解锁' : '黄星解锁' }}
            </span>
          </div>
        </button>

        <!-- 下方：独立名字框 -->
        <div
          class="mt-2 rounded-xl px-3 py-1.5 text-center text-sm font-extrabold border transition-colors"
          :style="
            rewardStore.collection[card.id] > 0
              ? card.rarity === 'rare'
                ? 'background: var(--star-peach-soft); border-color: rgba(254, 193, 149, 0.45); color: var(--star-text);'
                : 'background: var(--star-surface); border-color: var(--star-border); color: var(--star-text);'
              : 'background: var(--star-well); border-color: var(--star-border); color: var(--star-muted);'
          "
        >
          {{ rewardStore.collection[card.id] > 0 ? card.name : '？？？' }}
        </div>
      </div>
    </div>

    <!-- 点击已拥有卡牌弹出的详卡窗口 -->
    <TarotCardModal
      v-if="inspectedCard"
      :card="inspectedCard"
      :count="rewardStore.collection[inspectedCard.id] || 1"
      @close="inspectedCard = null"
    />
  </section>
</template>
