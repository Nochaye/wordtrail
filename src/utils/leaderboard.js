import { reactive, ref, watch } from 'vue'

const LOCAL_RANK_KEY = 'wordtrail_local_rank_v1'
const LOCAL_SEEDED_KEY = 'wordtrail_local_rank_seeded_v1'
const PROFILE_KEY = 'wordtrail_player_profile_v1'
const MAX_LOCAL_ENTRIES = 200

/** 云端服务地址（供安卓离线 APK / 本地联调兜底使用） */
const REMOTE_API_ORIGIN = import.meta.env?.VITE_API_ORIGIN || 'http://127.0.0.1:8088'

/** 检测当前运行端：ANDROID | WEB */
export function detectRuntimePlatform() {
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    return 'ANDROID'
  }
  return 'WEB'
}

/** 第一次上榜即可直接选用的预设可爱头像 */
export const PRESET_AVATARS = [
  { id: 'preset-bear', name: '小熊', image: 'art/om-1f43b.svg' },
  { id: 'preset-frog', name: '小青蛙', image: 'art/om-1f438.svg' },
  { id: 'preset-duck', name: '小鸭子', image: 'art/om-1f986.svg' },
  { id: 'preset-giraffe', name: '长颈鹿', image: 'art/om-1f992.svg' },
  { id: 'preset-elephant', name: '小象', image: 'art/om-1f418.svg' },
  { id: 'preset-sheep', name: '小绵羊', image: 'art/om-1f411.svg' },
  { id: 'preset-croc', name: '小鳄鱼', image: 'art/om-1f40a.svg' },
  { id: 'preset-melon', name: '大西瓜', image: 'art/om-1f349.svg' }
]

/** 构造本地默认测试数据 */
export function buildDemoEntries() {
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  return [
    {
      id: 'demo-local-1',
      name: '小满',
      avatar: 'tarot/sun-fox.svg',
      unitLabel: '三上 U1',
      fullContext: '人教新起点 三年级上册 · Unit 1 Myself',
      difficulty: 'challenge',
      score: 100,
      maxScore: 100,
      createdAt: now - day * 2
    },
    {
      id: 'demo-local-2',
      name: '乐乐',
      avatar: 'art/om-1f43b.svg',
      unitLabel: 'PEP四上 U2',
      fullContext: '人教 PEP 四年级上册 · Unit 2 My schoolbag',
      difficulty: 'basic',
      score: 90,
      maxScore: 90,
      createdAt: now - day
    },
    {
      id: 'demo-local-3',
      name: '团子',
      avatar: 'tarot/cloud-bunny.svg',
      unitLabel: '二上 U3',
      fullContext: '人教新起点 二年级上册 · Unit 3 My Friends',
      difficulty: 'basic',
      score: 80,
      maxScore: 80,
      createdAt: now - 5 * 60 * 60 * 1000
    },
    {
      id: 'demo-local-4',
      name: '小西瓜',
      avatar: 'art/om-1f349.svg',
      unitLabel: '动物专项',
      fullContext: '专项测试 · 动物',
      difficulty: 'basic',
      score: 70,
      maxScore: 80,
      createdAt: now - 60 * 60 * 1000
    }
  ]
}

/** 按原始分从高到低排序，同分按最新时间排前面 */
export function sortRankEntries(list) {
  return [...list].sort((a, b) => {
    if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0)
    return (b.createdAt || 0) - (a.createdAt || 0)
  })
}

/** 将单元信息压缩为手机端一行紧凑短标签，如「三上 U1」「PEP四上 U2」「颜色专项」 */
export function formatUnitShortLabel(unit, fallbackContext = '') {
  if (!unit) return fallbackContext.slice(0, 12) || '单词闯关'

  const book = String(unit.book || '')
  const name = String(unit.name || '')

  // 专项模式
  if (!book || book.includes('专项')) {
    const clean = name.replace(/专项$/, '').trim()
    return clean ? `${clean}专项` : '专项闯关'
  }

  // 解析教材前缀（PEP / 新起点省略前缀更清爽）
  const isPep = /PEP/i.test(book)
  const gradeMap = { '一': '一', '二': '二', '三': '三', '四': '四', '五': '五', '六': '六' }
  const gradeMatch = book.match(/([一二三四五六])年级/)
  const termMatch = book.match(/(上|下)册/)
  const shortBook = gradeMatch && termMatch
    ? `${isPep ? 'PEP' : ''}${gradeMap[gradeMatch[1]]}${termMatch[1]}`
    : book.slice(0, 6)

  // 解析单元号（Unit 1 -> U1）或整册随机
  const unitMatch = name.match(/Unit\s*(\d+)/i)
  if (unitMatch) {
    return `${shortBook} U${unitMatch[1]}`
  }
  if (name.includes('整册')) {
    return `${shortBook} 整册`
  }
  return `${shortBook} ${name.slice(0, 6)}`.trim()
}

