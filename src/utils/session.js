import { reactive, readonly, ref, watch } from 'vue'

const AUTH_KEY = 'wordtrail_auth_v2'
const SERVER_KEY = 'wordtrail_server_origin_v1'
const env = import.meta.env || {}
const native = typeof window !== 'undefined' &&
  (window.Capacitor?.isNativePlatform?.() || window.location.protocol === 'file:')
const site = typeof window === 'undefined' ? 'http://localhost' : window.location.origin
const loopback = ['localhost', '127.0.0.1', '[::1]']
const allowed = new Set([site])
for (const value of [env.VITE_API_ORIGIN, ...(env.VITE_ALLOWED_API_ORIGINS || '').split(',')]) {
  if (!value?.trim()) continue
  try {
    const url = new URL(value.trim())
    if (url.protocol === 'https:' && !url.username && !url.password &&
        url.pathname === '/' && !url.search && !url.hash) allowed.add(url.origin)
  } catch { /* Ignore invalid entries without blocking local practice. */ }
}

function normalizeOrigin(value) {
  if (!value?.trim()) return ''
  let url
  try { url = new URL(value.trim()) } catch { throw new Error('服务器地址无效') }
  const local = loopback.includes(url.hostname)
  const development = local && !env.PROD
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      !(url.protocol === 'https:' || (development && url.protocol === 'http:')) ||
      !(allowed.has(url.origin) || development)) {
    throw new Error('请使用已配置的可信 HTTPS 服务器地址')
  }
  return url.origin
}

function readOrigin() {
  try { return normalizeOrigin(localStorage.getItem(SERVER_KEY)) } catch { return '' }
}

const config = reactive({ customOrigin: readOrigin() })
export const serverConfig = readonly(config)
function origin() {
  if (config.customOrigin) return config.customOrigin
  if (!native) return site
  try {
    return normalizeOrigin(env.VITE_API_ORIGIN || (env.PROD ? '' : 'http://127.0.0.1:8088'))
  } catch { return '' }
}

export function buildApiUrl(path) {
  const target = origin()
  if (!target) throw new Error('请先配置可信云端服务器')
  if (env.PROD && target.startsWith('http:') && !loopback.includes(new URL(target).hostname)) {
    throw new Error('云端连接需要 HTTPS')
  }
  return !native && !config.customOrigin ? path : target + path
}

export function getActiveServerDisplay() {
  return config.customOrigin || (native ? origin() || '未配置' : '当前站点同源 (/api)')
}

function guest() {
  return { token: '', user: null, mode: 'offline', lastSyncAt: 0, backendOnline: false }
}

// Structural checks only. The resource server authenticates the signature and current identity.
export function validSession({ token, user } = {}) {
  if (typeof token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) ||
      !Number.isSafeInteger(user?.id) || user.id < 1 || typeof user.username !== 'string' ||
      !user.username.trim() || !['STUDENT','TEACHER','ADMIN'].includes(user.role)) return false
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), c => c.charCodeAt(0))))
    return claims.iss === 'wordtrail' && claims.uid === user.id && claims.sub === user.username &&
      typeof claims.exp === 'number' && claims.exp * 1000 > Date.now()
  } catch { return false }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH_KEY))
    if (saved && saved.origin === origin() && validSession(saved)) {
      return { ...guest(), user: saved.user, token: saved.token, mode: 'cloud', lastSyncAt: saved.lastSyncAt || 0 }
    }
    localStorage.removeItem(AUTH_KEY)
  } catch { /* 本地存储不可用时只维持内存会话 */ }
  return guest()
}

export const authState = reactive(restore())
const scope = ref(scopeName())
export const sessionVersion = ref(0)
const pending = new Set()

function scopeName() {
  return JSON.stringify([origin(), authState.user?.id ?? 'guest', authState.user?.username ?? ''])
}

