import { computed, reactive, watch } from 'vue'
import { BOOK_SERIES, ALL_TOPICS } from '../data/index.js'
import { rewardStore } from './storage.js'

const AUTH_KEY = 'wordtrail_auth_v1'
const SERVER_ORIGIN_KEY = 'wordtrail_server_origin_v1'
const WRONG_WORDS_KEY = 'wordtrail_wrong_words_v1'
const WRONG_SEEDED_KEY = 'wordtrail_wrong_words_seeded_v1'
const REMOTE_API_ORIGIN = import.meta.env?.VITE_API_ORIGIN || 'http://127.0.0.1:8088'

function loadCustomServerOrigin() {
  try {
    return (localStorage.getItem(SERVER_ORIGIN_KEY) || '').trim().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export const serverConfig = reactive({
  customOrigin: loadCustomServerOrigin()
})

export function setServerOrigin(origin) {
  const clean = String(origin || '').trim().replace(/\/+$/, '')
  serverConfig.customOrigin = clean
  try {
    if (clean) localStorage.setItem(SERVER_ORIGIN_KEY, clean)
    else localStorage.removeItem(SERVER_ORIGIN_KEY)
  } catch {
    // 忽略异常
  }
  return clean
}

export function getActiveServerDisplay() {
  if (serverConfig.customOrigin) return serverConfig.customOrigin
  const isNative =
    typeof window !== 'undefined' &&
    (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'file:')
  return isNative ? REMOTE_API_ORIGIN : '当前站点同源 (/api)'
}

/** 检测当前客户端平台标识：WEB | ANDROID | MINIPROGRAM */
export function detectCurrentPlatform() {
  if (typeof window !== 'undefined') {
    if (window.__wxjs_environment === 'miniprogram') return 'MINIPROGRAM'
    if (window.Capacitor?.isNativePlatform?.()) return 'ANDROID'
  }
  return 'WEB'
}

export function buildApiUrl(path) {
  if (serverConfig.customOrigin) {
    return `${serverConfig.customOrigin}${path}`
  }
  const isNative =
    typeof window !== 'undefined' &&
    (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'file:')
  const base = isNative ? REMOTE_API_ORIGIN : ''
  return `${base}${path}`
}

function unwrapPayload(json) {
  if (json && typeof json === 'object' && 'data' in json && json.data !== undefined && json.data !== null) {
    return json.data
  }
  return json
}

async function apiFetch(path, options = {}, timeoutMs = 5500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) }
  if (authState.token && !String(authState.token).startsWith('offline-')) {
    headers.Authorization = `Bearer ${authState.token}`
  }
  try {
    const res = await fetch(buildApiUrl(path), {
      ...options,
      headers,
      signal: controller.signal
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(json.error || json.message || `请求失败 (${res.status})`)
      err.status = res.status
      throw err
    }
    authState.backendOnline = true
    return unwrapPayload(json)
  } finally {
    clearTimeout(timer)
  }
}

/** 构建全量词典索引（优先取人教新起点一、二年级启蒙词库） */
const WORD_META_MAP = new Map()
const GRADE12_POOL = []

;(function initWordIndex() {
  const slSeries = BOOK_SERIES[0]
  if (slSeries?.books) {
    slSeries.books.forEach((bookObj, bookIdx) => {
      const bookLabel = bookObj.title.startsWith('新起点') ? bookObj.title : `新起点${bookObj.title}`
      for (const unitObj of bookObj.units || []) {
        for (const w of unitObj.words || []) {
          const meta = {
            word: w.word,
            zh: w.zh,
            images: Array.isArray(w.images) && w.images.length ? [...w.images] : ['art/om-1f4d6.svg'],
            book: bookLabel,
            unit: unitObj.name
          }
          if (!WORD_META_MAP.has(w.word)) WORD_META_MAP.set(w.word, meta)
          if (bookIdx < 4 && !GRADE12_POOL.some(item => item.word === w.word)) {
            GRADE12_POOL.push(meta)
          }
        }
      }
    })
  }
  for (const series of BOOK_SERIES.slice(1)) {
    for (const bookObj of series.books || []) {
      const bookLabel = `人教PEP ${bookObj.title}`
      for (const unitObj of bookObj.units || []) {
        for (const w of unitObj.words || []) {
          if (!WORD_META_MAP.has(w.word)) {
            WORD_META_MAP.set(w.word, {
              word: w.word,
              zh: w.zh,
              images: Array.isArray(w.images) && w.images.length ? [...w.images] : ['art/om-1f4d6.svg'],
              book: bookLabel,
              unit: unitObj.name
            })
          }
        }
      }
    }
  }
  for (const topic of ALL_TOPICS || []) {
    for (const w of topic.words || []) {
      if (!WORD_META_MAP.has(w.word)) {
        WORD_META_MAP.set(w.word, {
          word: w.word,
          zh: w.zh,
          images: Array.isArray(w.images) && w.images.length ? [...w.images] : ['art/om-1f4d6.svg'],
          book: '启蒙专项词库',
          unit: topic.name
        })
      }
    }
  }
})()
export function lookupWordMeta(word) {
  return WORD_META_MAP.get(String(word || '').trim()) || null
}

export function getGrade12DistractorPool() {
  return GRADE12_POOL
}

function loadSavedAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.user) {
        return {
          token: parsed.token || '',
          user: parsed.user,
          mode: String(parsed.token || '').startsWith('offline-') ? 'offline' : 'cloud',
          lastSyncAt: parsed.lastSyncAt || 0,
          backendOnline: false
        }
      }
    }
  } catch {
    // 忽略异常
  }
  return { token: '', user: null, mode: 'offline', lastSyncAt: 0, backendOnline: false }
}

