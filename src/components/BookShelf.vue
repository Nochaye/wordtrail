<script setup>
import { ref, watch } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { EffectCoverflow, Keyboard } from 'swiper/modules'
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-vue-next'
import 'swiper/css'
import 'swiper/css/effect-coverflow'

const props = defineProps({
  books: { type: Array, required: true },
  activeIndex: { type: Number, required: true }
})

const emit = defineEmits(['update:activeIndex'])

const modules = [EffectCoverflow, Keyboard]
const swiperRef = ref(null)

function onSwiper(swiper) {
  swiperRef.value = swiper
}

function onSlideChange(swiper) {
  if (swiper.activeIndex !== props.activeIndex) {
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

function prevBook() {
  if (props.activeIndex > 0) emit('update:activeIndex', props.activeIndex - 1)
}

function nextBook() {
  if (props.activeIndex < props.books.length - 1) {
    emit('update:activeIndex', props.activeIndex + 1)
  }
}
</script>

<template>
  <section
    class="relative overflow-hidden rounded-3xl border-2 border-emerald-200/90 bg-gradient-to-br from-emerald-100 via-teal-50 to-sky-100 p-5 sm:p-7 flex flex-col justify-between shadow-[0_6px_0_#a7decb]"
    aria-label="选择教材"
  >
    <!-- 装饰圆丘 -->
    <div
      class="pointer-events-none absolute -bottom-16 -left-10 w-64 h-40 rounded-full bg-emerald-300/35 blur-xs"
      aria-hidden="true"
    />
    <div
      class="pointer-events-none absolute -bottom-14 -right-10 w-56 h-36 rounded-full bg-teal-300/35 blur-xs"
      aria-hidden="true"
    />

    <!-- 顶栏标题与计数 -->
    <div class="relative z-10 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <Sparkles class="w-5 h-5 text-amber-500" />
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight m-0">
          我的英语书架
        </h1>
      </div>
      <span
        class="px-3 py-1 rounded-full bg-white/85 border border-emerald-200 text-xs sm:text-sm font-bold text-emerald-800"
      >
        {{ activeIndex + 1 }} / {{ books.length }}
      </span>
    </div>

    <!-- 中间 3D 滑动书架（Swiper Coverflow） -->
    <div class="relative z-10 my-4 sm:my-6 flex items-center gap-2 sm:gap-3">
      <button
        type="button"
        @click="prevBook"
        :disabled="activeIndex === 0"
        aria-label="上一本"
        class="btn-3d shrink-0 w-11 h-11 rounded-2xl bg-white border-2 border-emerald-200 border-b-4 text-emerald-700 flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-default"
      >
        <ChevronLeft class="w-6 h-6" />
      </button>

      <div class="min-w-0 flex-1 overflow-hidden">
        <Swiper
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
            depth: 110,
            modifier: 1.2,
            slideShadows: false
          }"
          class="book-swiper py-3!"
          @swiper="onSwiper"
          @slide-change="onSlideChange"
        >
          <SwiperSlide
            v-for="(book, i) in books"
            :key="book.title"
            class="w-[126px]! sm:w-[156px]!"
          >
            <button
              type="button"
              :aria-label="book.title"
              :aria-pressed="String(i === activeIndex)"
              @click="emit('update:activeIndex', i)"
              class="w-full aspect-[0.72] p-0 border-0 bg-transparent rounded-xl cursor-pointer transition-all duration-300 focus-visible:outline-3 focus-visible:outline-sky-500"
              :class="
                i === activeIndex
                  ? 'scale-100 opacity-100 ring-4 ring-white shadow-xl -rotate-2'
                  : 'scale-90 opacity-75 hover:opacity-95 rotate-2'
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
        class="btn-3d shrink-0 w-11 h-11 rounded-2xl bg-white border-2 border-emerald-200 border-b-4 text-emerald-700 flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-default"
      >
        <ChevronRight class="w-6 h-6" />
      </button>
    </div>

    <!-- 底部当前教材名 + 滑动提示 -->
    <div class="relative z-10 text-center">
      <p class="text-base sm:text-lg font-extrabold text-slate-800 m-0" aria-live="polite">
        人教新起点英语 · {{ books[activeIndex].title }}
      </p>
      <p class="text-xs text-teal-800/70 mt-1 mb-0">
        左右滑动封面或点击箭头切换课本
      </p>
    </div>
  </section>
</template>
