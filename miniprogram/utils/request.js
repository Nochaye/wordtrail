// Capture the configured origin once per app launch, together with its storage partition.
const API_BASE = (getApp().globalData.apiBaseUrl || '').trim().replace(/\/+$/, '')
const trusted = /^(https:\/\/[a-z0-9.-]+|http:\/\/(localhost|127\.0\.0\.1))(:\d{1,5})?$/i.test(API_BASE)
const SESSION_KEY = 'wordtrail_wx_session_v2:' + API_BASE
let generation = 0

function currentUser() {
  const session = trusted && wx.getStorageSync(SESSION_KEY)
  return session && session.token && session.user || null
}

function logout() {
  generation++
  wx.removeStorageSync(SESSION_KEY)
}

function unwrap(json) {
  if (json && typeof json === 'object' && json.data !== undefined && json.data !== null) {
    return json.data
  }
  return json
}

function request(path, method = 'GET', data = undefined) {
  const version = generation
  if (!trusted) return Promise.reject(new Error('请配置 HTTPS 服务地址'))
  const personal = path !== '/api/auth/login' && path !== '/api/leaderboard'
  const token = personal && (wx.getStorageSync(SESSION_KEY) || {}).token
  if (personal && !token) return Promise.reject(new Error('请先登录'))
  const header = { 'Content-Type': 'application/json' }
  if (token) header.Authorization = `Bearer ${token}`

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${API_BASE}${path}`,
      method,
      data,
      header,
      timeout: 5500,
      success(res) {
        if (version !== generation) return reject(new Error('会话已切换'))
        if (personal && res.statusCode === 401) logout()
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(unwrap(res.data))
        } else {
          reject(Object.assign(new Error((res.data && (res.data.error || res.data.message)) || `HTTP ${res.statusCode}`), { status: res.statusCode }))
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

function loginMiniProgram(username, password) {
  logout()
  const version = generation
  return request('/api/auth/login', 'POST', { username, password, platform: 'MINIPROGRAM' })
    .then(payload => {
      if (version !== generation || !payload || typeof payload.token !== 'string' ||
          !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(payload.token) || !payload.user ||
          !Number.isSafeInteger(payload.user.id) || payload.user.id <= 0 || !payload.user.username) {
        throw new Error('登录响应无效')
      }
      wx.setStorageSync(SESSION_KEY, { token: payload.token, user: payload.user })
      return payload
    })
}

function fetchSyncState() {
  return request('/api/sync/state', 'GET')
}

function pushSyncState(state) {
  return request('/api/sync/state', 'POST', {
    ...state,
    platform: 'MINIPROGRAM'
  })
}

function fetchWrongWords() {
  return request('/api/wrong-words', 'GET')
}

let flushing
function queueKey() {
  const user = currentUser()
  if (!user) throw new Error('请先登录')
  return SESSION_KEY + ':master:' + JSON.stringify([user.id, user.username])
}

async function retryMastery() {
  const version = generation
  const key = queueKey()
  if (flushing && flushing.version === version) {
    await flushing.task
    if (version !== generation) throw new Error('会话已切换')
    if ((wx.getStorageSync(key) || []).length) return retryMastery()
    return
  }
  const task = (async () => {
    let op
    while ((op = (wx.getStorageSync(key) || [])[0])) {
      try {
        const response = await request('/api/wrong-words/master', 'POST', op)
        if (response?.success !== true) throw new Error('未确认掌握状态')
      } catch (err) {
        if (version === generation && [400,404,409].includes(err.status)) {
          wx.setStorageSync(key, wx.getStorageSync(key).slice(1))
        }
        throw err
      }
      if (version !== generation) throw new Error('会话已切换')
      wx.setStorageSync(key, wx.getStorageSync(key).slice(1))
    }
  })()
  flushing = { version, task }
  try { await task } finally { if (flushing?.task === task) flushing = null }
}

function masterWrongWord(item) {
  const key = queueKey()
  const pending = wx.getStorageSync(key) || []
  if (!pending.some(op => op.wordSenseId === item.wordSenseId)) {
    wx.setStorageSync(key, pending.concat({
      operationId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      wordSenseId: item.wordSenseId, expectedCount: item.wrongCount
    }))
  }
  return retryMastery()
}

function fetchLeaderboard() {
  return request('/api/leaderboard', 'GET')
}

module.exports = {
  API_BASE,
  currentUser,
  logout,
  loginMiniProgram,
  fetchSyncState,
  pushSyncState,
  fetchWrongWords,
  masterWrongWord,
  retryMastery,
  fetchLeaderboard
}
