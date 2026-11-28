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
    <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
      <button
        type="button"
        @click="emit('back')"
        class="sb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#fffdf9] hover:bg-[#fff3c4] text-sm font-black text-[#3a2d28] cursor-pointer"
      >
        <ArrowLeft class="w-4 h-4 stroke-[2.5]" />
        <span>返回选关</span>
      </button>

      <div class="text-center">
        <h1 class="text-2xl sm:text-3xl font-black text-[#3a2d28] m-0">塔罗牌收藏馆</h1>
        <p class="text-xs font-bold text-[#78655c] mt-0.5 mb-0">
          已点亮 {{ ownedTotal }} / {{ TAROT_CARDS.length }} 张
        </p>
      </div>

      <button
        type="button"
        @click="emit('go-gacha')"
        class="sb-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff6b4a] hover:bg-[#ff7d60] text-sm font-black text-[#fffdf9] cursor-pointer"
      >
        <Sparkles class="w-4 h-4" />
        <span>去抽卡</span>
      </button>
    </div>

    <!-- 筛选标签 -->
    <div class="flex items-center justify-center gap-2 mb-6">
      <button
        v-for="tab in [
          { id: 'all', label: '全部图鉴' },
          { id: 'normal', label: '普通 · 星光' },
          { id: 'rare', label: '珍贵 · 彩虹' }
        ]"
        :key="tab.id"
        type="button"
        @click="playTap(); filter = tab.id"
        class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-black cursor-pointer border-2 transition-all"
        :class="
          filter === tab.id
            ? 'bg-[#ffe89e] border-[#3a2d28] shadow-[2px_2px_0_#3a2d28] text-[#3a2d28]'
            : 'bg-[#fffdf9] border-[#dfd3bd] text-[#78655c] hover:border-[#3a2d28]'
        "
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 图鉴网格：严格按照草图「外面」样式（大照片 + 下方独立名字框） -->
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
          class="relative w-full aspect-[5/6] rounded-2xl p-2 border-[2.5px] border-[#3a2d28] transition-all flex items-center justify-center overflow-hidden"
          :class="
            rewardStore.collection[card.id] > 0
              ? 'bg-[#fffdf9] shadow-[4px_4px_0_#3a2d28] hover:-translate-y-1 cursor-pointer'
              : 'bg-[#efe6d5] opacity-75 cursor-default shadow-[2px_2px_0_#3a2d28]'
          "
        >
          <!-- 已拥有：显示高清插画 -->
          <template v-if="rewardStore.collection[card.id] > 0">
            <img
              :src="card.image"
              :alt="card.name"
              class="w-full h-full object-contain rounded-xl"
            />
            <!-- 珍贵角标 / 数量 -->
            <span
              v-if="card.rarity === 'rare'"
              class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#ff70a6] to-[#ffd166] border border-[#3a2d28] text-[10px] font-black text-[#3a2d28]"
            >
              珍贵
            </span>
            <span
              v-if="rewardStore.collection[card.id] > 1"
              class="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#3a2d28] text-[10px] font-black text-[#fffdf9]"
            >
              ×{{ rewardStore.collection[card.id] }}
            </span>
          </template>

          <!-- 未拥有：神秘锁定态 -->
          <div v-else class="flex flex-col items-center justify-center gap-2 text-[#8a776d]">
            <Lock class="w-8 h-8" />
            <span class="text-xs font-extrabold">
              {{ card.rarity === 'rare' ? '彩星池解锁' : '黄星池解锁' }}
            </span>
          </div>
        </button>

        <!-- 下方：名字框（按草图独立在照片下方） -->
        <div
          class="mt-2 rounded-xl border-2 border-[#3a2d28] px-3 py-1.5 text-center text-sm font-black shadow-[2px_2px_0_#3a2d28]"
          :class="
            rewardStore.collection[card.id] > 0
              ? card.rarity === 'rare'
                ? 'bg-gradient-to-r from-[#ffd6e8] via-[#ffe89e] to-[#c8e7ff] text-[#3a2d28]'
                : 'bg-[#fffdf9] text-[#3a2d28]'
              : 'bg-[#f4ebd9] text-[#8a776d]'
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
