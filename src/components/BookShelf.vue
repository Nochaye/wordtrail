<script setup>
import { ref, watch } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { EffectCoverflow, Keyboard } from 'swiper/modules'
import { ChevronLeft, ChevronRight, Cloud, Sparkles } from 'lucide-vue-next'
import { playPageFlip, playTap } from '../utils/sound.js'
import 'swiper/css'
import 'swiper/css/effect-coverflow'

const props = defineProps({
  seriesList: { type: Array, required: true },
  seriesId: { type: String, required: true },
  seriesPrefix: { type: String, default: '' },
  books: { type: Array, required: true },
  activeIndex: { type: Number, required: true }
})

const emit = defineEmits(['update:activeIndex', 'update:seriesId', 'open-cloud-hub'])

const modules = [EffectCoverflow, Keyboard]
const swiperRef = ref(null)

function onSwiper(swiper) {
  swiperRef.value = swiper
}

function onSlideChange(swiper) {
  if (swiper.activeIndex !== props.activeIndex) {
    playPageFlip()
    emit('update:activeIndex', swiper.activeIndex)
  }
}

watch(
  () => props.activeIndex,
  idx => {
    if (swiperRef.value && swiperRef.value.activeIndex !== idx) {
      swiperRef.value.slideTo(idx)
    }
  }
)

function selectBook(idx) {
  if (idx !== props.activeIndex) {
    playPageFlip()
    emit('update:activeIndex', idx)
  }
}

function prevBook() {
  if (props.activeIndex > 0) selectBook(props.activeIndex - 1)
}

function nextBook() {
  if (props.activeIndex < props.books.length - 1) {
    selectBook(props.activeIndex + 1)
  }
}
</script>

<template>
  <section
    class="sb-card relative overflow-hidden rounded-3xl bg-[#ffe89e] p-5 sm:p-7 flex flex-col justify-between"
    aria-label="选择教材"
  >
    <!-- 顶部手账装饰条纹 -->
    <div
      class="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#ffd56b]/70 border-2 border-dashed border-[#3a2d28]/15"
      aria-hidden="true"
    />

    <!-- 顶栏标题与计数 -->
    <div class="relative z-10 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="w-8 h-8 rounded-xl bg-[#fffdf9] border-2 border-[#3a2d28] flex items-center justify-center">
          <Sparkles class="w-4 h-4 text-[#ff6b4a]" />
        </span>
        <h1 class="text-xl sm:text-2xl font-black text-[#3a2d28] tracking-tight m-0">
          我的英语书架
        </h1>
      </div>
      <span
        class="sb-card-sm px-3 py-1 rounded-full bg-[#fffdf9] text-xs sm:text-sm font-black text-[#3a2d28]"
      >
        {{ activeIndex + 1 }} / {{ books.length }}
      </span>
    </div>

    <!-- 早教启蒙与三端同步亮点徽章条 -->
    <div class="relative z-10 mt-2.5 flex justify-center">
      <button
        type="button"
        @click="playTap(); emit('open-cloud-hub')"
        class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fffdf9]/90 hover:bg-[#fffdf9] border-[1.5px] border-[#3a2d28] text-[11px] sm:text-xs font-extrabold text-[#5d4c45] cursor-pointer shadow-[2px_2px_0_#3a2d28] transition"
      >
        <Cloud class="w-3.5 h-3.5 text-[#ff6b4a] shrink-0" />
        <span>一二年级早教启蒙 · Web / 安卓 / 小程序三端同步</span>
      </button>
    </div>

    <!-- 教材版本切换胶囊（人教新起点 / 人教 PEP） -->
    <div class="relative z-10 mt-3 flex justify-center">
      <div class="inline-flex p-1 rounded-2xl bg-[#fffdf9]/85 border-2 border-[#3a2d28] shadow-[2px_2px_0_#3a2d28]">
        <button
          v-for="s in seriesList"
          :key="s.id"
          type="button"
          @click="playTap(); emit('update:seriesId', s.id)"
          class="px-3.5 py-1 rounded-xl text-xs sm:text-sm font-black cursor-pointer border-0 transition-all"
          :class="
            s.id === seriesId
              ? 'bg-[#ff6b4a] text-[#fffdf9] shadow-[2px_2px_0_#3a2d28]'
              : 'bg-transparent text-[#6b5951] hover:text-[#3a2d28]'
          "
        >
          {{ s.label }}
        </button>
      </div>
    </div>

    <!-- 中间 3D 滑动书架（Swiper Coverflow） -->
    <div class="relative z-10 my-3 sm:my-5 flex items-center gap-2 sm:gap-3">
      <button
        type="button"
        @click="prevBook"
        :disabled="activeIndex === 0"
        aria-label="上一本"
        class="sb-btn shrink-0 w-11 h-11 rounded-full bg-[#fffdf9] text-[#3a2d28] flex items-center justify-center cursor-pointer"
      >
        <ChevronLeft class="w-6 h-6 stroke-[2.5]" />
      </button>

      <div class="min-w-0 flex-1 overflow-hidden">
        <Swiper
          :key="seriesId"
          :modules="modules"
          effect="coverflow"
          :grab-cursor="true"
          :centered-slides="true"
          slides-per-view="auto"
          :initial-slide="activeIndex"
          :keyboard="{ enabled: true }"
          :coverflow-effect="{
            rotate: 12,
            stretch: 0,
            depth: 100,
            modifier: 1.2,
            slideShadows: false
          }"
          class="book-swiper py-4!"
          @swiper="onSwiper"
          @slide-change="onSlideChange"
        >
          <SwiperSlide
            v-for="(book, i) in books"
            :key="book.title"
            class="w-[126px]! sm:w-[154px]!"
          >
            <button
              type="button"
              :aria-label="book.title"
              :aria-pressed="String(i === activeIndex)"
              @click="selectBook(i)"
              class="w-full aspect-[0.72] p-1 bg-[#fffdf9] rounded-2xl cursor-pointer transition-all duration-300 border-[2.5px] border-[#3a2d28]"
              :class="
                i === activeIndex
                  ? 'scale-100 opacity-100 -rotate-2 shadow-[5px_5px_0_#3a2d28]'
                  : 'scale-90 opacity-75 hover:opacity-95 rotate-2 shadow-[2px_2px_0_#3a2d28]'
              "
            >
              <img
                :src="book.cover"
                :alt="book.title + '英语教材封面'"
                draggable="false"
                class="w-full h-full object-contain rounded-xl select-none pointer-events-none"
              />
            </button>
          </SwiperSlide>
        </Swiper>
      </div>

      <button
        type="button"
        @click="nextBook"
        :disabled="activeIndex === books.length - 1"
        aria-label="下一本"
        class="sb-btn shrink-0 w-11 h-11 rounded-full bg-[#fffdf9] text-[#3a2d28] flex items-center justify-center cursor-pointer"
      >
        <ChevronRight class="w-6 h-6 stroke-[2.5]" />
      </button>
    </div>

    <!-- 底部当前教材名 + 书架木条视觉 -->
    <div class="relative z-10 text-center bg-[#fffdf9] border-2 border-[#3a2d28] rounded-2xl px-4 py-2.5 shadow-[3px_3px_0_#3a2d28]">
      <p class="text-base sm:text-lg font-black text-[#3a2d28] m-0" aria-live="polite">
        {{ seriesPrefix }}{{ books[activeIndex].title }}
      </p>
      <p class="text-xs font-bold text-[#78655c] mt-0.5 mb-0">
        左右滑动封面或点击箭头切换课本
      </p>
    </div>
  </section>
</template>
