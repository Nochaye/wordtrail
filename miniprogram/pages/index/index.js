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
    syncMode: '本地示例',
    boardStatus: '加载中',
    wordsReady: true,
    marking: false,
    yellowStars: 12,
    rainbowStars: 3,
    wrongWords: OFFLINE_WRONG_SEEDS,
    leaderboard: []
  },

  onLoad() {
    this.online = state => {
      if (state.isConnected) this.handleRefresh()
      else {
        this.refresh = (this.refresh || 0) + 1
        this.setData({ boardStatus: '网络已断开', syncMode: api.currentUser() ? '离线，等待重连' : '本地示例' })
      }
    }
    wx.onNetworkStatusChange?.(this.online)
    return api.currentUser() ? this.loadAccount() : this.handleRefresh()
  },

  onUnload() {
    this.unloaded = true
    this.refresh = (this.refresh || 0) + 1
    wx.offNetworkStatusChange?.(this.online)
  },

  handleQuickLogin() {
    if (api.currentUser()) {
      api.logout()
      this.showGuest()
      this.handleRefresh()
    } else {
      this.setData({ showLogin: !this.data.showLogin })
    }
  },

  showGuest() {
    this.refresh = (this.refresh || 0) + 1
    this.setData({
      nickname: '访客', signedIn: false, syncMode: '本地示例', wordsReady: true, marking: false,
      boardStatus: this.data.boardStatus === '加载中' ? '请刷新榜单' : this.data.boardStatus,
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
      if (this.unloaded) return
      this.setData({ showLogin: false })
      await this.loadAccount()
    } catch (err) {
      if (this.unloaded) return
      this.showGuest()
      wx.showToast({ title: err.message || '登录失败', icon: 'none' })
    } finally {
      if (!this.unloaded) this.setData({ busy: false })
    }
  },

  async loadAccount() {
    const user = api.currentUser()
    if (!user) return this.showGuest()
    this.setData({
      signedIn: true, nickname: user.nickname || user.username, wrongWords: [],
      yellowStars: '—', rainbowStars: '—', wordsReady: false, syncMode: '同步中'
    })
    return this.handleRefresh()
  },

  async refreshBoard(version) {
    try {
      const res = await api.fetchLeaderboard()
      const entries = Array.isArray(res) ? res : res?.entries
      if (!Array.isArray(entries)) throw Error('榜单响应无效')
      if (version === this.refresh) this.setData({
        leaderboard: entries.slice(0, 10), boardStatus: entries.length ? '' : '暂无上榜记录'
      })
    } catch {
      if (version === this.refresh) this.setData({ boardStatus: '刷新失败，请重试' })
    }
  },

  async handleRefresh() {
    if (this.data.signedIn && !api.currentUser()) this.showGuest()
    const version = this.refresh = (this.refresh || 0) + 1
    this.setData({ boardStatus: '加载中' })
    const board = this.refreshBoard(version)
    if (!api.currentUser()) return board
    this.setData({ syncMode: '同步中' })
    try {
      await api.retryMastery()
      if (version !== this.refresh) return board
      // Wait for both responses so a late 401 also clears the visible account.
      const both = await Promise.all([api.fetchSyncState(), api.fetchWrongWords()].map(request =>
        request.then(value => ({ value }), error => ({ error }))))
      const failure = both.find(result => 'error' in result)
      if (failure) throw failure.error
      const [state, res] = both.map(result => result.value)
      if (version !== this.refresh) return board
      const list = Array.isArray(res) ? res : res?.items ?? res?.wrongWords
      if (!Array.isArray(list) || ![state?.yellowStars, state?.rainbowStars]
        .every(n => Number.isSafeInteger(n) && n >= 0)) throw Error('同步响应无效')
      const wrongWords = list.filter(i => !i.mastered).map(i => ({
        ...i, book: i.book || [i.bookName, i.unitName].filter(Boolean).join(' · ') || '来源未记录'
      }))
      this.setData({
        yellowStars: state.yellowStars, rainbowStars: state.rainbowStars,
        wrongWords, wordsReady: true, syncMode: '云端已同步'
      })
    } catch (err) {
      if (this.unloaded) return board
      if (!api.currentUser() && this.data.signedIn) this.showGuest()
      else if (version !== this.refresh) return board
      else this.setData({ syncMode: err.status === 409 ? '该词已更新，请刷新' : '同步未确认，请联网刷新' })
    }
    return board
  },

  async handleMasterWord(e) {
    if (this.data.marking) return
    const { sense, word } = e.currentTarget.dataset
    const item = this.data.wrongWords.find(i => sense ? i.wordSenseId === sense : i.word === word)
    if (!item) return
    if (api.currentUser()) {
      if (!item.wordSenseId) return
      const version = this.refresh = (this.refresh || 0) + 1
      this.setData({
        marking: true, boardStatus: this.data.boardStatus === '加载中' ? '请刷新榜单' : this.data.boardStatus
      })
      try {
        await api.masterWrongWord(item)
        if (version !== this.refresh) return
        this.handleRefresh()
      } catch (error) {
        if (this.unloaded) return
        if (!api.currentUser() && this.data.signedIn) this.showGuest()
        else if (version !== this.refresh) return
        else this.setData({ syncMode: error.status === 409 ? '该词已更新，请刷新' : '同步未确认，请联网刷新' })
        return
      } finally {
        if (!this.unloaded) this.setData({ marking: false })
      }
    } else {
      this.setData({ wrongWords: this.data.wrongWords.filter(i => i !== item) })
    }
    wx.showToast({ title: '已掌握 ' + word, icon: 'success' })
  }
})
