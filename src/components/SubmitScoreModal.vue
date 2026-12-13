<script setup>
import { computed, ref } from 'vue'
import { X, Trophy, CloudUpload, Check, Sparkles } from 'lucide-vue-next'
import { TAROT_CARDS } from '../data/tarot.js'
import { rewardStore } from '../utils/storage.js'
import {
  PRESET_AVATARS,
  playerProfile,
  addLocalEntry,
  submitCloudEntry
} from '../utils/leaderboard.js'
import { playTap, playConfirm } from '../utils/sound.js'
import { pushToast } from '../utils/toast.js'

const props = defineProps({
  /** 'local' | 'cloud' */
  mode: { type: String, required: true },
  unitLabel: { type: String, required: true },
  fullContext: { type: String, default: '' },
  difficulty: { type: String, default: 'basic' },
  score: { type: Number, required: true },
  maxScore: { type: Number, required: true }
})

const emit = defineEmits(['close', 'submitted'])

const name = ref(playerProfile.name || '')
const selectedAvatar = ref(playerProfile.avatar || PRESET_AVATARS[0].image)
const avatarTab = ref('preset') // 'preset' | 'tarot'
const submitting = ref(false)
const errorMsg = ref('')

const unlockedTarots = computed(() =>
  TAROT_CARDS.filter(c => (rewardStore.collection[c.id] || 0) > 0)
)

const isCloud = computed(() => props.mode === 'cloud')

function pickAvatar(img) {
  playTap()
  selectedAvatar.value = img
}

