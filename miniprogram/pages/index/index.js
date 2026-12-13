const api = require('../../utils/request.js')

const OFFLINE_WRONG_SEEDS = [
  { word: 'pencil', zh: '铅笔', book: '新起点一年级上册 · Unit 1', wrongCount: 3 },
  { word: 'ruler', zh: '尺子', book: '新起点一年级上册 · Unit 1', wrongCount: 2 },
  { word: 'book', zh: '书', book: '新起点一年级上册 · Unit 1', wrongCount: 2 },
  { word: 'dog', zh: '狗', book: '新起点一年级上册 · Unit 3', wrongCount: 2 },
  { word: 'apple', zh: '苹果', book: '新起点一年级上册 · Unit 5', wrongCount: 1 }
]

const OFFLINE_RANK = [
  { id: 'wx-1', name: '小满', unitLabel: '一上 U1', score: 100, maxScore: 100, platform: 'WEB' },
  { id: 'wx-2', name: '乐乐', unitLabel: '二上 U2', score: 90, maxScore: 100, platform: 'ANDROID' },
  { id: 'wx-3', name: '团子', unitLabel: '一上 U3', score: 80, maxScore: 80, platform: 'MINIPROGRAM' }
]

Page({
  data: {
    nickname: '小满同学',
    syncMode: '待连接云端',
    yellowStars: 12,
    rainbowStars: 3,
    wrongWords: OFFLINE_WRONG_SEEDS,
    leaderboard: OFFLINE_RANK
  },

  onLoad() {
    this.handleRefresh()
  },

  handleQuickLogin() {
    wx.showLoading({ title: 'JWT 登录同步中' })
    api
      .loginMiniProgram('xiaoman', '123456')
      .then(res => {
        const user = res.user || {}
        this.setData({
          nickname: user.nickname || '小满同学',
          syncMode: 'Spring Boot 云端在线'
        })
        return api.fetchSyncState()
      })
      .then(state => {
        const s = (state && state.state) || state || {}
        this.setData({
          yellowStars: Number(s.yellowStars) || this.data.yellowStars,
          rainbowStars: Number(s.rainbowStars) || this.data.rainbowStars
        })
        this.handleRefresh()
        wx.showToast({ title: '三端同步成功', icon: 'success' })
      })
      .catch(() => {
        this.setData({ syncMode: '离线缓存兜底模式' })
        wx.showToast({ title: '已切换本地兜底', icon: 'none' })
      })
      .finally(() => wx.hideLoading())
  },

  handleRefresh() {
    api
      .fetchWrongWords()
      .then(res => {
        const list = Array.isArray(res) ? res : res.items || res.wrongWords || []
        if (list.length) {
          const normalized = list
            .filter(i => !i.mastered)
            .map(i => ({
              ...i,
              book: i.book || [i.bookName, i.unitName].filter(Boolean).join(' · ') || '新起点一年级上册'
            }))
          this.setData({
            wrongWords: normalized,
            syncMode: 'Spring Boot 云端在线'
          })
        }
      })
      .catch(() => {})

    api
      .fetchLeaderboard()
      .then(res => {
        const entries = Array.isArray(res) ? res : res.entries || []
        if (entries.length) {
          this.setData({ leaderboard: entries.slice(0, 10) })
        }
      })
      .catch(() => {})
  },

  handleMasterWord(e) {
    const word = e.currentTarget.dataset.word
    if (!word) return
    const remain = this.data.wrongWords.filter(item => item.word !== word)
    this.setData({ wrongWords: remain })
    api.masterWrongWord(word).catch(() => {})
    wx.showToast({ title: `已掌握 ${word}`, icon: 'success' })
  }
})