export function persistAuth() {
  try {
    const { token, user, lastSyncAt } = authState
    if (user) localStorage.setItem(AUTH_KEY, JSON.stringify({ origin: origin(), token, user, lastSyncAt }))
    else localStorage.removeItem(AUTH_KEY)
  } catch { /* 支持隐私模式 */ }
}

function switchSession(next, customOrigin = config.customOrigin) {
  sessionVersion.value++
  for (const controller of pending) controller.abort()
  pending.clear()
  // Disable automatic writes while each store loads its new partition.
  Object.assign(authState, guest())
  config.customOrigin = customOrigin
  authState.user = next.user
  scope.value = scopeName()
  Object.assign(authState, next)
}

export function activateSession({ token, user }) {
  switchSession({ ...guest(), user, token, mode: 'cloud', backendOnline: true })
  persistAuth()
}

export function logoutCloud() {
  switchSession(guest())
  persistAuth()
}

export function setServerOrigin(value) {
  const clean = normalizeOrigin(value)
  if (clean !== config.customOrigin) {
    switchSession(guest(), clean)
    persistAuth()
    try {
      if (clean) localStorage.setItem(SERVER_KEY, clean)
      else localStorage.removeItem(SERVER_KEY)
    } catch { /* 支持隐私模式 */ }
  }
  return clean
}

if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', event => {
    if (event.key === SERVER_KEY || event.key === null ||
        (event.key === AUTH_KEY && authState.user && restore().token !== authState.token)) {
      switchSession(guest(), readOrigin())
    }
  })
}

// Keep existing Vue object references stable. Never import v1 data of unknown ownership.
export function scopedStore(name, initialize) {
  const key = () => 'wordtrail_v2:' + name + ':' + scope.value
  function load() {
    let saved
    try { saved = JSON.parse(localStorage.getItem(key())) } catch { /* 使用默认值 */ }
    return initialize(saved, !authState.user)
  }
  const state = reactive(load())
  let loading = false
  watch(scope, () => {
    loading = true
    try { Object.assign(state, load()) } finally { loading = false }
  }, { flush: 'sync' })
  watch(state, value => {
    if (loading) return
    try { localStorage.setItem(key(), JSON.stringify(value)) } catch { /* 支持隐私模式 */ }
  }, { deep: true, flush: 'sync' })
  return state
}

export function checkSession(version) {
  if (version !== sessionVersion.value) throw new Error('登录会话已切换')
}

export async function apiFetch(path, options = {}, timeoutMs = 5500, { anonymous = false, csv = false } = {}) {
  const version = sessionVersion.value
  const headers = { 'Content-Type': 'application/json' }
  if (!anonymous) {
    if (!authState.user) throw new Error('请先登录云端账号')
    if (!validSession(authState)) {
      logoutCloud()
      throw new Error('登录已过期，请重新登录')
    }
    headers.Authorization = 'Bearer ' + authState.token
  }
  const url = buildApiUrl(path)
  const controller = new AbortController()
  pending.add(controller)
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...options, headers, signal: controller.signal, redirect: 'error' })
    checkSession(version)
    if (!response.ok) {
      const body = await response.json().catch(() => ({}))
      checkSession(version)
      const message = response.status >= 500 ? '云端服务异常，请稍后重试' :
        body?.error || (response.status === 401 ? '请重新登录' : '请求失败 (' + response.status + ')')
      throw Object.assign(new Error(message), { status: response.status })
    }
    const body = csv ? await response.blob() : await response.json().catch(() => null)
    checkSession(version)
    if (!body || typeof body !== 'object') throw new Error('云端响应格式无效')
    authState.backendOnline = true
    return body.data ?? body
  } catch (err) {
    checkSession(version)
    if (!anonymous && err.status === 401) logoutCloud()
    if (err.name === 'AbortError' || err instanceof TypeError) {
      authState.backendOnline = false
      throw new Error('无法连接云端，可关闭窗口继续本地练习')
    }
    throw err
  } finally {
    clearTimeout(timer)
    pending.delete(controller)
  }
}
