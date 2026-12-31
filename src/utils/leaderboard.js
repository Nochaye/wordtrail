import { toRef } from 'vue'
import { PRESET_AVATARS, avatarFor } from '../data/avatars.js'
export { PRESET_AVATARS }
export { formatUnitShortLabel } from './unitLabel.js'
import { apiFetch, scopedStore } from './session.js'

const MAX_LOCAL_ENTRIES = 200


/** 检测当前运行端：ANDROID | WEB */
export function detectRuntimePlatform() {
  if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.()) {
    return 'ANDROID'
  }
  return 'WEB'
}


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



/** 格式化为简洁日期：2026.11.30 */
export function formatRankDate(ts) {
  const d = new Date(ts || Date.now())
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}.${m}.${day}`
}

const rankStore = scopedStore('ranks', saved => ({
  entries: sortRankEntries(Array.isArray(saved?.entries) ? saved.entries
    .filter(e => !e.id?.startsWith('demo-local-')).map(e => ({ ...e, avatar: avatarFor(e.avatar).image })) : [])
}))
export const localRankEntries = toRef(rankStore, 'entries')
export const playerProfile = scopedStore('profile', saved => ({
  name: typeof saved?.name === 'string' ? saved.name : '',
  avatar: avatarFor(saved?.avatar).image
}))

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
    avatar: avatarFor(avatar).image,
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

function fromCloud(entry) {
  return { ...entry, avatar: avatarFor(entry.avatarId || entry.avatar).image, createdAt: Date.parse(entry.createdAt) }
}

export async function fetchCloudLeaderboard() {
  const data = await apiFetch('/api/leaderboard', { method: 'GET' }, 8000, { anonymous: true })
  return data.entries.map(fromCloud)
}

export async function submitCloudEntry({ name, avatar, roundId }) {
  if (!roundId) throw Error('仅登录后开始的云端练习可上榜')
  const cleanName = String(name || '').trim().slice(0, 12)
  const asset = avatarFor(avatar)
  const data = await apiFetch('/api/leaderboard', {
    method: 'POST', body: JSON.stringify({ name: cleanName, avatarId: asset.id, roundId })
  })
  savePlayerProfile(cleanName, asset.image)
  return { entry: fromCloud(data.entry), entries: data.entries.map(fromCloud) }
}