/** 格式化为简洁日期：2026.11.30 */
export function formatRankDate(ts) {
  const d = new Date(ts || Date.now())
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}.${m}.${day}`
}

function loadLocalEntries() {
  try {
    const raw = localStorage.getItem(LOCAL_RANK_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return sortRankEntries(parsed)
      }
    }
    // 首次使用时自动灌入测试数据，方便直接体验榜单与长按删除
    if (!localStorage.getItem(LOCAL_SEEDED_KEY)) {
      const demo = sortRankEntries(buildDemoEntries())
      localStorage.setItem(LOCAL_SEEDED_KEY, '1')
      localStorage.setItem(LOCAL_RANK_KEY, JSON.stringify(demo))
      return demo
    }
  } catch {
    // 忽略隐私模式异常
  }
  return []
}

function loadPlayerProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        name: typeof parsed.name === 'string' ? parsed.name : '',
        avatar: typeof parsed.avatar === 'string' && parsed.avatar ? parsed.avatar : PRESET_AVATARS[0].image
      }
    }
  } catch {
    // 忽略异常
  }
  return { name: '', avatar: PRESET_AVATARS[0].image }
}

/** 本地排行榜响应式仓库 */
export const localRankEntries = ref(loadLocalEntries())

/** 记忆玩家上次输入的姓名与头像 */
export const playerProfile = reactive(loadPlayerProfile())

watch(
  localRankEntries,
  val => {
    try {
      localStorage.setItem(LOCAL_RANK_KEY, JSON.stringify(val))
    } catch {
      // 忽略写入异常
    }
  },
  { deep: true }
)

watch(
  playerProfile,
  val => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(val))
    } catch {
      // 忽略写入异常
    }
  },
  { deep: true }
)

/** 保存玩家资料（下次提交自动预填） */
export function savePlayerProfile(name, avatar) {
  playerProfile.name = name.trim().slice(0, 12)
  if (avatar) playerProfile.avatar = avatar
}

/** 写入一条本地排行榜记录 */
export function addLocalEntry({ name, avatar, unitLabel, fullContext, difficulty, score, maxScore }) {
  const cleanName = String(name || '').trim().slice(0, 12)
  const entry = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName || '小探险家',
    avatar: avatar || PRESET_AVATARS[0].image,
    unitLabel: unitLabel || '单词闯关',
    fullContext: fullContext || '',
    difficulty: difficulty || 'basic',
    score: Number(score) || 0,
    maxScore: Number(maxScore) || 0,
    createdAt: Date.now()
  }
  savePlayerProfile(entry.name, entry.avatar)
  localRankEntries.value = sortRankEntries([entry, ...localRankEntries.value]).slice(0, MAX_LOCAL_ENTRIES)
  return entry
}

/** 删除指定 ID 的本地记录（供长按删除） */
export function deleteLocalEntry(id) {
  localRankEntries.value = localRankEntries.value.filter(item => item.id !== id)
}

/** 开发者工具：一键补充/重置本地测试数据 */
export function seedLocalDemoEntries() {
  const existingIds = new Set(localRankEntries.value.map(i => i.id))
  const toAdd = buildDemoEntries().filter(item => !existingIds.has(item.id))
  localRankEntries.value = sortRankEntries([...toAdd, ...localRankEntries.value]).slice(0, MAX_LOCAL_ENTRIES)
}

/** 清空本地排行榜 */
export function clearLocalEntries() {
  localRankEntries.value = []
}

// ==================== 云端排行榜 API ====================

function getCloudApiUrl() {
  const isNative =
    typeof window !== 'undefined' &&
    (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'file:')
  const base = isNative ? REMOTE_API_ORIGIN : ''
  return `${base}/api/leaderboard`
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** 拉取云端排行榜 */
export async function fetchCloudLeaderboard() {
  const res = await fetchWithTimeout(getCloudApiUrl(), { method: 'GET' })
  if (!res.ok) {
    throw new Error(`云端服务响应异常 (${res.status})`)
  }
  const data = await res.json()
  const rawList = Array.isArray(data.entries)
    ? data.entries
    : Array.isArray(data?.data?.entries)
      ? data.data.entries
      : Array.isArray(data?.data)
        ? data.data
        : []
  const entries = rawList.map(item => ({
    ...item,
    ...(item.platform ? { platform: String(item.platform).toUpperCase() } : {})
  }))
  return sortRankEntries(entries)
}

/** 提交成绩到云端排行榜 */
export async function submitCloudEntry({ name, avatar, unitLabel, fullContext, difficulty, score, maxScore }) {
  const cleanName = String(name || '').trim().slice(0, 12)
  savePlayerProfile(cleanName, avatar)
  const platform =
    typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.() ? 'ANDROID' : 'WEB'

  const res = await fetchWithTimeout(getCloudApiUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: cleanName,
      avatar: avatar || PRESET_AVATARS[0].image,
      unitLabel: unitLabel || '单词闯关',
      fullContext: fullContext || '',
      difficulty: difficulty || 'basic',
      score: Number(score) || 0,
      maxScore: Number(maxScore) || 0,
      platform
    })
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || data.message || `提交失败 (${res.status})`)
  }
  const payload = data?.data && typeof data.data === 'object' ? data.data : data
  const rawList = Array.isArray(payload.entries) ? payload.entries : []
  const normalizedList = rawList.map(item => ({
    ...item,
    ...(item.platform ? { platform: String(item.platform).toUpperCase() } : {})
  }))
  return {
    entry: payload.entry ? { ...payload.entry, platform: payload.entry.platform || platform } : null,
    entries: sortRankEntries(normalizedList)
  }
}
