<script setup>
import { CheckCircle2, AlertTriangle, Info } from 'lucide-vue-next'
import { toastState } from '../utils/toast.js'
</script>

<template>
  <!-- 全站正上方统一日志输出弹窗（固定悬浮，绝不挤动页面布局） -->
  <div
    class="fixed top-3 left-1/2 -translate-x-1/2 z-[60] pointer-events-none flex flex-col items-center gap-2 w-[92vw] max-w-md"
    aria-live="polite"
  >
    <TransitionGroup name="toast-slide">
      <div
        v-for="item in toastState.items"
        :key="item.id"
        class="pointer-events-auto sb-card-sm inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs sm:text-sm font-black text-[#3a2d28] max-w-full"
        :class="
          item.type === 'success'
            ? 'bg-[#c9f2dc]'
            : item.type === 'warn'
              ? 'bg-[#ffdcd4]'
              : 'bg-[#ffe89e]'
        "
      >
        <CheckCircle2 v-if="item.type === 'success'" class="w-4 h-4 shrink-0 text-[#217a4d]" />
        <AlertTriangle v-else-if="item.type === 'warn'" class="w-4 h-4 shrink-0 text-[#d94832]" />
        <Info v-else class="w-4 h-4 shrink-0 text-[#b45309]" />
        <span class="truncate">{{ item.message }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-slide-enter-active,
.toast-slide-leave-active {
  transition: all 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.toast-slide-enter-from {
  opacity: 0;
  transform: translateY(-14px) scale(0.95);
}
.toast-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.95);
}
</style>
