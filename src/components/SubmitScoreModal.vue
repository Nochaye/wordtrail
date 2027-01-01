<script setup>
import { computed, ref } from 'vue'
import { X, Trophy, CloudUpload, Check, Sparkles } from 'lucide-vue-next'
import { TAROT_CARDS } from '../data/tarot.js'
import { rewardStore } from '../utils/storage.js'
import {
  PRESET_AVATARS,
  RANK_NAME_LIMIT,
  playerProfile,
  addLocalEntry,
  submitCloudEntry
} from '../utils/leaderboard.js'
import { playTap, playConfirm } from '../utils/sound.js'
import { pushToast } from '../utils/toast.js'

const props = defineProps({
  mode: { type: String, required: true },
  unitLabel: { type: String, required: true },
  fullContext: { type: String, default: '' },
  difficulty: { type: String, default: 'basic' },
  roundId: String,
  score: { type: Number, required: true },
  maxScore: { type: Number, required: true }
})

const emit = defineEmits(['close', 'submitted'])

const name = ref(playerProfile.name || '')
const selectedAvatar = ref(playerProfile.avatar || PRESET_AVATARS[0].image)
const avatarTab = ref('preset')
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
  if (submitting.value) return
  const cleanName = name.value.trim()
  if (cleanName.length > RANK_NAME_LIMIT) {
    errorMsg.value = '名字最多 ' + RANK_NAME_LIMIT + ' 个字符'
    return
  }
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
    roundId: props.roundId,
    score: props.score,
    maxScore: props.maxScore
  }

  submitting.value = true
  if (!isCloud.value) {
    playConfirm()
    const entry = addLocalEntry(payload)
    pushToast('成绩已保存到本地排行榜！', 'success')
    emit('submitted', { mode: 'local', entry })
    return
  }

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
    class="star-overlay"
    @click.self="emit('close')"
  >
    <div
      class="anim-pop star-sheet w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6 relative"
      role="dialog"
      aria-modal="true"
      :aria-label="isCloud ? '提交成绩到云端排行榜' : '提交成绩到本地排行榜'"
    >
      <button
        type="button"
        @click="playTap(); emit('close')"
        aria-label="关闭"
        class="icon-btn small absolute top-3.5 right-3.5"
      >
        <X class="w-4 h-4" />
      </button>

      <!-- 标题区 -->
      <div class="flex items-center gap-3 pr-9 mb-4">
        <span
          class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          :style="
            isCloud
              ? 'background: var(--star-indigo-soft); color: var(--star-indigo-text);'
              : 'background: var(--star-peach-soft); color: var(--star-peach-text);'
          "
        >
          <CloudUpload v-if="isCloud" class="w-5 h-5" />
          <Trophy v-else class="w-5 h-5" />
        </span>
        <div class="min-w-0">
          <h2 class="text-base sm:text-lg font-extrabold star-text m-0 truncate">
            {{ isCloud ? '传云端榜' : '存本地榜' }}
          </h2>
          <p class="text-xs font-semibold star-muted mt-0.5 mb-0 truncate">
            {{ unitLabel }} · {{ score }} / {{ maxScore }} 分
          </p>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <!-- 名字输入 -->
        <div>
          <label class="block text-xs font-bold star-text-2 mb-1.5">名字</label>
          <input
            v-model="name"
            type="text"
            :maxlength="RANK_NAME_LIMIT"
            placeholder="输入名字"
            class="star-input text-sm"
          />
        </div>

        <!-- 头像选择 -->
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <label class="text-xs font-bold star-text-2">头像</label>
            <div v-if="unlockedTarots.length" class="star-seg">
              <button
                type="button"
                @click="playTap(); avatarTab = 'preset'"
                class="star-seg-btn px-2.5 py-1 text-[11px]"
                :class="avatarTab === 'preset' ? 'is-active' : ''"
              >
                默认
              </button>
              <button
                type="button"
                @click="playTap(); avatarTab = 'tarot'"
                class="star-seg-btn px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                :class="avatarTab === 'tarot' ? 'is-active' : ''"
              >
                <Sparkles class="w-3 h-3" />
                <span>塔罗 ({{ unlockedTarots.length }})</span>
              </button>
            </div>
          </div>

          <div
            v-if="avatarTab === 'preset' || !unlockedTarots.length"
            class="grid grid-cols-5 gap-2"
          >
            <button
              v-for="av in PRESET_AVATARS"
              :key="av.image"
              type="button"
              @click="pickAvatar(av.image)"
              :title="av.name"
              class="star-opt relative aspect-square p-1.5 flex items-center justify-center"
              :class="selectedAvatar === av.image ? 'is-selected' : ''"
            >
              <img
                :src="av.image"
                :alt="av.name"
                class="w-full h-full object-contain select-none"
              />
              <span
                v-if="selectedAvatar === av.image"
                class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow"
              >
                <Check class="w-2.5 h-2.5 stroke-[3]" />
              </span>
            </button>
          </div>

          <div
            v-else
            class="grid grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1"
          >
            <button
              v-for="card in unlockedTarots"
              :key="card.id"
              type="button"
              @click="pickAvatar(card.image)"
              :title="card.name"
              class="star-opt relative aspect-[3/4] p-1 overflow-hidden flex items-center justify-center"
              :class="selectedAvatar === card.image ? 'is-selected' : ''"
            >
              <img
                :src="card.image"
                :alt="card.name"
                class="w-full h-full object-cover rounded-lg select-none"
              />
              <span
                v-if="selectedAvatar === card.image"
                class="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow"
              >
                <Check class="w-2.5 h-2.5 stroke-[3]" />
              </span>
            </button>
          </div>
        </div>

        <p
          v-if="errorMsg"
          class="text-xs font-bold m-0"
          style="color: var(--star-danger-text);"
        >
          {{ errorMsg }}
        </p>

        <div class="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            @click="playTap(); emit('close')"
            class="star-btn-ghost flex-1 py-2.5 text-sm"
          >
            取消
          </button>
          <button
            type="submit"
            :disabled="submitting"
            class="flex-[1.5] py-2.5 text-sm inline-flex items-center justify-center gap-1.5"
            :class="isCloud ? 'star-btn-indigo' : 'star-btn'"
          >
            <CloudUpload v-if="isCloud" class="w-4 h-4" />
            <Trophy v-else class="w-4 h-4" />
            <span>{{ submitting ? '上传中...' : isCloud ? '上传' : '保存' }}</span>
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