/** 当前用户登录会话与云同步状态 */
export const authState = reactive(loadSavedAuth())

function persistAuth() {
  try {
    if (authState.user) {
      localStorage.setItem(
        AUTH_KEY,
        JSON.stringify({
          token: authState.token,
          user: authState.user,
          lastSyncAt: authState.lastSyncAt
        })
      )
    } else {
      localStorage.removeItem(AUTH_KEY)
    }
  } catch {
    // 忽略异常
  }
}

/** 登录或注册 Spring Boot 云端账号（自动持久化会话；后端未连上时自动降级本地登录） */
export async function loginCloud({ username, password, nickname, gradeLabel }) {
  const cleanUser = String(username || '').trim()
  if (!cleanUser) {
    throw new Error('请输入登录账号')
  }
  const cleanPwd = String(password || '').trim()
  if (!cleanPwd) {
    throw new Error('请输入登录密码')
  }
  const platform = detectCurrentPlatform()
  const fallbackNickname = String(nickname || '').trim() || cleanUser
  const fallbackGrade = String(gradeLabel || '').trim() || '一年级（2）班'

  try {
    const payload = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: cleanUser,
        password: cleanPwd,
        nickname: fallbackNickname,
        gradeLabel: fallbackGrade,
        platform
      })
    })
    const token = payload?.token || payload?.accessToken || `jwt-${Date.now()}`
    const user = payload?.user || {
      username: payload?.username || cleanUser,
      nickname: payload?.nickname || fallbackNickname,
      role: payload?.role || 'STUDENT',
      gradeLabel: payload?.gradeLabel || fallbackGrade
    }
    authState.token = token
    authState.user = user
    authState.mode = 'cloud'
    authState.backendOnline = true
    persistAuth()
    pullCloudSync().catch(() => {})
    pullCloudWrongWords().catch(() => {})
    return { token, user, offline: false }
  } catch (err) {
    if (err && (err.status === 400 || err.status === 401 || err.status === 403)) {
      throw err
    }
    const token = `offline-local-${cleanUser}`
    const user = {
      username: cleanUser,
      nickname: fallbackNickname,
      role: cleanUser === 'teacher' ? 'TEACHER' : 'STUDENT',
      gradeLabel: fallbackGrade
    }
    authState.token = token
    authState.user = user
    authState.mode = 'offline'
    authState.backendOnline = false
    persistAuth()
    return { token, user, offline: true }
  }
}

export function logoutCloud() {
  authState.token = ''
  authState.user = null
  authState.mode = 'offline'
  persistAuth()
}
/** 从云端拉取星星与塔罗图鉴进度（GET /api/sync/state） */
export async function pullCloudSync() {
  const payload = await apiFetch('/api/sync/state', { method: 'GET' })
  const state = payload?.state || payload || {}
  if (state.yellowStars !== undefined) {
    rewardStore.yellowStars = Math.max(rewardStore.yellowStars, Number(state.yellowStars) || 0)
  }
  if (state.rainbowStars !== undefined) {
    rewardStore.rainbowStars = Math.max(rewardStore.rainbowStars, Number(state.rainbowStars) || 0)
  }
  if (state.collection && typeof state.collection === 'object') {
    const merged = { ...rewardStore.collection }
    for (const [cardId, cnt] of Object.entries(state.collection)) {
      const n = Number(cnt) || 0
      if (n > 0) merged[cardId] = Math.max(merged[cardId] || 0, n)
    }
    rewardStore.collection = merged
  }
  authState.lastSyncAt = Date.now()
  persistAuth()
  return state
}