async function handleSubmit() {
  const cleanName = name.value.trim()
  if (!cleanName) {
    errorMsg.value = '请先输入你的名字哦'
    playTap()
    return
  }
  errorMsg.value = ''

  const payload = {
    name: cleanName,
    avatar: selectedAvatar.value,
    unitLabel: props.unitLabel,
    fullContext: props.fullContext,
    difficulty: props.difficulty,
    score: props.score,
    maxScore: props.maxScore
  }

  if (!isCloud.value) {
    playConfirm()
    const entry = addLocalEntry(payload)
    pushToast('成绩已保存到本地排行榜！', 'success')
    emit('submitted', { mode: 'local', entry })
    return
  }

  submitting.value = true
  try {
    const res = await submitCloudEntry(payload)
    playConfirm()
    pushToast('成绩已上传到云端排行榜！', 'success')
    emit('submitted', { mode: 'cloud', entry: res.entry })
  } catch (err) {
    errorMsg.value = err?.message || '上传失败，请检查网络连接'
    pushToast(errorMsg.value, 'warn')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3a2d28]/50 backdrop-blur-[2px]"
    @click.self="emit('close')"
  >
    <div
      class="anim-pop sb-card relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-[#fffdf9] p-5 sm:p-6 text-left"
      role="dialog"
      aria-modal="true"
    >
      <!-- 关闭按钮 -->
      <button
        type="button"
        @click="playTap(); emit('close')"
        aria-label="关闭弹窗"
        class="sb-card-sm absolute top-4 right-4 w-8 h-8 rounded-full bg-[#fffbf2] hover:bg-[#ffe89e] text-[#3a2d28] flex items-center justify-center cursor-pointer"
      >
        <X class="w-4 h-4 stroke-[2.5]" />
      </button>

      <!-- 标题 -->
      <div class="flex items-center gap-2.5 pr-8 mb-4">
        <div
          class="sb-card-sm w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          :class="isCloud ? 'bg-[#cbe8ff]' : 'bg-[#ffe89e]'"
        >
          <CloudUpload v-if="isCloud" class="w-5 h-5 text-[#1f5f99]" />
          <Trophy v-else class="w-5 h-5 text-[#ff6b4a]" />
        </div>
        <div>
          <h2 class="text-lg sm:text-xl font-black text-[#3a2d28] m-0">
            {{ isCloud ? '上传到云端排行榜' : '提交到本地排行榜' }}
          </h2>
          <p class="text-xs font-bold text-[#78655c] m-0 mt-0.5">
            {{ unitLabel }} · 本局得分
            <strong class="text-[#ff6b4a]">{{ score }}分</strong>
          </p>
        </div>
      </div>

      <!-- 预览条 + 姓名输入 -->
      <div class="flex items-center gap-3 p-3 rounded-2xl bg-[#fff6d6] border-2 border-[#3a2d28] mb-4">
        <div class="w-12 h-12 rounded-full bg-[#fffdf9] border-2 border-[#3a2d28] overflow-hidden shrink-0 flex items-center justify-center p-1">
          <img :src="selectedAvatar" alt="已选头像" class="w-full h-full object-contain" />
        </div>
        <div class="flex-1 min-w-0">
          <label for="rank-name-input" class="block text-[11px] font-black text-[#6b5951] mb-1">
            输入你的名字（最多 12 字）
          </label>
          <input
            id="rank-name-input"
            v-model="name"
            type="text"
            maxlength="12"
            placeholder="例如：小明 / 可乐弟弟"
            @keyup.enter="handleSubmit"
            class="w-full px-3 py-1.5 rounded-xl bg-[#fffdf9] border-2 border-[#3a2d28] text-sm font-black text-[#3a2d28] outline-none focus:ring-2 focus:ring-[#ff6b4a]/40"
          />
        </div>
      </div>

      <!-- 头像选择切换 -->
      <div class="mb-2.5 flex items-center justify-between gap-2">
        <span class="text-xs font-black text-[#3a2d28]">选择一个头像</span>
        <div class="inline-flex rounded-full bg-[#f4ebd9] p-0.5 border border-[#dfd3bd]">
          <button
            type="button"
            @click="playTap(); avatarTab = 'preset'"
            class="px-3 py-1 rounded-full text-xs font-black cursor-pointer transition border-0"
            :class="
              avatarTab === 'preset'
                ? 'bg-[#ffe89e] text-[#3a2d28] shadow-xs'
                : 'bg-transparent text-[#78655c]'
            "
          >
            预设头像
          </button>
          <button
            type="button"
            @click="playTap(); avatarTab = 'tarot'"
            class="px-3 py-1 rounded-full text-xs font-black cursor-pointer transition border-0 inline-flex items-center gap-1"
            :class="
              avatarTab === 'tarot'
                ? 'bg-[#ffd6e8] text-[#3a2d28] shadow-xs'
                : 'bg-transparent text-[#78655c]'
            "
          >
            <Sparkles class="w-3 h-3" />
            塔罗牌 ({{ unlockedTarots.length }})
          </button>
        </div>
      </div>

      <!-- 预设头像网格 -->
      <div
        v-if="avatarTab === 'preset'"
        class="grid grid-cols-4 gap-2.5 mb-4"
      >
        <button
          v-for="item in PRESET_AVATARS"
          :key="item.id"
          type="button"
          @click="pickAvatar(item.image)"
          class="relative flex flex-col items-center gap-1 p-2 rounded-2xl border-2 cursor-pointer transition"
          :class="
            selectedAvatar === item.image
              ? 'bg-[#ffe89e] border-[#3a2d28] shadow-[2px_2px_0_#3a2d28]'
              : 'bg-[#fffbf2] border-[#dfd3bd] hover:border-[#3a2d28]'
          "
        >
          <img :src="item.image" :alt="item.name" class="w-10 h-10 object-contain" />
          <span class="text-[11px] font-bold text-[#3a2d28] truncate max-w-full">{{ item.name }}</span>
          <span
            v-if="selectedAvatar === item.image"
            class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#ff6b4a] border-2 border-[#3a2d28] text-white flex items-center justify-center"
          >
            <Check class="w-3 h-3 stroke-[3]" />
          </span>
        </button>
      </div>

      <!-- 已解锁塔罗牌头像网格 -->
      <div v-else class="mb-4">
        <div
          v-if="unlockedTarots.length"
          class="grid grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1"
        >
          <button
            v-for="card in unlockedTarots"
            :key="card.id"
            type="button"
            @click="pickAvatar(card.image)"
            class="relative flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 cursor-pointer transition"
            :class="
              selectedAvatar === card.image
                ? 'bg-[#ffd6e8] border-[#3a2d28] shadow-[2px_2px_0_#3a2d28]'
                : 'bg-[#fffbf2] border-[#dfd3bd] hover:border-[#3a2d28]'
            "
          >
            <img :src="card.image" :alt="card.name" class="w-11 h-12 object-contain rounded-lg" />
            <span class="text-[10px] font-bold text-[#3a2d28] truncate max-w-full">{{ card.name }}</span>
            <span
              v-if="selectedAvatar === card.image"
              class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#ff6b4a] border-2 border-[#3a2d28] text-white flex items-center justify-center"
            >
              <Check class="w-3 h-3 stroke-[3]" />
            </span>
          </button>
        </div>
        <div
          v-else
          class="p-4 rounded-2xl bg-[#fffbf2] border-2 border-dashed border-[#dfd3bd] text-center text-xs font-bold text-[#78655c]"
        >
          还没有解锁塔罗牌哦～先选一个预设头像，去抽卡屋点亮塔罗牌就能换专属头像啦！
        </div>
      </div>

      <p v-if="errorMsg" class="text-xs font-black text-[#c93c2b] m-0 mb-3">
        {{ errorMsg }}
      </p>

      <!-- 提交按钮 -->
      <div class="flex items-center justify-end gap-2.5">
        <button
          type="button"
          :disabled="submitting"
          @click="playTap(); emit('close')"
          class="sb-btn px-4 py-2.5 rounded-xl bg-[#fffbf2] text-sm font-black text-[#3a2d28] cursor-pointer"
        >
          取消
        </button>
        <button
          type="button"
          :disabled="submitting"
          @click="handleSubmit"
          class="sb-btn flex-1 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-black cursor-pointer"
          :class="
            isCloud
              ? 'bg-[#4ea8de] hover:bg-[#3f98cf] text-[#fffdf9]'
              : 'bg-[#ff6b4a] hover:bg-[#ff7d60] text-[#fffdf9]'
          "
        >
          <CloudUpload v-if="isCloud" class="w-4 h-4" />
          <Trophy v-else class="w-4 h-4" />
          <span>{{ submitting ? '正在上传...' : isCloud ? '确认上传云端' : '确认提交本地' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
