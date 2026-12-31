const api = require('../../utils/request.js')

const OFFLINE_WRONG_SEEDS = [
  { word: 'pencil', zh: '铅笔', book: '新起点一年级上册 · Unit 1', wrongCount: 3 },
  { word: 'ruler', zh: '尺子', book: '新起点一年级上册 · Unit 1', wrongCount: 2 },
  { word: 'book', zh: '书', book: '新起点一年级上册 · Unit 1', wrongCount: 2 },
  { word: 'dog', zh: '狗', book: '新起点一年级上册 · Unit 3', wrongCount: 2 },
  { word: 'apple', zh: '苹果', book: '新起点一年级上册 · Unit 5', wrongCount: 1 }
].map(item => ({ ...item, wordSenseId: item.word + '|' + item.zh }))

Page({
  data: {
    nickname: '访客',
    signedIn: false,
    showLogin: false,
    busy: false,
    syncMode: '待连接云端',
    yellowStars: 12,
    rainbowStars: 3,
    wrongWords: OFFLINE_WRONG_SEEDS,
    leaderboard: []
  },

  onLoad() {
    this.online = state => {
      if (state.isConnected && api.currentUser()) this.handleRefresh()
    }
    wx.onNetworkStatusChange?.(this.online)
    if (api.currentUser()) this.loadAccount()
    else this.handleRefresh()
  },

  onUnload() {
    wx.offNetworkStatusChange?.(this.online)
  },

  handleQuickLogin() {
    if (api.currentUser()) {
      api.logout()
      this.showGuest()
    } else {
      this.setData({ showLogin: !this.data.showLogin })
    }
  },

  showGuest() {
    this.setData({
      nickname: '访客', signedIn: false, syncMode: '本地练习',
      yellowStars: 12, rainbowStars: 3, wrongWords: OFFLINE_WRONG_SEEDS
    })
  },

  async submitLogin(e) {
    const { username, password } = e.detail.value
    if (!username.trim() || !password.trim()) {
      wx.showToast({ title: '请输入账号和密码', icon: 'none' })
      return
    }
    this.setData({ busy: true })
    try {
      await api.loginMiniProgram(username.trim(), password)
      this.setData({ showLogin: false })
      await this.loadAccount()
    } catch (err) {
      this.showGuest()
      wx.showToast({ title: err.message || '登录失败', icon: 'none' })
    } finally {
      this.setData({ busy: false })
    }
  },

  async loadAccount() {
    const user = api.currentUser()
    if (!user) return this.showGuest()
    this.setData({
      signedIn: true, nickname: user.nickname || user.username, wrongWords: [],
      yellowStars: 0, rainbowStars: 0, syncMode: '同步中'
    })
    try {
      const state = await api.fetchSyncState()
      this.setData({
        yellowStars: Number(state.yellowStars) || 0, rainbowStars: Number(state.rainbowStars) || 0,
        syncMode: 'Spring Boot 云端在线'
      })
      this.handleRefresh()
    } catch {
      if (!api.currentUser()) this.showGuest()
      else this.setData({ syncMode: '同步失败' })
    }
  },

  handleRefresh() {
    const refresh = this.refresh = (this.refresh || 0) + 1
    if (api.currentUser()) api.retryMastery()
      .then(() => refresh === this.refresh ? api.fetchWrongWords() : null)
      .then(res => {
        if (!res || refresh !== this.refresh) return
        const list = Array.isArray(res) ? res : res.items || res.wrongWords || []
        if (Array.isArray(list)) {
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
      .catch(() => {
        if (!api.currentUser()) this.showGuest()
        else if (refresh === this.refresh) this.setData({ syncMode: '错词同步失败，请刷新' })
      })

    api
      .fetchLeaderboard()
      .then(res => {
        const entries = Array.isArray(res) ? res : res.entries || []
        if (refresh === this.refresh && Array.isArray(entries)) {
          this.setData({ leaderboard: entries.slice(0, 10) })
        }
      })
      .catch(() => {})
  },

  async handleMasterWord(e) {
    const { sense, word } = e.currentTarget.dataset
    const item = this.data.wrongWords.find(i => sense ? i.wordSenseId === sense : i.word === word)
    if (!item) return
    if (api.currentUser()) {
      if (!item.wordSenseId) return
      this.refresh = (this.refresh || 0) + 1
      try {
        await api.masterWrongWord(item)
        this.handleRefresh()
      } catch (error) {
        if (!api.currentUser()) this.showGuest()
        else this.setData({ syncMode: error.status === 409 ? '该词已更新，请刷新' : '同步未确认，请联网刷新' })
        return
      }
    } else {
      this.setData({ wrongWords: this.data.wrongWords.filter(i => i !== item) })
    }
    wx.showToast({ title: '已掌握 ' + word, icon: 'success' })
  }
})
