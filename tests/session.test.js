import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const storage = new Map()
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key)
}
storage.set('wordtrail_auth_v1', JSON.stringify({ token: 'offline-local-test', user: { username: 'test' } }))
storage.set('wordtrail_rewards_v1', JSON.stringify({ yellowStars: 88 }))
const api = await import('../src/utils/cloudApi.js')
const { rewardStore } = await import('../src/utils/storage.js')
const { playerProfile, addLocalEntry, localRankEntries } = await import('../src/utils/leaderboard.js')
const { authState, loginCloud, logoutCloud, setServerOrigin, wrongWordsStore } = api
const calls = []
const response = (body, status = 200) => new Response(JSON.stringify(body), { status })

function session(username, id = 1) {
  const claims = { iss: 'wordtrail', uid: id, sub: username, exp: Date.now() / 1000 + 600 }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return { token: 'header.' + payload + '.test', user: { id, username, role: 'STUDENT' } }
}

function mockServer(handler) {
  const users = new Map()
  globalThis.fetch = async (url, options) => {
    const path = new URL(url, 'http://localhost').pathname
    const body = options.body && JSON.parse(options.body)
    const call = { path, url, ...options, bodyData: body }
    calls.push(call)
    const override = handler?.(call)
    if (override) return override
    if (path.startsWith('/api/auth/')) return response(session(body.username, body.username === 'bob' ? 2 : 1))
    const key = options.headers.Authorization
    if (!users.has(key)) users.set(key, { revision: 0, items: [] })
    const words = users.get(key)
    if (path === '/api/sync/state') return response({ revision: 0, yellowStars: 0, rainbowStars: 0, collection: {} })
    if (path.endsWith('/batch')) {
      words.revision++
      words.items.push(...body.words)
      return response({ ...words, updated: body.words.length })
    }
    return response(words)
  }
}

async function signIn(username, mode = 'login') {
  await loginCloud({ username, mode, password: ' secret ' })
  await delay(0)
}

beforeEach(() => {
  setServerOrigin('')
  logoutCloud()
  calls.length = 0
  mockServer()
})
afterEach(() => logoutCloud())

test('guest keeps practice on this device and never adopts unscoped v1 accounts', async () => {
  assert.equal(authState.user, null)
  assert.equal(rewardStore.yellowStars, 0)
  await api.recordWrongWords(['visitor'])
  await api.masterWrongWord('visitor')
  assert.equal(wrongWordsStore.items.find(i => i.word === 'visitor').mastered, true)
  await assert.rejects(api.pullCloudWrongWords(), /登录/)
  await assert.rejects(api.syncAll(), /登录/)
  assert.equal(calls.length, 0)
})

test('registration and login have different URLs, preserve whitespace and do not attach an old token', async () => {
  await signIn('alice', 'register')
  await signIn('bob')
  const auth = calls.filter(c => c.path.startsWith('/api/auth/'))
  assert.deepEqual(auth.map(c => c.path), ['/api/auth/register', '/api/auth/login'])
  assert.ok(auth.every(c => !c.headers.Authorization && c.bodyData.password === ' secret '))
  assert.ok(calls.filter(c => c.path === '/api/sync/state').every(c => c.headers.Authorization.startsWith('Bearer ')))
})

test('changing accounts partitions rewards, wrong words, profile and local leaderboard', async () => {
  const guestStars = rewardStore.yellowStars
  await signIn('alice')
  rewardStore.yellowStars = 7
  rewardStore.collection['sun-fox'] = 2
  await api.recordWrongWords(['private'])
  addLocalEntry({ name: 'Alice', score: 10, maxScore: 10 })
  await signIn('bob')
  assert.equal(rewardStore.yellowStars, 0)
  assert.deepEqual(rewardStore.collection, {})
  assert.deepEqual(wrongWordsStore.items, [])
  assert.equal(playerProfile.name, '')
  assert.deepEqual(localRankEntries.value, [])
  await api.syncAll()
  assert.ok(!calls.some(c => c.bodyData?.yellowStars !== undefined))
  mockServer(c => {
    if (c.path === '/api/sync/state') return response({ revision: 1, yellowStars: 7, rainbowStars: 0, collection: { 'sun-fox': 2 } })
    if (c.path === '/api/wrong-words') return response({ revision: 1, items: [{ word: 'private' }] })
  })
  await signIn('alice')
  assert.equal(rewardStore.yellowStars, 7)
  assert.equal(rewardStore.collection['sun-fox'], 2)
  assert.ok(wrongWordsStore.items.some(i => i.word === 'private'))
  assert.equal(playerProfile.name, 'Alice')
  logoutCloud()
  assert.equal(authState.lastSyncAt, 0)
  assert.equal(rewardStore.yellowStars, guestStars)
  assert.ok(!wrongWordsStore.items.some(i => i.word === 'private'))
})

