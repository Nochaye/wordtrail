const API_BASE = 'http://127.0.0.1:8088'
const TOKEN_KEY = 'wordtrail_wx_token_v1'

function unwrap(json) {
  if (json && typeof json === 'object' && json.data !== undefined && json.data !== null) {
    return json.data
  }
  return json
}

function request(path, method = 'GET', data = undefined) {
  const token = wx.getStorageSync(TOKEN_KEY) || ''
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
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(unwrap(res.data))
        } else {
          reject(new Error((res.data && (res.data.error || res.data.message)) || `HTTP ${res.statusCode}`))
        }
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

function loginMiniProgram(username = 'xiaoman', password = '123456') {
  return request('/api/auth/login', 'POST', {
    username,
    password,
    nickname: '小满同学（小程序端）',
    gradeLabel: '一年级（2）班',
    platform: 'MINIPROGRAM'
  }).then(payload => {
    const token = payload.token || payload.accessToken || ''
    if (token) wx.setStorageSync(TOKEN_KEY, token)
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

function masterWrongWord(word) {
  return request('/api/wrong-words/master', 'POST', {
    word,
    mastered: true,
    platform: 'MINIPROGRAM'
  })
}

function fetchLeaderboard() {
  return request('/api/leaderboard', 'GET')
}

module.exports = {
  API_BASE,
  loginMiniProgram,
  fetchSyncState,
  pushSyncState,
  fetchWrongWords,
  masterWrongWord,
  fetchLeaderboard
}
