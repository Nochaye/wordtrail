import { computed, reactive, ref, watch } from 'vue'
import { WORD_POOL, senseId } from '../data/index.js'
import { CATALOG_VERSION } from '../data/catalogVersion.js'
import { TAROT_CARDS } from '../data/tarot.js'
import { rewardStore } from './storage.js'
import {
  apiFetch, authState, activateSession, logoutCloud, persistAuth, validSession,
  scopedStore, sessionVersion, checkSession
} from './session.js'
export {
  authState, buildApiUrl, getActiveServerDisplay, logoutCloud, serverConfig, setServerOrigin
} from './session.js'

export function detectCurrentPlatform() {
  if (typeof window !== 'undefined') {
    if (window.__wxjs_environment === 'miniprogram') return 'MINIPROGRAM'
    if (window.Capacitor?.isNativePlatform?.()) return 'ANDROID'
  }
  return 'WEB'
}

export async function loginCloud({ username, password, nickname, gradeLabel, mode = 'login' }) {
  const cleanUser = String(username || '').trim()
  if (!cleanUser || !password?.trim()) throw new Error('请输入账号和密码')
  // Switching accounts cancels in-flight requests, including a previous sign-in attempt.
  logoutCloud()
  const version = sessionVersion.value
  const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login'
  const payload = await apiFetch(path, {
    method: 'POST',
    body: JSON.stringify({
      username: cleanUser, password, nickname: nickname?.trim() || cleanUser,
      gradeLabel, platform: detectCurrentPlatform()
    })
  }, 5500, { anonymous: true })
  checkSession(version)
  if (!validSession(payload)) throw new Error('登录响应无效，请检查服务器地址')
  activateSession(payload)
  resumeSync()
  return { user: payload.user, token: payload.token, offline: false }
}

export function lookupWordMeta(word, zh, book, unit) {
  const matches = WORD_POOL.filter(w => w.word.toLowerCase() === word.toLowerCase() && (!zh || w.zh === zh))
  return matches.find(w => w.book === book && w.unit === unit) || matches[0]
}

function normalize(raw) {
  const word = raw.word.trim()
  const book = raw.book || raw.bookName
  const unit = raw.unit || raw.unitName
  const meta = lookupWordMeta(word, raw.zh, book, unit)
  const zh = raw.zh || meta?.zh || word
  return {
    word, zh, wordSenseId: senseId(word, zh),
    book: book || meta?.book || '本地练习', unit: unit || meta?.unit || '单词闯关',
    images: meta?.images || raw.images || ['art/g1/om-1f4d6.svg', 'art/g1/tw-1f4d6.svg'],
    mastered: Boolean(raw.mastered), wrongCount: Number(raw.wrongCount) || 1,
    updatedAt: Date.parse(raw.lastWrongAt) || Number(raw.updatedAt) || 0
  }
}

const confirmed = scopedStore('wrong-words', saved => ({
  items: (saved?.items || []).map(normalize), revision: saved?.revision ?? -1
}))
const queue = scopedStore('operations', saved => ({ items: saved?.items || [] }))
export const pendingCount = computed(() => queue.items.length)
export const syncError = ref('')
export const lastSettlement = ref(null)
let flushing
watch(sessionVersion, () => {
  flushing = null
  syncError.value = ''
  lastSettlement.value = null
}, { flush: 'sync' })

// Derive the optimistic view from the last acknowledged list. A pull never deletes queued work.
function preview(items, op) {
  if (op.kind === 'master') {
    const row = items.find(w => w.wordSenseId === op.body.wordSenseId)
    if (row && row.wrongCount === op.body.expectedCount) row.mastered = true
  } else if (op.kind === 'batch') {
    for (const raw of op.body.words) {
      const row = items.find(w => w.wordSenseId === raw.wordSenseId)
      const next = normalize({ ...raw, updatedAt: op.time })
      if (row) Object.assign(row, next, { wrongCount: row.wrongCount + 1 })
      else items.push(next)
    }
  }
}
export const wrongWordsStore = reactive({
  items: computed(() => {
    const items = confirmed.items.map(w => ({ ...w }))
    for (const op of queue.items) preview(items, op)
    return items.sort((a, b) => Number(a.mastered) - Number(b.mastered) || b.wrongCount - a.wrongCount)
  })
})
export const unmasteredWrongWords = computed(() => wrongWordsStore.items.filter(w => !w.mastered))

