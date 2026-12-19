<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BookHeart,
  BookMarked,
  BookOpenCheck,
  ChevronDown,
  Cloud,
  Home,
  LayoutGrid,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-vue-next'
import { rewardStore } from '../utils/storage.js'
import { authState, unmasteredWrongWords } from '../utils/cloudApi.js'
import { TAROT_CARDS } from '../data/tarot.js'
import { soundEnabled, playTap } from '../utils/sound.js'
import { isDark, toggleTheme } from '../utils/theme.js'

const props = defineProps({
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

const moreOpen = ref(false)
const moreBoxRef = ref(null)

const ownedCount = computed(
  () => TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0).length
)

const wrongCount = computed(() => unmasteredWrongWords.value.length)

const isMoreScreen = computed(() =>
  ['gacha', 'collection', 'cloudhub'].includes(props.activeScreen)
)

const moreLabel = computed(() => {
  if (props.activeScreen === 'gacha') return '抽卡'
  if (props.activeScreen === 'collection') return '图鉴'
  if (props.activeScreen === 'cloudhub') return '云同步'
  return '更多'
})

function toggleMore() {
  playTap()
  moreOpen.value = !moreOpen.value
}

function goFromMore(eventName) {
  playTap()
  moreOpen.value = false
  emit(eventName)
}

function goDirect(eventName) {
  playTap()
  moreOpen.value = false
  emit(eventName)
}

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  if (soundEnabled.value) playTap()
}

function onThemeChange() {
  playTap()
  toggleTheme()
}

function handleOutsideClick(ev) {
  if (!moreOpen.value) return
  if (moreBoxRef.value && !moreBoxRef.value.contains(ev.target)) {
    moreOpen.value = false
  }
}

function handleKeydown(ev) {
  if (ev.key === 'Escape' && moreOpen.value) {
    moreOpen.value = false
  }
}