test('raw balance mutations never upload and pending operations are cancelled on account switch', async () => {
  await signIn('bob')
  rewardStore.yellowStars = 10
  await delay(510)
  assert.equal(calls.filter(c => c.path === '/api/sync/state' && c.method === 'POST').length, 0)
  let complete
  mockServer(c => c.path.endsWith('/batch') && new Promise(resolve => { complete = resolve }))
  const request = api.recordWrongWords(['book'])
  assert.equal(calls.at(-1).headers.Authorization, 'Bearer ' + authState.token)
  const signal = calls.at(-1).signal
  logoutCloud()
  await signIn('carol')
  assert.ok(signal.aborted)
  complete(response({ items: [], updated: 1, revision: 10 }))
  await assert.rejects(request, /切换/)
  assert.equal(api.pendingCount.value, 0)
  assert.deepEqual(wrongWordsStore.items, [])
})

test('switching trusted origin clears credentials, even if numeric user ID is the same', async () => {
  await signIn('alice')
  rewardStore.yellowStars = 12
  assert.throws(() => setServerOrigin('http://outside.example'), /可信/)
  assert.throws(() => setServerOrigin('https://outside.example'), /可信/)
  assert.throws(() => setServerOrigin('https://user@localhost:8443'), /可信/)
  assert.throws(() => setServerOrigin('https://localhost:8443/path'), /可信/)
  assert.equal(setServerOrigin('https://LOCALHOST:8443/'), 'https://localhost:8443')
  assert.equal(authState.user, null)
  assert.equal(authState.token, '')
  await api.fetchBackendOverview()
  assert.ok(!calls.at(-1).headers.Authorization)
  assert.equal(calls.at(-1).url, 'https://localhost:8443/api/stats/overview')
  await signIn('alice')
  assert.equal(rewardStore.yellowStars, 0)
  setServerOrigin('')
  await signIn('alice')
  assert.equal(rewardStore.yellowStars, 12)
})

test('stale login and cloud responses cannot contaminate a new account even if abort is ignored', async () => {
  let finishLogin
  mockServer(c => c.path.endsWith('login') && c.bodyData.username === 'slow' &&
    new Promise(resolve => { finishLogin = resolve }))
  const slow = loginCloud({ username: 'slow', password: 'pw' })
  await signIn('bob')
  assert.equal(calls[0].signal.aborted, true)
  finishLogin(response(session('slow')))
  await assert.rejects(slow, /切换/)
  assert.equal(authState.user.username, 'bob')
  const resolvers = []
  mockServer(() => new Promise(resolve => resolvers.push(resolve)))
  const old = [api.pullCloudSync(), api.pullCloudWrongWords()]
  mockServer()
  await signIn('alice')
  const before = rewardStore.yellowStars
  resolvers[0](response({ yellowStars: 1000 }))
  resolvers[1](response({ items: [{ word: 'stale' }] }))
  await Promise.all(old.map(p => assert.rejects(p, /切换/)))
  assert.equal(rewardStore.yellowStars, before)
  assert.ok(!wrongWordsStore.items.some(w => w.word === 'stale'))
})

test('network, server, credentials and protocol failures never fabricate a cloud or offline login', async () => {
  for (const [reply, expected] of [
    [() => { throw new TypeError('network') }, /无法连接/],
    [() => response({ error: 'internal stack' }, 500), /服务异常/],
    [() => response({ error: '密码错误' }, 401), /密码错误/],
    [() => response({ error: '重复注册' }, 409), /重复注册/],
    [() => new Response('<html>'), /格式无效/],
    [() => response({}), /登录响应无效/],
    [() => response({ ...session('alice'), token: 'fake' }), /登录响应无效/],
    [() => response({ ...session('alice'), user: { id: 2, username: 'bob', role: 'STUDENT' } }), /登录响应无效/]
  ]) {
    mockServer(reply)
    await assert.rejects(signIn('alice'), expected)
    assert.equal(authState.user, null)
    assert.equal(authState.token, '')
    assert.equal(storage.get('wordtrail_auth_v2'), undefined)
  }
})

test('server 401 invalidates session and prevents further authenticated writes', async () => {
  await signIn('alice')
  mockServer(() => response({}, 401))
  await assert.rejects(api.pullCloudSync())
  assert.equal(authState.user, null)
  assert.equal(authState.lastSyncAt, 0)
  const count = calls.length
  await assert.rejects(api.syncAll())
  assert.equal(calls.length, count)
})

