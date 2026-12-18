import { ref, watch } from 'vue'

const SOUND_KEY = 'wordtrail_sound_enabled_v1'

function loadSoundPref() {
  try {
    const raw = localStorage.getItem(SOUND_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

/** 全局音效开关（默认开启，持久化到 localStorage） */
export const soundEnabled = ref(loadSoundPref())

watch(soundEnabled, val => {
  try {
    localStorage.setItem(SOUND_KEY, String(val))
  } catch {
    // 忽略写入异常
  }
})

let audioCtx = null
let pageFlipBuffer = null

function getCtx() {
  if (!soundEnabled.value || typeof window === 'undefined') return null
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

/** 工具：播放单个音符 */
function playTone(ctx, { freq, endFreq, type = 'sine', start = 0, duration = 0.12, gain = 0.16 }) {
  const now = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)
  }
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.25))
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(g)
  g.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

/** 1. 切换书本：轻柔翻书页沙沙声（缓存噪声 buffer 避免每次主线程分配） */
export function playPageFlip() {
  const ctx = getCtx()
  if (!ctx) return
  const duration = 0.16
  if (!pageFlipBuffer || pageFlipBuffer.sampleRate !== ctx.sampleRate) {
    const sampleCount = Math.floor(ctx.sampleRate * duration)
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI)
      data[i] = (Math.random() * 2 - 1) * env * 0.6
    }
    pageFlipBuffer = buffer
  }
  const src = ctx.createBufferSource()
  src.buffer = pageFlipBuffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.4
  const now = ctx.currentTime
  filter.frequency.setValueAtTime(900, now)
  filter.frequency.exponentialRampToValueAtTime(2600, now + duration * 0.55)
  filter.frequency.exponentialRampToValueAtTime(1200, now + duration)

  const g = ctx.createGain()
  g.gain.setValueAtTime(0.22, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + duration)

  src.connect(filter)
  filter.connect(g)
  g.connect(ctx.destination)
  src.start(now)
}

/** 2. 切换单元：清脆可爱的泡泡啵啵声 */
export function playBubble() {
  const ctx = getCtx()
  if (!ctx) return
  playTone(ctx, { freq: 340, endFreq: 760, type: 'sine', duration: 0.095, gain: 0.18 })
  playTone(ctx, { freq: 680, endFreq: 1020, type: 'triangle', start: 0.03, duration: 0.06, gain: 0.06 })
}

/** 3. 确定/开始按钮：扎实清脆的确认点击声 */
export function playConfirm() {
  const ctx = getCtx()
  if (!ctx) return
  playTone(ctx, { freq: 480, endFreq: 640, type: 'triangle', duration: 0.07, gain: 0.18 })
  playTone(ctx, { freq: 720, endFreq: 880, type: 'sine', start: 0.045, duration: 0.08, gain: 0.14 })
}

/** 4. 抽卡揭晓：梦幻星光 Bling-Bling 琶音 */
export function playBling(isRare = false) {
  const ctx = getCtx()
  if (!ctx) return
  const notes = isRare
    ? [784, 988, 1175, 1319, 1568, 1976, 2093]
    : [784, 1047, 1319, 1568]
  notes.forEach((freq, idx) => {
    playTone(ctx, {
      freq,
      type: idx % 2 === 0 ? 'sine' : 'triangle',
      start: idx * 0.065,
      duration: isRare ? 0.34 : 0.24,
      gain: isRare ? 0.15 : 0.13
    })
  })
}

/** 5. 答对：欢快清脆的叮咚和弦 */
export function playCorrect() {
  const ctx = getCtx()
  if (!ctx) return
  playTone(ctx, { freq: 523.25, type: 'sine', start: 0, duration: 0.14, gain: 0.17 })
  playTone(ctx, { freq: 783.99, type: 'triangle', start: 0.09, duration: 0.24, gain: 0.17 })
}

/** 6. 答错：温和不刺耳的木琴低音提示 */
export function playWrong() {
  const ctx = getCtx()
  if (!ctx) return
  playTone(ctx, { freq: 270, endFreq: 220, type: 'triangle', start: 0, duration: 0.13, gain: 0.16 })
  playTone(ctx, { freq: 210, endFreq: 175, type: 'triangle', start: 0.12, duration: 0.18, gain: 0.14 })
}

/** 7. 通关结算：欢快四音小号角 */
export function playFanfare() {
  const ctx = getCtx()
  if (!ctx) return
  const melody = [
    { freq: 523.25, start: 0, duration: 0.12 },
    { freq: 659.25, start: 0.11, duration: 0.12 },
    { freq: 783.99, start: 0.22, duration: 0.14 },
    { freq: 1046.5, start: 0.35, duration: 0.34 }
  ]
  for (const n of melody) {
    playTone(ctx, { ...n, type: 'triangle', gain: 0.15 })
  }
}

/** 8. 其他互动默认轻触声（切换开关、打开卡片等） */
export function playTap() {
  const ctx = getCtx()
  if (!ctx) return
  playTone(ctx, { freq: 440, endFreq: 390, type: 'sine', duration: 0.048, gain: 0.11 })
}