watch(
  () => props.activeScreen,
  () => {
    moreOpen.value = false
  }
)

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsideClick)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsideClick)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <header class="w-full max-w-6xl mx-auto px-3.5 sm:px-7 pt-4 pb-3 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 sm:gap-3">
    <!-- 1. 左上角：星斗篷品牌顶栏（点击回主界面） -->
    <button
      type="button"
      @click="goDirect('go-home')"
      class="order-1 inline-flex items-center gap-2.5 bg-transparent border-0 p-0 cursor-pointer text-left shrink-0 group"
    >
      <div
        class="w-10 h-10 rounded-xl bg-[#2D2B3E] border border-white/10 shadow-md flex items-center justify-center shrink-0 transition-transform group-active:scale-95"
        aria-hidden="true"
      >
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.5L14.7 8.4L21.1 9.2L16.4 13.6L17.6 20L12 16.8L6.4 20L7.6 13.6L2.9 9.2L9.3 8.4L12 2.5Z" fill="#fec195" stroke="#181818" stroke-width="1.4" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="flex items-center gap-2">
        <div class="leading-tight">
          <strong class="block text-base sm:text-xl font-extrabold tracking-tight star-text">
            单词探险队
          </strong>
          <span class="hidden sm:block text-[10.5px] font-semibold star-muted tracking-wider">
            WORD TRAIL · STAR CLOAK
          </span>
        </div>
        <span class="ver-tag">星斗篷</span>
      </div>
    </button>

    <!-- 2. 右上角：Uiverse 日/夜动画开关 + 音效 + 来源 -->
    <div class="order-2 xl:order-3 flex items-center gap-2 shrink-0">
      <label class="uiverse-dn-switch compact" :title="isDark ? '切换为浅灰白昼模式' : '切换为星夜护眼模式'">
        <span class="uiverse-dn-sun"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="#ffd43b"><circle r="5" cy="12" cx="12"></circle><path d="m21 13h-1a1 1 0 0 1 0-2h1a1 1 0 0 1 0 2zm-17 0h-1a1 1 0 0 1 0-2h1a1 1 0 0 1 0 2zm13.66-5.66a1 1 0 0 1 -.66-.29 1 1 0 0 1 0-1.41l.71-.71a1 1 0 1 1 1.41 1.41l-.71.71a1 1 0 0 1 -.75.29zm-12.02 12.02a1 1 0 0 1 -.71-.29 1 1 0 0 1 0-1.41l.71-.66a1 1 0 0 1 1.41 1.41l-.71.71a1 1 0 0 1 -.7.24zm6.36-14.36a1 1 0 0 1 -1-1v-1a1 1 0 0 1 2 0v1a1 1 0 0 1 -1 1zm0 17a1 1 0 0 1 -1-1v-1a1 1 0 0 1 2 0v1a1 1 0 0 1 -1 1zm-5.66-14.66a1 1 0 0 1 -.7-.29l-.71-.71a1 1 0 0 1 1.41-1.41l.71.71a1 1 0 0 1 0 1.41 1 1 0 0 1 -.71.29zm12.02 12.02a1 1 0 0 1 -.7-.29l-.66-.71a1 1 0 0 1 1.36-1.36l.71.71a1 1 0 0 1 0 1.41 1 1 0 0 1 -.71.24z"></path></g></svg></span>
        <span class="uiverse-dn-moon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512"><path d="m223.5 32c-123.5 0-223.5 100.3-223.5 224s100 224 223.5 224c60.6 0 115.5-24.2 155.8-63.4 5-4.9 6.3-12.5 3.1-18.7s-10.1-9.7-17-8.5c-9.8 1.7-19.8 2.6-30.1 2.6-96.9 0-175.5-78.8-175.5-176 0-65.8 36-123.1 89.3-153.3 6.1-3.5 9.2-10.5 7.7-17.3s-7.3-11.9-14.3-12.5c-6.3-.5-12.6-.8-19-.8z"></path></svg></span>
        <input type="checkbox" class="uiverse-dn-input" :checked="isDark" @change="onThemeChange" />
        <span class="uiverse-dn-slider"></span>
      </label>

      <button
        type="button"
        @click="toggleSound"
        :aria-label="soundEnabled ? '关闭音效' : '开启音效'"
        :title="soundEnabled ? '点击静音' : '点击开启音效'"
        class="icon-btn"
      >
        <Volume2 v-if="soundEnabled" class="w-4 h-4 text-[var(--star-peach-text)]" />
        <VolumeX v-else class="w-4 h-4 star-muted" />
      </button>

      <a
        href="credits.html"
        class="icon-btn hidden sm:grid no-underline"
        title="词库与图片来源"
      >
        <BookOpenCheck class="w-4 h-4 star-muted" />
      </a>
    </div>

    <!-- 3. 主导航栏：星星统计 + 首页 + 错词本 + 排行 + 更多（抽卡 / 图鉴 / 云同步） -->
    <div class="order-3 xl:order-2 w-full xl:w-auto xl:ml-auto grid grid-cols-6 sm:grid-cols-5 gap-2 xl:flex xl:flex-nowrap xl:items-center xl:justify-end">
      <!-- 星星计数器 -->
      <button
        type="button"
        @click="goDirect('go-gacha')"
        title="点击去抽塔罗牌"
        class="col-span-3 sm:col-span-1 star-nav-pill w-full xl:w-auto min-w-0 overflow-hidden inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 xl:px-3 py-2 xl:py-1.5 text-xs sm:text-sm shrink-0 whitespace-nowrap"
      >
        <span class="inline-flex items-center gap-1 font-extrabold tabular-nums">
          <Star class="w-3.5 h-3.5 fill-[#ffd43b] text-[#f59e0b] shrink-0" />
          {{ rewardStore.yellowStars }}
        </span>
        <span class="w-px h-3.5 bg-current opacity-15 shrink-0" aria-hidden="true" />
        <span class="inline-flex items-center gap-1 font-extrabold tabular-nums">
          <Sparkles class="w-3.5 h-3.5 text-[var(--star-peach-text)] shrink-0" />
          {{ rewardStore.rainbowStars }}
        </span>
      </button>

      <!-- 主界面 / 首页直达按钮 -->
      <button
        type="button"
        @click="goDirect('go-home')"
        class="col-span-3 sm:col-span-1 star-nav-pill w-full xl:w-auto min-w-0 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm px-2.5 xl:px-3 py-2 xl:py-1.5 shrink-0 whitespace-nowrap"
        :class="{ 'is-active': activeScreen === 'setup' }"
      >
        <Home class="w-3.5 h-3.5 shrink-0" />
        <span>主界面</span>
      </button>

      <!-- 错词本 -->
      <button
        type="button"
        @click="goDirect('go-wrong-book')"
        class="col-span-2 sm:col-span-1 star-nav-pill w-full xl:w-auto min-w-0 inline-flex items-center justify-center gap-1 text-xs sm:text-sm px-2 xl:px-3 py-2 xl:py-1.5 shrink-0 whitespace-nowrap"
        :class="{ 'is-active': activeScreen === 'wrongbook' }"
      >
        <BookMarked class="w-3.5 h-3.5 shrink-0" />
        <span>错词本</span>
        <span
          v-if="wrongCount > 0"
          class="px-1.5 py-0.5 leading-none rounded-full text-[10px] font-extrabold tabular-nums"
          :style="
            activeScreen === 'wrongbook'
              ? 'background: #181818; color: #fec195;'
              : 'background: var(--star-danger-soft); color: var(--star-danger-text);'
          "
        >
          {{ wrongCount }}
        </span>
      </button>

      <!-- 排行 -->
      <button
        type="button"
        @click="goDirect('go-leaderboard')"
        class="col-span-2 sm:col-span-1 star-nav-pill w-full xl:w-auto min-w-0 inline-flex items-center justify-center gap-1 text-xs sm:text-sm px-2 xl:px-3 py-2 xl:py-1.5 shrink-0 whitespace-nowrap"
        :class="{ 'is-active': activeScreen === 'leaderboard' }"
      >
        <Trophy class="w-3.5 h-3.5 shrink-0" />
        <span>排行</span>
      </button>

      <!-- 更多按钮盒子（下拉直接放三个同款胶囊按钮：抽卡 / 图鉴 / 云同步） -->
      <div ref="moreBoxRef" class="col-span-2 sm:col-span-1 relative w-full xl:w-auto">
        <button
          type="button"
          @click="toggleMore"
          :aria-expanded="String(moreOpen)"
          aria-haspopup="menu"
          class="star-nav-pill w-full xl:w-auto min-w-0 inline-flex items-center justify-center gap-1 text-xs sm:text-sm px-2 xl:px-3 py-2 xl:py-1.5 shrink-0 whitespace-nowrap"
          :class="{ 'is-active': isMoreScreen || moreOpen }"
        >
          <LayoutGrid class="w-3.5 h-3.5 shrink-0" />
          <span>{{ moreLabel }}</span>
          <span
            v-if="authState.user"
            class="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981] shrink-0"
            title="已登录云端会话"
          />
          <ChevronDown
            class="w-3.5 h-3.5 shrink-0 transition-transform duration-200"
            :class="{ 'rotate-180': moreOpen }"
          />
        </button>

        <!-- 下拉同款胶囊三按钮盒 -->
        <div
          v-if="moreOpen"
          role="menu"
          aria-label="更多功能"
          class="anim-pop star-sheet absolute right-0 top-full mt-2 min-w-[144px] p-2 flex flex-col gap-1.5 z-50"
        >
          <button
            type="button"
            role="menuitem"
            @click="goFromMore('go-gacha')"
            class="star-nav-pill w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
            :class="{ 'is-active': activeScreen === 'gacha' }"
          >
            <Sparkles class="w-3.5 h-3.5 shrink-0" />
            <span>抽卡</span>
          </button>

          <button
            type="button"
            role="menuitem"
            @click="goFromMore('go-collection')"
            class="star-nav-pill w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
            :class="{ 'is-active': activeScreen === 'collection' }"
          >
            <BookHeart class="w-3.5 h-3.5 shrink-0" />
            <span>图鉴</span>
            <span class="text-[10.5px] opacity-75 tabular-nums">{{ ownedCount }}/{{ TAROT_CARDS.length }}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            @click="goFromMore('go-cloud-hub')"
            class="star-nav-pill w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
            :class="{ 'is-active': activeScreen === 'cloudhub' }"
          >
            <Cloud class="w-3.5 h-3.5 shrink-0" />
            <span>云同步</span>
            <span
              v-if="authState.user"
              class="w-2 h-2 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981] shrink-0"
              title="已登录云端会话"
            />
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
