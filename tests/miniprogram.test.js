import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadMini() {
  const requests = []
  const storage = new Map()
  const wx = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    request: options => requests.push(options),
    showToast() {}
  }
  const module = { exports: {} }
  const source = file => readFileSync(new URL('../miniprogram/' + file, import.meta.url), 'utf8')
  vm.runInNewContext(source('utils/request.js'), { wx, module })
  let page
  vm.runInNewContext(source('pages/index/index.js'), {
    wx, require: () => module.exports,
    Page(config) {
      page = config
      page.setData = patch => Object.assign(page.data, patch)
    }
  })
  return { api: module.exports, requests, page }
}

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
