import { computed, reactive, ref, watch } from 'vue'
import { CATALOG_VERSION } from '../data/catalogVersion.js'
import { TAROT_CARDS } from '../data/tarot.js'
import { rewardStore } from './storage.js'
import { detectCurrentPlatform } from './platform.js'
import { normalizeWord } from './wordMeta.js'
import { apiFetch, authState, persistAuth, scopedStore, sessionVersion, checkSession } from './session.js'

const confirmed = scopedStore('wrong-words', saved => ({
  items: (saved?.items || []).map(normalizeWord), revision: saved?.revision ?? -1
}))
const queue = scopedStore('operations', saved => ({ items: saved?.items || [] }))
export const pendingCount = computed(() => queue.items.length)
export const syncError = ref('')
export const lastSettlement = ref(null)
let flushing
let confirmedDraw
watch(sessionVersion, () => {
  flushing = null
  confirmedDraw = null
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
      const next = normalizeWord({ ...raw, updatedAt: op.time })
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
    normalizeWord({ word, wrongCount: [3, 2, 2, 2, 1][i], updatedAt: Date.now() }))
}

function acceptWords(data) {
  if (!Array.isArray(data.items) || !Number.isSafeInteger(data.revision)) throw Error('错词响应无效')
  if (data.revision < confirmed.revision) return
  confirmed.items = data.items.map(normalizeWord)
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
        const receipt = data.receipt
        const valid = body.type === 'draw'
          ? TAROT_CARDS.some(c => c.id === receipt?.cardId && c.rarity === body.pool) && typeof receipt.isNew === 'boolean'
          : receipt?.roundId === body.roundId
        if (!valid) throw Error('结算响应无效')
        acceptState(data.state)
        receipts.set(body.operationId, data.receipt)
        if (body.type === 'finish') lastSettlement.value = data.receipt
        else confirmedDraw = { id: body.operationId, receipt: data.receipt }
      } else {
        if (kind === 'master' ? data.success !== true : data.updated !== body.words.length) throw Error('错词未确认')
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

export function resumeSync() {
  if (authState.user) syncAll().catch(() => { /* syncError is displayed in the cloud hub */ })
}
if (typeof window !== 'undefined') {
  window.addEventListener?.('online', resumeSync)
  resumeSync()
}

export function recordWrongWords(entries, book, unit) {
  if (!entries?.length) return
  const words = entries.map(raw => {
    const w = normalizeWord({ bookName: book, unitName: unit, ...(typeof raw === 'string' ? { word: raw } : raw) })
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
  const version = sessionVersion.value
  const pending = queue.items.find(op => op.body.type === 'draw')
  if (pending && pending.body.pool !== pool) throw Error('另一卡池的抽卡尚未确认，请先同步图鉴')
  const id = pending?.body.operationId || enqueue('state', { type: 'draw', pool })
  let receipt
  try {
    receipt = (await flushOperations()).get(id)
  } catch (error) {
    // An unrelated rejected operation must not hide an already charged draw.
    if (confirmedDraw?.id !== id) throw error
    receipt = confirmedDraw.receipt
  }
  checkSession(version)
  const card = TAROT_CARDS.find(c => c.id === receipt?.cardId)
  if (!card) throw Error('抽卡结果尚未确认，请同步图鉴')
  return { card, isNew: receipt.isNew }
}
