<script setup>
import { BookOpenCheck } from 'lucide-vue-next'
</script>

<template>
  <header class="w-full max-w-6xl mx-auto px-4 sm:px-7 pt-5 pb-3 flex items-center gap-3">
    <!-- 绘本风 W 徽章 -->
    <div
      class="sb-card-sm w-11 h-11 rounded-2xl bg-[#ff6b4a] text-[#fffdf9] font-serif font-black text-2xl flex items-center justify-center -rotate-6 select-none shrink-0"
      aria-hidden="true"
    >
      W
    </div>

    <div class="leading-tight">
      <div class="flex items-baseline gap-2.5">
        <strong class="text-xl sm:text-2xl font-black tracking-tight text-[#3a2d28]">
          单词探险队
        </strong>
        <span class="hidden sm:inline-block px-2 py-0.5 rounded-md bg-[#ffe89e] border-[1.5px] border-[#3a2d28] text-[11px] font-black tracking-[0.14em] text-[#3a2d28] uppercase">
          Word Trail
        </span>
      </div>
      <p class="hidden sm:block text-xs font-bold text-[#78655c] mt-0.5">
        小学英语课堂看词选图绘本闯关
      </p>
    </div>

    <a
      href="credits.html"
      class="sb-btn ml-auto inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#3a2d28] bg-[#fffdf9] hover:bg-[#fff3d6] px-3.5 py-1.5 rounded-full no-underline"
    >
      <BookOpenCheck class="w-4 h-4 text-[#ff6b4a]" />
      <span>词库与图片来源</span>
    </a>
  </header>
</template>
