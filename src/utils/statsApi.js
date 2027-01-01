import { computed } from 'vue'
import { apiFetch, authState, checkSession, sessionVersion } from './session.js'
import { wrongWordsStore } from './studySync.js'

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