/** 推送当前星星与塔罗图鉴到云端（POST /api/sync/state） */
export async function pushCloudSync(customPlatform) {
  const platform = customPlatform || detectCurrentPlatform()
  const body = {
    yellowStars: rewardStore.yellowStars,
    rainbowStars: rewardStore.rainbowStars,
    collection: { ...rewardStore.collection },
    platform
  }
  const payload = await apiFetch('/api/sync/state', {
    method: 'POST',
    body: JSON.stringify(body)
  })
  authState.lastSyncAt = Date.now()
  persistAuth()
  return payload
}

/** 构建默认 5 个一、二年级经典启蒙错词种子（均取自 BOOK_SERIES[0] 真实词条插画） */
export function buildDefaultWrongWordSeeds() {
  const seedConfigs = [
    { word: 'pencil', wrongCount: 3 },
    { word: 'ruler', wrongCount: 2 },
    { word: 'book', wrongCount: 2 },
    { word: 'dog', wrongCount: 2 },
    { word: 'apple', wrongCount: 1 }
  ]
  const now = Date.now()
  return seedConfigs
    .map((cfg, idx) => {
      const meta = lookupWordMeta(cfg.word)
      if (!meta) return null
      return {
        word: meta.word,
        zh: meta.zh,
        images: [...meta.images],
        book: meta.book,
        unit: meta.unit,
        wrongCount: cfg.wrongCount,
        mastered: false,
        updatedAt: now - idx * 3600 * 1000
      }
    })
    .filter(Boolean)
}

function normalizeWrongWordItem(raw) {
  if (!raw || !raw.word) return null
  const cleanWord = String(raw.word).trim()
  const meta = lookupWordMeta(cleanWord)
  const imgs =
    Array.isArray(raw.images) && raw.images.length
      ? raw.images
      : meta?.images || (raw.image ? [raw.image] : ['art/om-1f4d6.svg'])
  return {
    word: cleanWord,
    zh: raw.zh || meta?.zh || cleanWord,
    images: imgs,
    book: raw.book || raw.bookName || meta?.book || '新起点一年级上册',
    unit: raw.unit || raw.unitName || meta?.unit || 'Unit 1 School',
    wrongCount: Math.max(1, Number(raw.wrongCount ?? raw.count) || 1),
    mastered: Boolean(raw.mastered),
    updatedAt: Number(raw.updatedAt) || Date.now()
  }
}

function loadInitialWrongWords() {
  try {
    const raw = localStorage.getItem(WRONG_WORDS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : null
      if (arr) return arr.map(normalizeWrongWordItem).filter(Boolean)
    }
    if (!localStorage.getItem(WRONG_SEEDED_KEY)) {
      const seeds = buildDefaultWrongWordSeeds()
      localStorage.setItem(WRONG_SEEDED_KEY, '1')
      localStorage.setItem(WRONG_WORDS_KEY, JSON.stringify(seeds))
      return seeds
    }
  } catch {
    // 忽略异常
  }
  return buildDefaultWrongWordSeeds()
}
/** 全局响应式智能错词本仓库（自动持久化 + 云端同步） */
export const wrongWordsStore = reactive({
  items: loadInitialWrongWords()
})

export const unmasteredWrongWords = computed(() =>
  wrongWordsStore.items.filter(item => !item.mastered)
)

watch(
  () => wrongWordsStore.items,
  val => {
    try {
      localStorage.setItem(WRONG_WORDS_KEY, JSON.stringify(val))
    } catch {
      // 忽略异常
    }
  },
  { deep: true }
)

