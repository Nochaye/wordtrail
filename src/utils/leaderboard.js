import { toRef } from 'vue'
import { PRESET_AVATARS, avatarFor } from '../data/avatars.js'
export { PRESET_AVATARS }
export { formatUnitShortLabel } from './unitLabel.js'
import { detectCurrentPlatform } from './platform.js'
import { apiFetch, scopedStore, checkSession, sessionVersion } from './session.js'

const MAX_LOCAL_ENTRIES = 200


export { detectCurrentPlatform as detectRuntimePlatform }
export const RANK_NAME_LIMIT = 16

function rankName(value) {
  const name = String(value ?? '').trim()
  if (name.length > RANK_NAME_LIMIT) throw Error('名字最多 ' + RANK_NAME_LIMIT + ' 个字符')
  return name
}

function rankTime(value) {
  const timestamp = typeof value === 'number' ? value : Date.parse(value)
  return Number.isFinite(new Date(timestamp).getTime()) ? timestamp : null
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
    // Equal instants keep the server's id-descending order (or newest insertion locally).
    return (rankTime(b.createdAt) ?? -Infinity) - (rankTime(a.createdAt) ?? -Infinity) || 0
  })
}



/** 格式化为简洁日期：2026.11.30 */
export function formatRankDate(ts) {
  const time = rankTime(ts)
  if (time === null) return '—'
  const d = new Date(time)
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
  playerProfile.name = rankName(name)
  if (avatar) playerProfile.avatar = avatar
}

/** 写入一条本地排行榜记录 */
export function addLocalEntry({ name, avatar, unitLabel, fullContext, difficulty, score, maxScore }) {
  const cleanName = rankName(name)
  const entry = {
    platform: detectCurrentPlatform(),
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
  if (!entry || typeof entry.id !== 'string' || !Number.isFinite(entry.score)) throw Error('榜单响应无效')
  return { ...entry, avatar: avatarFor(entry.avatarId || entry.avatar).image, createdAt: rankTime(entry.createdAt) }
}

function cloudEntries(data) {
  const rows = Array.isArray(data) ? data : data?.entries
  if (!Array.isArray(rows)) throw Error('榜单响应无效')
  return sortRankEntries(rows.map(fromCloud))
}

export async function fetchCloudLeaderboard() {
  const data = await apiFetch('/api/leaderboard', { method: 'GET' }, 8000, { anonymous: true })
  return cloudEntries(data)
}

export async function submitCloudEntry({ name, avatar, roundId }) {
  if (!roundId) throw Error('仅登录后开始的云端练习可上榜')
  const cleanName = rankName(name)
  const version = sessionVersion.value
  const asset = avatarFor(avatar)
  const data = await apiFetch('/api/leaderboard', {
    method: 'POST', body: JSON.stringify({ name: cleanName, avatarId: asset.id, roundId })
  })
  checkSession(version)
  const entry = fromCloud(data.entry)
  const entries = cloudEntries(data)
  savePlayerProfile(entry.name, entry.avatar)
  return { entry, entries }
}