export function restoreWrongWordSeeds() {
  if (authState.user) return
  confirmed.items = ['pencil', 'ruler', 'book', 'dog', 'apple'].map((word, i) =>
    normalize({ word, wrongCount: [3, 2, 2, 2, 1][i], updatedAt: Date.now() }))
}

function acceptWords(data) {
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.revision)) throw Error('错词响应无效')
  if (data.revision < confirmed.revision) return
  confirmed.items = data.items.map(normalize)
  confirmed.revision = data.revision
}

function acceptState(state) {
  if (!Number.isSafeInteger(state?.revision) || !Number.isSafeInteger(state.yellowStars) ||
      !Number.isSafeInteger(state.rainbowStars) || !state.collection || Array.isArray(state.collection) ||
      typeof state.collection !== 'object') throw Error('进度响应无效')
  if (state.revision < rewardStore.revision) return
  Object.assign(rewardStore, {
    yellowStars: state.yellowStars, rainbowStars: state.rainbowStars,
    collection: state.collection, revision: state.revision
  })
}

export async function pullCloudSync() {
  const version = sessionVersion.value
  const state = await apiFetch('/api/sync/state', { method: 'GET' })
  checkSession(version)
  acceptState(state)
  return state
}

export async function pullCloudWrongWords() {
  const version = sessionVersion.value
  const data = await apiFetch('/api/wrong-words', { method: 'GET' })
  checkSession(version)
  acceptWords(data)
  return wrongWordsStore.items
}

function enqueue(kind, payload) {
  const time = Date.now()
  const operationId = globalThis.crypto?.randomUUID?.() || time.toString(36) + '-' + Math.random().toString(36).slice(2)
  const op = { time, kind, body: { ...payload, operationId, platform: detectCurrentPlatform() } }
  if (!authState.user) preview(confirmed.items, op)
  else queue.items.push(op)
  return operationId
}

async function drain(version) {
  const receipts = new Map()
  let rejected
  while (queue.items.length) {
    checkSession(version)
    const { kind, body } = queue.items[0]
    const balance = kind === 'state'
    const url = balance ? '/api/sync/state' : '/api/wrong-words/' + kind
    try {
      const data = await apiFetch(url, { method: 'POST', body: JSON.stringify(body) })
      checkSession(version)
      if (balance) {
        if (!data.receipt) throw Error('结算响应无效')
        acceptState(data.state)
        receipts.set(body.operationId, data.receipt)
        if (body.type === 'finish') lastSettlement.value = data.receipt
      } else {
        if (kind === 'master' ? !data.success : data.updated !== body.words.length) throw Error('错词未确认')
        acceptWords(data)
      }
    } catch (error) {
      checkSession(version)
      if (![400, 404, 409].includes(error.status)) throw error
      // A definitive rejection must not block later writes or silently replace a newer error.
      rejected = error
    }
    queue.items.shift()
  }
  if (rejected) {
    await Promise.all([pullCloudSync(), pullCloudWrongWords()])
    throw rejected
  }
  return receipts
}

export async function flushOperations() {
  if (!authState.user) throw Error('请先登录云端账号')
  const version = sessionVersion.value
  if (!flushing) {
    flushing = drain(version).then(receipts => {
      checkSession(version)
      syncError.value = ''
      return receipts
    }).catch(error => {
      if (version === sessionVersion.value) syncError.value = error.message
      throw error
    }).finally(() => {
      if (version === sessionVersion.value) flushing = null
    })
  }
  const result = await flushing
  checkSession(version)
  if (queue.items.length) {
    const more = await flushOperations()
    for (const [id, receipt] of more) result.set(id, receipt)
  }
  return result
}

export async function syncAll() {
  const version = sessionVersion.value
  try {
    await flushOperations()
    checkSession(version)
    await Promise.all([pullCloudSync(), pullCloudWrongWords()])
    checkSession(version)
    if (pendingCount.value) throw Error('仍有操作待同步')
    authState.lastSyncAt = Date.now()
    persistAuth()
    syncError.value = ''
  } catch (err) {
    if (version === sessionVersion.value) syncError.value = err.message
    throw err
  }
}

function resumeSync() {
  if (authState.user) syncAll().catch(() => { /* syncError is displayed in the cloud hub */ })
}
if (typeof window !== 'undefined') {
  window.addEventListener?.('online', resumeSync)
  resumeSync()
}

