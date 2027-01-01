import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadMini } from './miniHarness.js'

const success = { statusCode: 200, data: { token: 'header.payload.signature', user: { username: 'student', id: 1 } } }

test('mini guest only loads the public leaderboard and cannot write to private endpoints', async () => {
  const { api, requests, page } = loadMini()
  page.onLoad()
  page.handleMasterWord({ currentTarget: { dataset: { word: 'book' } } })
  await assert.rejects(api.pushSyncState({ yellowStars: 3 }), /登录/)
  assert.deepEqual(requests.map(r => r.url), [api.API_BASE + '/api/leaderboard'])
})

test('mini sign-in is explicit, does not reuse credentials, and expires on 401', async () => {
  const { api, requests } = loadMini()
  const login = api.loginMiniProgram('student', 'example')
  requests[0].success(success)
  await login
  const state = api.fetchSyncState()
  assert.equal(requests[1].header.Authorization, 'Bearer ' + success.data.token)
  requests[1].success({ statusCode: 401 })
  await assert.rejects(state)
  assert.equal(api.currentUser(), null)
  const retry = api.loginMiniProgram('bad', 'example')
  assert.equal(requests[2].header.Authorization, undefined)
  requests[2].success({ statusCode: 200, data: {} })
  await assert.rejects(retry, /登录响应无效/)
  assert.equal(api.currentUser(), null)
})

test('mini logout discards a delayed response from the previous session', async () => {
  const { api, requests } = loadMini()
  const login = api.loginMiniProgram('student', 'example')
  requests[0].success(success)
  await login
  const delayed = api.fetchWrongWords()
  api.logout()
  requests[1].success({ statusCode: 200, data: { items: [{ word: 'old' }] } })
  await assert.rejects(delayed, /切换/)
  assert.equal(api.currentUser(), null)
})

test('mini retries the exact mastery event after reconnect; a newer error is not cleared', async () => {
  const {api, requests} = loadMini()
  const login = api.loginMiniProgram('student','example')
  requests[0].success(success)
  await login
  const first = api.masterWrongWord({ wordSenseId:'orange|橙色',wrongCount:2 })
  requests[1].fail(new Error('offline'))
  await assert.rejects(first)
  const next = api.retryMastery()
  assert.equal(requests[1].data.operationId,requests[2].data.operationId)
  assert.equal(requests[2].data.wordSenseId,'orange|橙色')
  assert.equal(requests[2].data.expectedCount,2)
  requests[2].success({statusCode:409})
  await assert.rejects(next)
  await api.retryMastery()
  assert.equal(requests.length,3)
})

const tick = () => new Promise(resolve => setImmediate(resolve))
const reply = (r, data) => r.success({ statusCode: 200, data })
const sample = { word: 'book', zh: '书', wordSenseId: 'book|书', wrongCount: 2 }
async function signedMini(origin) {
  const client = loadMini(origin)
  const login = client.api.loginMiniProgram('student', 'example')
  client.requests.shift().success(success)
  await login
  return client
}
async function refresh(client, stars, items, entries = []) {
  await tick()
  for (const r of client.requests.splice(0)) {
    if (r.url.endsWith('/state')) reply(r, { yellowStars: stars, rainbowStars: stars })
    else if (r.url.endsWith('/wrong-words')) reply(r, { items })
    else if (r.url.endsWith('/leaderboard')) reply(r, { entries })
    else assert.fail(r.url)
  }
  await tick()
}

test('mini uses the configured origin for requests and credentials, rejecting remote plaintext', async () => {
  const { page, requests, storage } = await signedMini('https://study.example.org/')
  page.onLoad()
  await tick()
  assert.equal(requests.length, 3)
  assert.ok(requests.every(r => r.url.startsWith('https://study.example.org/api/')))
  assert.ok([...storage.keys()].every(k => k.endsWith(':https://study.example.org')))
  assert.equal(requests.find(r => r.url.endsWith('/leaderboard')).header.Authorization, undefined)
  const invalid = loadMini('http://study.example.org')
  await assert.rejects(invalid.api.loginMiniProgram('student', 'example'), /HTTPS/)
  assert.equal(invalid.requests.length, 0)
})

test('mini reconnect refreshes balances, wrong words and board including real zero and empty results', async () => {
  const client = await signedMini()
  const { page, wx } = client
  const initial = page.onLoad()
  assert.equal(page.data.yellowStars, '—')
  await refresh(client, 4, [sample], [{ id: '1' }])
  await initial
  assert.equal(page.data.yellowStars, 4)
  assert.equal(page.data.wrongWords.length, 1)
  assert.equal(page.data.leaderboard.length, 1)
  wx.network({ isConnected: false })
  assert.match(page.data.syncMode, /离线/)
  wx.network({ isConnected: true })
  await refresh(client, 0, [])
  assert.deepEqual([page.data.yellowStars, page.data.rainbowStars, page.data.wrongWords.length, page.data.leaderboard.length], [0,0,0,0])
  assert.equal(page.data.syncMode, '云端已同步')
  assert.match(page.data.boardStatus, /暂无/)
})

test('mini keeps the last confirmed state on malformed data, failed mastery, logout and late responses', async () => {
  const client = await signedMini()
  const { page, requests } = client
  page.onLoad()
  await refresh(client, 3, [sample])
  page.handleRefresh()
  await tick()
  for (const r of requests.splice(0)) reply(r, {})
  await tick()
  assert.equal(page.data.yellowStars, 3)
  assert.match(page.data.syncMode, /未确认/)
  assert.match(page.data.boardStatus, /失败/)
  const master = page.handleMasterWord({ currentTarget:{ dataset:{ sense: sample.wordSenseId } } })
  requests.shift().fail(new Error('offline'))
  await master
  assert.equal(page.data.wrongWords.length, 1)
  page.handleRefresh()
  const board = requests.shift()
  const retry = requests.shift()
  page.handleQuickLogin()
  reply(retry, { success:true })
  reply(board, { entries: [{ id:'old' }] })
  await tick()
  assert.equal(page.data.signedIn, false)
  assert.equal(page.data.syncMode, '本地示例')
  assert.equal(page.data.leaderboard.length, 0)
})

test('mini gives priority to newer refreshes, and ignores results after unload', async () => {
  const client = await signedMini()
  client.page.onLoad()
  await tick()
  const delayed = client.requests.splice(0)
  client.page.handleRefresh()
  await refresh(client, 7, [])
  client.requests.push(...delayed)
  await refresh(client, 2, [sample])
  assert.equal(client.page.data.yellowStars, 7)
  client.page.handleRefresh()
  await tick()
  client.page.onUnload()
  await refresh(client, 5, [sample])
  assert.equal(client.page.data.yellowStars, 7)
})

test('mini clears private data when a delayed 401 follows a failed parallel read', async () => {
  const client = await signedMini()
  const { page, requests, api } = client
  page.onLoad()
  await refresh(client, 9, [sample])
  const pending = page.handleRefresh()
  await tick()
  const [board, state, words] = requests.splice(0)
  reply(board, { entries: [] })
  state.fail(new Error('network unavailable'))
  await tick()
  words.success({ statusCode: 401 })
  await pending
  assert.equal(api.currentUser(), null)
  assert.equal(page.data.signedIn, false)
  assert.equal(page.data.nickname, '访客')
  assert.equal(page.data.syncMode, '本地示例')
})