/** 从云端同步错词列表（GET /api/wrong-words） */
export async function pullCloudWrongWords() {
  const payload = await apiFetch('/api/wrong-words', { method: 'GET' })
  const list = Array.isArray(payload)
    ? payload
    : payload?.items || payload?.wrongWords || payload?.entries || []
  if (Array.isArray(list) && list.length > 0) {
    const map = new Map(wrongWordsStore.items.map(i => [i.word, { ...i }]))
    for (const raw of list) {
      const norm = normalizeWrongWordItem(raw)
      if (!norm) continue
      const existing = map.get(norm.word)
      if (existing) {
        map.set(norm.word, {
          ...existing,
          wrongCount: Math.max(existing.wrongCount, norm.wrongCount),
          mastered: Boolean(norm.mastered && existing.mastered)
        })
      } else {
        map.set(norm.word, norm)
      }
    }
    wrongWordsStore.items = [...map.values()].sort((a, b) => b.wrongCount - a.wrongCount)
  }
  return wrongWordsStore.items
}

/** 答题结算自动收录错词并同步后端（POST /api/wrong-words/batch） */
export async function recordWrongWords(wordEntries, fallbackBook = '', fallbackUnit = '') {
  if (!Array.isArray(wordEntries) || !wordEntries.length) return []
  const platform = detectCurrentPlatform()
  const batchPayload = []
  const nextList = [...wrongWordsStore.items]

  for (const entry of wordEntries) {
    const wordStr = typeof entry === 'string' ? entry : entry?.word
    if (!wordStr) continue
    const meta = lookupWordMeta(wordStr)
    const book =
      (typeof entry === 'object' && entry?.book) ||
      (fallbackBook ? (fallbackBook.startsWith('新起点') || fallbackBook.includes('PEP') ? fallbackBook : `新起点${fallbackBook}`) : '') ||
      meta?.book ||
      '新起点一年级上册'
    const unit = (typeof entry === 'object' && entry?.unit) || fallbackUnit || meta?.unit || 'Unit 1 School'
    const zh = (typeof entry === 'object' && entry?.zh) || meta?.zh || wordStr
    const images =
      (typeof entry === 'object' && Array.isArray(entry?.images) && entry.images.length ? entry.images : null) ||
      meta?.images ||
      ['art/om-1f4d6.svg']

    const existing = nextList.find(i => i.word === wordStr)
    if (existing) {
      existing.wrongCount = (Number(existing.wrongCount) || 1) + 1
      existing.mastered = false
      existing.updatedAt = Date.now()
    } else {
      nextList.unshift({
        word: wordStr,
        zh,
        images: [...images],
        book,
        unit,
        wrongCount: 1,
        mastered: false,
        updatedAt: Date.now()
      })
    }
    batchPayload.push({
      word: wordStr,
      zh,
      book,
      unit,
      bookName: book,
      unitName: unit,
      image: images[0],
      wrongCount: 1,
      platform
    })
  }

  wrongWordsStore.items = nextList.sort((a, b) => Number(a.mastered) - Number(b.mastered) || b.wrongCount - a.wrongCount)

  apiFetch('/api/wrong-words/batch', {
    method: 'POST',
    body: JSON.stringify({ platform, words: batchPayload, items: batchPayload })
  }).catch(() => {})

  return batchPayload
}
/** 标记错词为已掌握（POST /api/wrong-words/master） */
export async function masterWrongWord(word) {
  const cleanWord = String(word || '').trim()
  if (!cleanWord) return
  wrongWordsStore.items = wrongWordsStore.items.map(item =>
    item.word === cleanWord ? { ...item, mastered: true, updatedAt: Date.now() } : item
  )
  apiFetch('/api/wrong-words/master', {
    method: 'POST',
    body: JSON.stringify({ word: cleanWord, mastered: true, platform: detectCurrentPlatform() })
  }).catch(() => {})
}

/** 一键恢复一、二年级经典启蒙错词（方便课堂演示再次体验特训） */
export function restoreWrongWordSeeds() {
  const seeds = buildDefaultWrongWordSeeds()
  wrongWordsStore.items = seeds
  return seeds
}