test('offline operations persist by account, retry using the same ID, remote mastery and empty lists win', async () => {
  await signIn('offline')
  mockServer(() => { throw new TypeError('network') })
  await assert.rejects(api.recordWrongWords([{ word:'orange', zh:'橙色' }, { word:'orange', zh:'橙子' }]))
  const initial = calls.at(-1).bodyData
  const color = wrongWordsStore.items.find(w => w.zh === '橙色')
  await assert.rejects(api.masterWrongWord(color))
  assert.equal(api.pendingCount.value, 2)
  assert.equal(wrongWordsStore.items.filter(w => w.mastered).length, 1)
  logoutCloud()
  assert.equal(api.pendingCount.value, 0)
  const seen = []
  let revision = 0
  let items = []
  mockServer(c => {
    if (c.path.endsWith('/batch')) {
      seen.push(c.bodyData.operationId)
      items = c.bodyData.words.map(w => ({...w, lastWrongAt:'2026-12-01T00:00:00Z'}))
      return response({ items, updated:2, revision: ++revision })
    }
    if (c.path.endsWith('/master')) {
      assert.equal(c.bodyData.wordSenseId, 'orange|橙色')
      items[0].mastered = true
      return response({ items, success:true, revision: ++revision })
    }
    if (c.path === '/api/wrong-words') return response({ items, revision })
  })
  await signIn('offline')
  assert.deepEqual(seen, [initial.operationId])
  assert.equal(api.pendingCount.value, 0)
  assert.equal(wrongWordsStore.items.find(w => w.zh === '橙色').updatedAt, Date.parse('2026-12-01T00:00:00Z'))
  items[1].mastered = true
  revision++
  await api.syncAll()
  assert.equal(api.unmasteredWrongWords.value.length,0)
  items[0].mastered = false
  revision++
  await api.syncAll()
  assert.equal(api.unmasteredWrongWords.value.length,1)
  items = []
  revision++
  await api.syncAll()
  assert.deepEqual(wrongWordsStore.items,[])
  mockServer(c => c.path === '/api/wrong-words' && response({},500))
  await assert.rejects(api.syncAll(),/异常/)
  assert.ok(api.syncError.value)
})

test('late snapshots cannot resurrect spent stars or unmastered words', async () => {
  await signIn('late')
  const pending = []
  mockServer(() => new Promise(resolve => pending.push(resolve)))
  const old = [api.pullCloudSync(),api.pullCloudWrongWords()]
  mockServer(c => c.path.endsWith('state')
    ? response({ revision: 3, yellowStars:6,rainbowStars:0,collection:{'sun-fox':1} })
    : response({ revision: 3, items: [] }))
  await api.syncAll()
  pending[0](response({ revision: 2, yellowStars:7,rainbowStars:0,collection:{} }))
  pending[1](response({ revision: 2, items:[{word:'old'}] }))
  await Promise.all(old)
  assert.equal(rewardStore.yellowStars,6)
  assert.equal(rewardStore.collection['sun-fox'],1)
  assert.deepEqual(wrongWordsStore.items,[])
})

test('draw timeout reuses its id and settlement sends answers without a client score', async () => {
  await signIn('retry')
  mockServer(() => { throw new TypeError('offline') })
  await assert.rejects(api.drawCloudCard('normal'))
  const id = calls.at(-1).bodyData.operationId
  mockServer(c => response({ state: { revision: 7, yellowStars:6,rainbowStars:0,collection:{'sun-fox':1} },
    receipt: c.bodyData.type === 'draw' ? { cardId:'sun-fox',isNew:true } : { roundId:'round-1' } }))
  assert.equal((await api.drawCloudCard('normal')).card.id,'sun-fox')
  assert.equal(calls.at(-1).bodyData.operationId,id)
  await api.finishRound('round-1',[1,3])
  assert.deepEqual(calls.at(-1).bodyData.answers,[1,3])
  assert.equal(calls.at(-1).bodyData.score,undefined)
})

test('zero overview, empty and quoted CSV and failed cloud export stay distinct', async () => {
  mockServer(() => response({ topWrongWords:[],totalRankEntries:0 }))
  const overview = await api.fetchBackendOverview()
  assert.deepEqual(overview.topWrongWords,[])
  assert.equal(overview.summary.totalQuizRecords,0)
  assert.equal(api.localCsv([]).trim().split('\n').length,1)
  for (const name of ['=1',' +1','-1','@me','\tfoo','\rfoo','＝1']) {
    assert.ok(api.localCsv([{name}]).includes('"' + "'" + name + '"'))
  }
  assert.ok(api.localCsv([{name:'A"B\nC'}]).includes('"A""B\nC"'))
  mockServer()
  await signIn('educator')
  authState.user.role='TEACHER'
  mockServer(() => response({error:'无权限'},403))
  await assert.rejects(api.exportStatsCsv([]), /无权限/)
  mockServer(() => response({},500))
  await assert.rejects(api.exportStatsCsv([]), /异常/)
})

