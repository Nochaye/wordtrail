<script setup>
import { computed } from 'vue'
import { BookMarked, BookOpenCheck, Cloud, Sparkles, Star, BookHeart, Trophy, Volume2, VolumeX } from 'lucide-vue-next'
import { rewardStore } from '../utils/storage.js'
import { authState, unmasteredWrongWords } from '../utils/cloudApi.js'
import { TAROT_CARDS } from '../data/tarot.js'
import { soundEnabled, playTap } from '../utils/sound.js'

defineProps({
  activeScreen: { type: String, default: 'setup' }
})

const emit = defineEmits([
  'go-home',
  'go-gacha',
  'go-collection',
  'go-leaderboard',
  'go-wrong-book',
  'go-cloud-hub'
])

const ownedCount = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const wrongCount = computed(() => unmasteredWrongWords.value.length)

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  if (soundEnabled.value) playTap()
}
</script>

<template>
  <header class="w-full max-w-6xl mx-auto px-3.5 sm:px-7 pt-4 pb-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
    <!-- 1. 左上角：品牌徽章（点击回首页） -->
    <button
      type="button"
      @click="playTap(); emit('go-home')"
      class="order-1 inline-flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left shrink-0"
    >
      <div
        class="sb-card-sm w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#ff6b4a] text-[#fffdf9] font-serif font-black text-xl sm:text-2xl flex items-center justify-center -rotate-6 select-none shrink-0"
        aria-hidden="true"
      >
        W
      </div>
      <div class="leading-tight">
        <strong class="block text-lg sm:text-2xl font-black tracking-tight text-[#3a2d28]">
          单词探险队
        </strong>
        <span class="hidden md:block text-[11px] font-bold text-[#78655c]">
          WORD TRAIL
        </span>
      </div>
    </button>

    <!-- 2. 手机端右上角 / 电脑端最右侧：音效开关 + 来源 -->
    <div class="order-2 sm:order-3 flex items-center gap-2 shrink-0">
      <button
        type="button"
        @click="toggleSound"
        :aria-label="soundEnabled ? '关闭音效' : '开启音效'"
        :title="soundEnabled ? '点击静音' : '点击开启音效'"
        class="sb-card-sm w-9 h-9 rounded-full bg-[#fffdf9] hover:bg-[#fff6d6] text-[#3a2d28] flex items-center justify-center cursor-pointer transition"
      >
        <Volume2 v-if="soundEnabled" class="w-4 h-4 text-[#ff6b4a]" />
        <VolumeX v-else class="w-4 h-4 text-[#a3948a]" />
      </button>

      <a
        href="credits.html"
        class="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#78655c] hover:text-[#3a2d28] px-2 py-1 no-underline"
        title="词库与图片来源"
      >
        <BookOpenCheck class="w-4 h-4" />
        <span>来源</span>
      </a>
    </div>

    <!-- 3. 手机端独立整行 / 电脑端右侧并排 -->
    <div class="order-3 sm:order-2 w-full sm:w-auto sm:ml-auto flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
      <!-- 星星计数器 -->
      <button
        type="button"
        @click="playTap(); emit('go-gacha')"
        title="点击去抽塔罗牌"
        class="sb-card-sm inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-full bg-[#fffdf9] hover:bg-[#fff6d6] cursor-pointer transition shrink-0"
      >
        <span class="inline-flex items-center gap-1 text-xs sm:text-sm font-black text-[#3a2d28]">
          <Star class="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#ffd23f] text-[#3a2d28]" />
          {{ rewardStore.yellowStars }}
        </span>
        <span class="w-px h-3.5 bg-[#dfd3bd]" aria-hidden="true" />
        <span class="inline-flex items-center gap-1 text-xs sm:text-sm font-black text-[#3a2d28]">
          <Sparkles class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff4d8d]" />
          {{ rewardStore.rainbowStars }}
        </span>
      </button>

      <!-- 抽卡入口 -->
      <button
        type="button"
        @click="playTap(); emit('go-gacha')"
        class="sb-btn inline-flex items-center gap-1 text-xs sm:text-sm font-black px-2 sm:px-3 py-1.5 rounded-full cursor-pointer shrink-0"
        :class="
          activeScreen === 'gacha'
            ? 'bg-[#ff6b4a] text-[#fffdf9]'
            : 'bg-[#ffe89e] hover:bg-[#ffdf7a] text-[#3a2d28]'
        "
      >
        <Sparkles class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span>抽卡</span>
      </button>

      <!-- 收藏馆入口 -->
      <button
        type="button"
        @click="playTap(); emit('go-collection')"
        class="sb-btn inline-flex items-center gap-1 text-xs sm:text-sm font-black px-2 sm:px-3 py-1.5 rounded-full cursor-pointer shrink-0"
        :class="
          activeScreen === 'collection'
            ? 'bg-[#3a2d28] text-[#fffdf9]'
            : 'bg-[#d5f5e3] hover:bg-[#c0efd5] text-[#3a2d28]'
        "
      >
        <BookHeart class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span>图鉴</span>
        <span class="text-[10px] sm:text-[11px] opacity-80">{{ ownedCount }}/{{ TAROT_CARDS.length }}</span>
      </button>

      <!-- 错词本入口 -->
      <button
        type="button"
        @click="playTap(); emit('go-wrong-book')"
        class="sb-btn inline-flex items-center gap-1 text-xs sm:text-sm font-black px-2 sm:px-3 py-1.5 rounded-full cursor-pointer shrink-0"
        :class="
          activeScreen === 'wrongbook'
            ? 'bg-[#ff6b4a] text-[#fffdf9]'
            : 'bg-[#ffdcd4] hover:bg-[#ffc9bd] text-[#3a2d28]'
        "
      >
        <BookMarked class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span>错词本</span>
        <span
          v-if="wrongCount > 0"
          class="px-1.5 py-0.2 rounded-full text-[10px] sm:text-[11px] font-black border border-[#3a2d28]"
          :class="activeScreen === 'wrongbook' ? 'bg-[#fffdf9] text-[#ff6b4a]' : 'bg-[#fffdf9] text-[#3a2d28]'"
        >
          {{ wrongCount }}
        </span>
      </button>

      <!-- 排行榜入口 -->
      <button
        type="button"
        @click="playTap(); emit('go-leaderboard')"
        class="sb-btn inline-flex items-center gap-1 text-xs sm:text-sm font-black px-2 sm:px-3 py-1.5 rounded-full cursor-pointer shrink-0"
        :class="
          activeScreen === 'leaderboard'
            ? 'bg-[#4ea8de] text-[#fffdf9]'
            : 'bg-[#d8eeff] hover:bg-[#bfe3ff] text-[#3a2d28]'
        "
      >
        <Trophy class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span>排行</span>
      </button>

      <!-- 云同步与后端看板入口 -->
      <button
        type="button"
        @click="playTap(); emit('go-cloud-hub')"
        class="sb-btn inline-flex items-center gap-1 text-xs sm:text-sm font-black px-2 sm:px-3 py-1.5 rounded-full cursor-pointer shrink-0"
        :class="
          activeScreen === 'cloudhub'
            ? 'bg-[#3a2d28] text-[#fffdf9]'
            : 'bg-[#ede9fe] hover:bg-[#ddd6fe] text-[#3a2d28]'
        "
      >
        <Cloud class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span>云同步</span>
        <span
          v-if="authState.user"
          class="w-2 h-2 rounded-full bg-[#2eb872] border border-[#3a2d28]"
          title="已登录云端会话"
        />
      </button>
    </div>
  </header>
</template>