export function recordWrongWords(entries, book, unit) {
  if (!entries?.length) return
  const words = entries.map(raw => {
    const w = normalize({ bookName: book, unitName: unit, ...(typeof raw === 'string' ? { word: raw } : raw) })
    return { word: w.word, zh: w.zh, wordSenseId: w.wordSenseId, bookName: w.book, unitName: w.unit }
  })
  enqueue('batch', { words })
  if (authState.user) return flushOperations()
}

export function masterWrongWord(item) {
  if (typeof item === 'string') {
    const matches = wrongWordsStore.items.filter(w => w.word === item)
    if (matches.length !== 1) throw Error('请指定要掌握的词义')
    item = matches[0]
  }
  enqueue('master', { wordSenseId: item.wordSenseId, expectedCount: item.wrongCount })
  if (authState.user) return flushOperations()
}

export async function beginRound(unit, difficulty, questions) {
  const data = await apiFetch('/api/sync/round', {
    method: 'POST',
    body: JSON.stringify({
      unitId: unit.unitId, difficulty, version: CATALOG_VERSION, platform: detectCurrentPlatform(),
      questions: questions.map(q => ({
        wordSenseId: q.entry.wordSenseId, options: q.options.map(o => o.image)
      }))
    })
  })
  if (!data.roundId) throw Error('未能创建云端练习')
  return data.roundId
}

export function finishRound(roundId, answers) {
  enqueue('state', { type: 'finish', roundId, answers })
  return flushOperations()
}

export async function drawCloudCard(pool) {
  const pending = queue.items.find(op => op.body.type === 'draw')
  const id = pending?.body.operationId || enqueue('state', { type: 'draw', pool })
  const receipt = (await flushOperations()).get(id)
  const card = TAROT_CARDS.find(c => c.id === receipt?.cardId)
  if (!card) throw Error('抽卡结果尚未确认，请同步图鉴')
  return { card, isNew: receipt.isNew }
}

export function buildOfflineOverviewFallback() {
  return { isOfflineFallback: true, topWrongWords: wrongWordsStore.items.slice(0, 5), summary: {} }
}

export async function fetchBackendOverview() {
  const version = sessionVersion.value
  try {
    const data = await apiFetch('/api/stats/overview', { method: 'GET' }, 4500, { anonymous: true })
    checkSession(version)
    if (!Array.isArray(data.topWrongWords)) throw Error('统计响应无效')
    return {
      ...data, isOfflineFallback: false,
      summary: { ...data.summary, totalQuizRecords: data.summary?.totalQuizRecords ?? data.totalRankEntries },
      topWrongWords: data.topWrongWords.map(w => ({ ...w, book: w.book || w.bookName || '' }))
    }
  } catch {
    if (version === sessionVersion.value) authState.backendOnline = false
    return buildOfflineOverviewFallback()
  }
}

export const canExportCloud = computed(() => ['TEACHER', 'ADMIN'].includes(authState.user?.role))

function csvText(value) {
  let s = String(value ?? '').replaceAll('"', '""')
  if (/^[\p{Z}\p{C}]*[=+@＝＋－＠\-\t\r\n]/u.test(s)) s = "'" + s
  return '"' + s + '"'
}

export function localCsv(entries) {
  const header = '\uFEFF学生姓名,关卡单元,难度,得分,满分,终端平台,记录时间\r\n'
  return header + entries.filter(e => !e.id?.startsWith('demo-local-')).map(e =>
    [e.name, e.unitLabel, e.difficulty, e.score, e.maxScore, e.platform || 'WEB',
      e.createdAt ? new Date(e.createdAt).toISOString() : ''].map(csvText).join(',') + '\r\n'
  ).join('')
}

export async function exportStatsCsv(localEntries = []) {
  const version = sessionVersion.value
  const fromBackend = canExportCloud.value
  const blob = fromBackend ? await apiFetch('/api/stats/export', {}, 4500, { csv: true })
    : new Blob([localCsv(localEntries)], { type: 'text/csv;charset=utf-8;' })
  checkSession(version)
  if (!blob.type.startsWith('text/csv')) throw Error('云端导出格式无效')
  triggerBlobDownload(blob, 'wordtrail-' + (fromBackend ? 'cloud-top100-' : 'local-') + new Date().toISOString().slice(0, 10) + '.csv')
  return { fromBackend }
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