test('mixed Java ISO and legacy millisecond ranks preserve ties, zero and explicit anonymous access', async () => {
  const { fetchCloudLeaderboard, formatRankDate } = await import('../src/utils/leaderboard.js')
  await signIn('rank-reader')
  const rows = [
    { id:'early', score:10, createdAt:'2026-12-30T23:59:59Z' },
    { id:'first', score:10, createdAt:Date.parse('2026-12-31T00:00:00Z') },
    { id:'second', score:10, createdAt:'2026-12-31T08:00:00+08:00' },
    { id:'zero', score:0, createdAt:0 }
  ]
  mockServer(() => response({ entries:rows }))
  const ranked = await fetchCloudLeaderboard()
  assert.equal(calls.at(-1).headers.Authorization, undefined)
  assert.deepEqual(ranked.map(r => r.id), ['first','second','early','zero'])
  assert.equal(ranked[3].createdAt, 0)
  assert.equal(formatRankDate('bad'), '—')
  mockServer(() => response({}))
  await assert.rejects(fetchCloudLeaderboard(), /榜单响应无效/)
})

test('the full input name and confirmed avatar survive local and cloud submission', async () => {
  const { RANK_NAME_LIMIT, submitCloudEntry } = await import('../src/utils/leaderboard.js')
  const name = '0123456789abcdef'
  assert.equal(name.length, RANK_NAME_LIMIT)
  assert.equal(addLocalEntry({ name }).name, name)
  assert.throws(() => addLocalEntry({ name: name + 'x' }), /名字最多/)
  await signIn('rank-author')
  const entry = { id: 'entry', name, avatarId: 'preset-frog', score:0, createdAt:0 }
  mockServer(() => response({entry,entries:[entry]}))
  await submitCloudEntry({ name, roundId:'round', avatar:entry.avatarId })
  assert.equal(calls.at(-1).bodyData.name, name)
  assert.ok(calls.at(-1).headers.Authorization)
  assert.equal(playerProfile.name, name)
  assert.equal(playerProfile.avatar, 'art/om-1f438.svg')
  mockServer(() => response({}))
  await assert.rejects(submitCloudEntry({ name:'other',roundId:'round' }), /榜单响应无效/)
  assert.equal(playerProfile.name, name)
})

test('a pending draw cannot switch pools and an unrelated conflict does not hide a charged draw', async () => {
  await signIn('draw-queue')
  mockServer(() => { throw new TypeError('offline') })
  await assert.rejects(api.recordWrongWords(['test']))
  await assert.rejects(api.drawCloudCard('normal'))
  const blockedId = calls.at(-1).bodyData.operationId
  await assert.rejects(api.drawCloudCard('rare'), /另一卡池/)
  assert.equal(api.pendingCount.value, 2)
  mockServer(c => {
    if (c.path.endsWith('/batch')) return response({ error: 'conflict' }, 409)
    if (c.method === 'POST') return response({
      state: { revision:2, yellowStars:1, rainbowStars:0, collection:{ 'sun-fox':1 } },
      receipt: { cardId:'sun-fox', isNew:true }
    })
  })
  const result = await api.drawCloudCard('normal')
  assert.equal(result.card.id, 'sun-fox')
  assert.equal(api.pendingCount.value, 0)
  assert.equal(rewardStore.yellowStars, 1)
  assert.equal(calls.filter(c => c.bodyData?.operationId === blockedId).length, 3)
  assert.equal(calls.filter(c => c.bodyData?.type === 'draw').length, 1)
})

test('an invalid draw receipt stays queued and is retried with its original id', async () => {
  await signIn('draw-invalid')
  const state = { revision:1, yellowStars:2, rainbowStars:0, collection:{ 'sun-fox':1 } }
  mockServer(() => response({ state, receipt:{} }))
  await assert.rejects(api.drawCloudCard('normal'), /结算响应无效/)
  const id = calls.at(-1).bodyData.operationId
  assert.equal(api.pendingCount.value, 1)
  mockServer(() => response({ state, receipt:{ cardId:'sun-fox', isNew:true } }))
  assert.equal((await api.drawCloudCard('normal')).card.id, 'sun-fox')
  assert.equal(calls.at(-1).bodyData.operationId, id)
  assert.equal(api.pendingCount.value, 0)
})
