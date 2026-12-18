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