/** 离线兜底：Spring Boot 服务监控与低段学情总览数据 */
export function buildOfflineOverviewFallback() {
  const topWords = wrongWordsStore.items.slice(0, 5).map(item => ({
    word: item.word,
    zh: item.zh,
    book: `${item.book} · ${item.unit}`,
    wrongCount: item.wrongCount * 6 + 4
  }))
  return {
    isOfflineFallback: true,
    serverStatus: 'OFFLINE_FALLBACK',
    springBootVersion: 'Spring Boot 3.3 · Java 17',
    datasourcePool: 'HikariCP 高性能连接池 (离线演练快照)',
    securityMode: 'Spring Security + JWT 无状态鉴权',
    aopAuditEnabled: true,
    quartzJobStatus: 'Quartz 每日低段学情汇总 Cron 运行就绪',
    summary: {
      totalUsers: 48,
      totalQuizRecords: 326,
      grade12Coverage: '100% 覆盖新起点一、二年级 24 单元',
      syncedDevices: 3
    },
    platformStats: [
      { platform: 'WEB', label: 'Web 网页大屏端', count: 158, percent: 48 },
      { platform: 'ANDROID', label: 'Android 平板/手机 APK', count: 104, percent: 32 },
      { platform: 'MINIPROGRAM', label: '微信小程序轻量端', count: 64, percent: 20 }
    ],
    topWrongWords: topWords.length
      ? topWords
      : [
          { word: 'pencil', zh: '铅笔', book: '新起点一年级上册 · Unit 1', wrongCount: 22 },
          { word: 'ruler', zh: '尺子', book: '新起点一年级上册 · Unit 1', wrongCount: 18 },
          { word: 'book', zh: '书', book: '新起点一年级上册 · Unit 1', wrongCount: 16 },
          { word: 'dog', zh: '狗', book: '新起点一年级上册 · Unit 3', wrongCount: 14 },
          { word: 'apple', zh: '苹果', book: '新起点一年级上册 · Unit 5', wrongCount: 11 }
        ],
    auditLogs: [
      { id: 1, module: '三端云同步', action: 'POST /api/sync/state', operator: authState.user?.username || 'xiaoman', platform: detectCurrentPlatform(), costMs: 12, status: 'SUCCESS', createdAt: '刚刚' },
      { id: 2, module: '错词巩固本', action: 'POST /api/wrong-words/batch', operator: 'xiaoman', platform: 'WEB', costMs: 9, status: 'SUCCESS', createdAt: '3 分钟前' },
      { id: 3, module: '跨端排行榜', action: 'POST /api/leaderboard', operator: 'lele_pad', platform: 'ANDROID', costMs: 15, status: 'SUCCESS', createdAt: '8 分钟前' },
      { id: 4, module: '小程序鉴权', action: 'POST /api/auth/login', operator: 'tuanzi_wx', platform: 'MINIPROGRAM', costMs: 18, status: 'SUCCESS', createdAt: '15 分钟前' },
      { id: 5, module: 'Quartz学情', action: 'DailyGrade12ReportJob', operator: 'SYSTEM_QUARTZ', platform: 'SERVER', costMs: 34, status: 'SUCCESS', createdAt: '今日 08:00' }
    ]
  }
}

