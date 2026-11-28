<script setup>
import { BookOpenCheck } from 'lucide-vue-next'
</script>

<template>
  <header class="w-full max-w-6xl mx-auto px-4 sm:px-7 pt-4 pb-2 flex items-center gap-3">
    <!-- 品牌徽章 -->
    <div
      class="w-11 h-11 rounded-2xl bg-emerald-600 text-white font-serif font-extrabold text-2xl flex items-center justify-center shadow-[0_4px_0_#047857] -rotate-6 select-none shrink-0"
      aria-hidden="true"
    >
      W
    </div>

    <div class="leading-tight">
      <div class="flex items-baseline gap-2.5">
        <strong class="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-800">
          单词探险队
        </strong>
        <span class="hidden sm:inline-block text-xs font-extrabold tracking-[0.16em] text-emerald-700/80 uppercase">
          Word Trail
        </span>
      </div>
      <p class="hidden sm:block text-xs text-slate-500 mt-0.5">
        小学英语课堂看词选图闯关
      </p>
    </div>

    <a
      href="credits.html"
      class="ml-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-teal-800 bg-white/80 hover:bg-white border border-teal-200 px-3 py-1.5 rounded-full shadow-xs transition"
    >
      <BookOpenCheck class="w-4 h-4 text-teal-600" />
      <span>词库与图片来源</span>
    </a>
  </header>
</template>
