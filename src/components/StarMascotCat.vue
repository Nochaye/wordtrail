<script setup>
import { computed } from 'vue'
import { catAwake, catWaking, toggleCatCompanion } from '../utils/theme.js'
import { playTap, playConfirm } from '../utils/sound.js'

const props = defineProps({
  /** 'hero' | 'avatar' | 'mini' */
  variant: { type: String, default: 'hero' },
  /** avatar 模式下是否强制睁眼守护态 */
  awakeOverride: { type: Boolean, default: null },
  /** 紧凑尺寸 hero（适合书架顶部） */
  compact: { type: Boolean, default: false }
})

const isAwake = computed(() =>
  props.awakeOverride !== null ? props.awakeOverride : catAwake.value
)

const isWaking = computed(() =>
  props.awakeOverride !== null ? false : catWaking.value
)

const statusLabel = computed(() => {
  if (isWaking.value) return '正在披上星斗篷...'
  return isAwake.value
    ? '星斗篷伴学守护中 ✨'
    : '小猫打盹蓄力中 · 点击唤醒伴学'
})

function handleStageClick() {
  if (props.variant !== 'hero') return
  if (catAwake.value) playTap()
  else playConfirm()
  toggleCatCompanion()
}
</script>

<template>
  <div
    class="star-cat-root"
    :class="{
      'is-awake': isAwake,
      'is-waking': isWaking,
      'is-hero': variant === 'hero',
      'is-compact': compact
    }"
  >
    <div
      :class="variant === 'hero' ? 'mascot-stage' : variant === 'mini' ? 'gate-cat-wrap is-mini' : 'gate-cat-wrap'"
      :role="variant === 'hero' ? 'button' : undefined"
      :tabindex="variant === 'hero' ? 0 : undefined"
      :title="variant === 'hero' ? '点击切换星斗篷伴学小猫状态' : undefined"
      @click="handleStageClick"
      @keydown.enter.prevent="handleStageClick"
      @keydown.space.prevent="handleStageClick"
    >
      <svg class="mascot-svg" viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g class="sparkles">
          <path d="M24 36 L27 28 L30 36 L38 39 L30 42 L27 50 L24 42 L16 39 Z" fill="#fec195" stroke="#181818" stroke-width="1.6"/>
          <path d="M112 30 L114 24 L116 30 L122 32 L116 34 L114 40 L112 34 L106 32 Z" fill="#fec195" stroke="#181818" stroke-width="1.6"/>
          <circle cx="118" cy="64" r="3.5" fill="#fec195"/>
          <circle cx="20" cy="72" r="3" fill="#fec195"/>
        </g>
        <g class="zzz" fill="var(--star-peach-text)" font-weight="800" font-size="13">
          <text x="98" y="38">z</text>
          <text x="109" y="28" font-size="16">Z</text>
        </g>
        <path d="M32 108 C34 76, 48 64, 70 64 C92 64, 106 76, 108 108 C96 116, 44 116, 32 108 Z"
              fill="#4E5D94" stroke="#181818" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M70 74 L73 81 L80 82 L75 87 L76 94 L70 90 L64 94 L65 87 L60 82 L67 81 Z"
              fill="#fec195" stroke="#181818" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="48" cy="96" r="2.6" fill="#fec195"/>
        <circle cx="92" cy="95" r="2.2" fill="#fec195"/>
        <path d="M104 98 C118 96, 122 82, 114 76" stroke="#2D2B3E" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M44 54 L41 29 L60 43 Z" fill="#2D2B3E" stroke="#181818" stroke-width="3" stroke-linejoin="round"/>
        <path d="M96 54 L99 29 L80 43 Z" fill="#2D2B3E" stroke="#181818" stroke-width="3" stroke-linejoin="round"/>
        <path d="M46 47 L45 36 L55 43 Z" fill="#FFA6B8"/>
        <path d="M94 47 L95 36 L85 43 Z" fill="#FFA6B8"/>
        <ellipse cx="70" cy="57" rx="28" ry="23" fill="#2D2B3E" stroke="#181818" stroke-width="3.2"/>
        <ellipse cx="52" cy="63" rx="4.5" ry="2.6" fill="#FF9EB5" opacity="0.8"/>
        <ellipse cx="88" cy="63" rx="4.5" ry="2.6" fill="#FF9EB5" opacity="0.8"/>
        <g class="eye-open">
          <circle cx="59" cy="56" r="4.8" fill="#fec195"/>
          <circle cx="81" cy="56" r="4.8" fill="#fec195"/>
          <circle cx="60.5" cy="54.3" r="1.8" fill="#FFFFFF"/>
          <circle cx="82.5" cy="54.3" r="1.8" fill="#FFFFFF"/>
        </g>
        <g class="eye-sleep" stroke="#F8E7B9" stroke-width="2.6" stroke-linecap="round">
          <path d="M54 57 Q59 61 64 57"/>
          <path d="M76 57 Q81 61 86 57"/>
        </g>
        <path d="M66 63 Q70 67 74 63" stroke="#FFD6E0" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="56" cy="111" rx="7" ry="4.5" fill="#2D2B3E" stroke="#181818" stroke-width="2.4"/>
        <ellipse cx="84" cy="111" rx="7" ry="4.5" fill="#2D2B3E" stroke="#181818" stroke-width="2.4"/>
      </svg>
    </div>

    <div v-if="variant === 'hero'" class="status-pill" @click="handleStageClick">
      <span class="dot"></span>
      <span>{{ statusLabel }}</span>
    </div>
  </div>
</template>