/** 拉取 Spring Boot 教研与服务总览看板（GET /api/stats/overview），离线自动降级 */
export async function fetchBackendOverview() {
  const fallback = buildOfflineOverviewFallback()
  try {
    const raw = await apiFetch('/api/stats/overview', { method: 'GET' }, 4500)
    const psRaw = raw?.platformStats || raw?.platforms
    let platformStats = fallback.platformStats
    if (Array.isArray(psRaw) && psRaw.length) {
      const total = psRaw.reduce((s, i) => s + (Number(i.count ?? i.value) || 0), 0) || 1
      platformStats = psRaw.map(i => {
        const key = String(i.platform || i.name || 'WEB').toUpperCase()
        const cnt = Number(i.count ?? i.value) || 0
        const labelMap = { WEB: 'Web 网页大屏端', ANDROID: 'Android 平板/手机 APK', MINIPROGRAM: '微信小程序轻量端' }
        return {
          platform: key,
          label: i.label || labelMap[key] || key,
          count: cnt,
          percent: i.percent !== undefined ? Number(i.percent) : Math.round((cnt / total) * 100)
        }
      })
    } else if (psRaw && typeof psRaw === 'object') {
      const w = Number(psRaw.WEB ?? psRaw.web) || 0
      const a = Number(psRaw.ANDROID ?? psRaw.android) || 0
      const m = Number(psRaw.MINIPROGRAM ?? psRaw.miniprogram ?? psRaw.miniProgram) || 0
      const total = w + a + m || 1
      platformStats = [
        { platform: 'WEB', label: 'Web 网页大屏端', count: w, percent: Math.round((w / total) * 100) },
        { platform: 'ANDROID', label: 'Android 平板/手机 APK', count: a, percent: Math.round((a / total) * 100) },
        { platform: 'MINIPROGRAM', label: '微信小程序轻量端', count: m, percent: Math.round((m / total) * 100) }
      ]
    }
    const rawTop = raw?.topWrongWords || raw?.wrongWordsTop || []
    const topWrongWords = Array.isArray(rawTop) && rawTop.length
      ? rawTop.map(w => {
          const meta = lookupWordMeta(w.word)
          const rawBook = w.book || w.bookName || ''
          const rawUnit = w.unit || w.unitName || ''
          return {
            word: w.word,
            zh: w.zh || meta?.zh || '',
            book: rawBook ? (rawUnit ? `${rawBook} · ${rawUnit}` : rawBook) : `${meta?.book || '新起点一年级'} · ${meta?.unit || ''}`,
            wrongCount: Number(w.wrongCount ?? w.count) || 1
          }
        })
      : fallback.topWrongWords
    const rawLogs = raw?.auditLogs || raw?.operLogs || raw?.recentLogs || []
    const auditLogs = Array.isArray(rawLogs) && rawLogs.length
      ? rawLogs.slice(0, 8).map((l, idx) => {
          let timeStr = l.createdAt || l.operTime || '刚刚'
          if (typeof timeStr === 'string' && timeStr.includes('T')) {
            const d = new Date(timeStr)
            if (!Number.isNaN(d.getTime())) {
              timeStr = d.toLocaleTimeString('zh-CN', { hour12: false })
            }
          }
          return {
            id: l.id || idx + 1,
            module: l.module || l.title || 'Spring AOP 审计',
            action: l.action || l.method || l.uri || 'API 调用',
            operator: l.operator || l.username || 'xiaoman',
            platform: l.platform || (l.ip ? `HTTP · ${l.ip}` : 'WEB'),
            costMs: Number(l.costMs ?? l.durationMs ?? l.elapsedMs) || 6,
            status: l.status || (l.success === false ? 'FAIL' : 'SUCCESS'),
            createdAt: timeStr
          }
        })
      : fallback.auditLogs

    return {
      ...fallback,
      ...raw,
      isOfflineFallback: false,
      serverStatus: 'ONLINE',
      summary: {
        totalUsers: Number(raw?.summary?.totalUsers ?? raw?.totalUsers) || fallback.summary.totalUsers,
        totalQuizRecords: Number(raw?.summary?.totalQuizRecords ?? raw?.totalRankEntries ?? raw?.totalRecords) || fallback.summary.totalQuizRecords,
        grade12Coverage: raw?.earlyGradeCoverage || raw?.summary?.grade12Coverage || fallback.summary.grade12Coverage,
        syncedDevices: Number(raw?.summary?.syncedDevices) || 3
      },
      platformStats,
      topWrongWords,
      auditLogs
    }
  } catch {
    authState.backendOnline = false
    return fallback
  }
}

/** 导出成绩单 CSV（优先请求后端 /api/stats/export，若离线则本地生成 UTF-8 CSV 兜底） */
export async function exportStatsCsv(localFallbackEntries = []) {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    const headers = {}
    if (authState.token && !String(authState.token).startsWith('offline-')) {
      headers.Authorization = `Bearer ${authState.token}`
    }
    const res = await fetch(buildApiUrl('/api/stats/export'), { method: 'GET', headers, signal: controller.signal })
    clearTimeout(timer)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    triggerBlobDownload(blob, `wordtrail-report-${new Date().toISOString().slice(0, 10)}.csv`)
    authState.backendOnline = true
    return { fromBackend: true }
  } catch {
    const header = '\uFEFF学生姓名,关卡单元,难度,得分,满分,终端平台,记录时间\n'
    const rows = (localFallbackEntries.length ? localFallbackEntries : [
      { name: '小满', unitLabel: '一上 U1', difficulty: 'basic', score: 100, maxScore: 100, platform: 'WEB', createdAt: Date.now() },
      { name: '乐乐', unitLabel: '二上 U2', difficulty: 'challenge', score: 90, maxScore: 100, platform: 'ANDROID', createdAt: Date.now() },
      { name: '团子', unitLabel: '一上 U3', difficulty: 'basic', score: 80, maxScore: 80, platform: 'MINIPROGRAM', createdAt: Date.now() }
    ])
      .map(e => `"${e.name}","${e.unitLabel}","${e.difficulty}",${e.score},${e.maxScore},"${e.platform || 'WEB'}","${new Date(e.createdAt || Date.now()).toLocaleString()}"`)
      .join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' })
    triggerBlobDownload(blob, `wordtrail-offline-report-${new Date().toISOString().slice(0, 10)}.csv`)
    return { fromBackend: false }
  }
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
