import { ref, watch } from 'vue'

const THEME_KEY = 'wordtrail_star_theme'
const CAT_KEY = 'wordtrail_star_cat_awake'

function readInitialDark() {
  try {
    const v = localStorage.getItem(THEME_KEY)
    if (v === 'light') return false
    if (v === 'dark') return true
  } catch (_) {}
  return true
}

function readInitialAwake() {
  try {
    const v = localStorage.getItem(CAT_KEY)
    if (v === '0') return false
    if (v === '1') return true
  } catch (_) {}
  return true
}

export const isDark = ref(readInitialDark())
export const catAwake = ref(readInitialAwake())
export const catWaking = ref(false)

function syncBodyClass(dark) {
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('dark', Boolean(dark))
  }
}

syncBodyClass(isDark.value)

watch(isDark, val => {
  syncBodyClass(val)
  try {
    localStorage.setItem(THEME_KEY, val ? 'dark' : 'light')
  } catch (_) {}
})

watch(catAwake, val => {
  try {
    localStorage.setItem(CAT_KEY, val ? '1' : '0')
  } catch (_) {}
})

export function toggleTheme() {
  isDark.value = !isDark.value
}

let wakeTimer = null
export function toggleCatCompanion() {
  if (catWaking.value) return
  if (!catAwake.value) {
    catWaking.value = true
    clearTimeout(wakeTimer)
    wakeTimer = setTimeout(() => {
      catWaking.value = false
      catAwake.value = true
    }, 520)
  } else {
    catAwake.value = false
  }
}
