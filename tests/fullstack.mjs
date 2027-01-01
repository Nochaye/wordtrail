import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { JSDOM } from 'jsdom'
import { loadMini } from './miniHarness.js'

const jar = resolve('backend/target/wordtrail-backend-1.0.0.jar')
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'java') : 'java'
const catalog = JSON.parse(readFileSync('backend/src/main/resources/quiz-catalog.json', 'utf8'))
const targets = catalog.units['sl-0-0'].words
const http = globalThis.fetch

test('production page, Spring settlement and file database restart', { timeout: 120000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'wordtrail-test-'))
  const secret = randomBytes(32).toString('hex')
  let backend, origin
  async function stop() {
    if (!backend?.pid || backend.exitCode !== null || backend.signalCode) return
    const done = once(backend, 'exit')
    backend.kill()
    await done
  }
  t.after(async () => {
    await stop()
    for (const file of readdirSync(dir)) {
      if (/^study\.(mv|trace|lock)\.db$/.test(file)) unlinkSync(join(dir, file))
    }
    if (!readdirSync(dir).length) rmdirSync(dir)
  })
  async function start() {
    backend = spawn(java, ['-jar', jar, '--server.port=0', '--server.address=127.0.0.1',
      '--spring.profiles.active=default', '--spring.datasource.driver-class-name=org.h2.Driver',
      '--spring.datasource.url=jdbc:h2:file:./study;MODE=MySQL;WRITE_DELAY=0',
      '--spring.quartz.auto-startup=false', '--spring.mail.host=', '--wordtrail.redis.enabled=false'
    ], { cwd: dir, windowsHide: true, env: { ...process.env, WORDTRAIL_JWT_SECRET: secret } })
    let log = ''
    let failure
    backend.on('error', err => { failure = err })
    backend.stdout.on('data', data => { log += data })
    backend.stderr.on('data', data => { log += data })
    for (let i = 0; i < 400; i++) {
      if (failure) throw failure
      if (backend.exitCode !== null) break
      const match = log.match(/Tomcat started on port (\d+)/)
      if (match && log.includes('Started WordTrailApplication')) {
        origin = 'http://127.0.0.1:' + match[1]
        return
      }
      await delay(100)
    }
    throw Error('Spring Boot did not start. Run Maven package first. ' + log.slice(-1500))
  }

  await start()
  const dom = new JSDOM(readFileSync('dist/index.html', 'utf8'), { url: origin, pretendToBeVisual: true })
  const w = dom.window
  t.after(() => w.close())
  for (const key of ['window', 'document', 'localStorage', 'Element', 'HTMLElement', 'SVGElement', 'Node',
    'MutationObserver', 'CustomEvent', 'Event', 'HTMLInputElement', 'HTMLFormElement', 'location', 'history',
    'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle']) {
    Object.defineProperty(globalThis, key, { value: w[key], configurable: true })
  }
  w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {}
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} })
  w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {} })
  globalThis.matchMedia = w.matchMedia
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const responses = []
  let offline = false
  globalThis.fetch = async (url, options) => {
    if (offline) throw new TypeError('network disconnected')
    const target = new URL(url, origin)
    assert.equal(target.origin, origin)
    const res = await http(target, options)
    responses.push([target.pathname, res.status, options?.method])
    return res
  }
  const button = (text, scope = document) =>
    [...scope.querySelectorAll('button')].find(b => b.textContent.trim() === text && !b.disabled)
  async function until(check, label) {
    for (let i = 0; i < 120; i++) {
      if (check()) return
      await delay(60)
    }
    assert.fail(label + ' ' + JSON.stringify(responses))
  }
  async function click(text, scope) {
    await until(() => button(text, scope), text)
    button(text, scope).click()
    await delay(280)
  }
  function input(el, value) {
    el.value = value
    el.dispatchEvent(new w.Event('input', { bubbles: true }))
  }
  async function signIn(register) {
    await click('登录 / 注册')
    if (register) await click('注册')
    const form = document.querySelector('form')
    const [user, pass] = form.querySelectorAll('input')
    input(user, '测试甲')
    input(pass, 'temporary test 42!')
    form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }))
    await until(() => !document.querySelector('form') && document.body.textContent.includes('@测试甲'), 'auth')
  }
  async function answer(wrong = false) {
    await until(() => document.querySelector('h1[lang=en]'), 'question')
    const word = document.querySelector('h1[lang=en]').textContent.trim()
    const images = targets[Object.keys(targets).find(k => k.startsWith(word + '|'))]
    const choices = [...document.querySelectorAll('button.star-opt')].filter(b => b.querySelector('img'))
    const valid = choices.filter(b => images.includes(b.querySelector('img').getAttribute('src')) !== wrong)
    assert.ok(valid.length)
    for (const b of wrong ? valid.slice(0, 1) : valid) b.click()
    await delay(80)
    if (button('确认')) await click('确认')
    await click(button('看结果') ? '看结果' : '下一题')
  }

  const asset = resolve('dist', document.querySelector('script[type=module]').getAttribute('src'))
  assert.doesNotMatch(readFileSync(asset, 'utf8'), /已跳过当前答题|跳过满分|已解锁全部|skip-quiz-perfect/)
  await import(pathToFileURL(asset).href)
  await click('更多')
  await click('云同步')
  await signIn(true)
  // Exercise the real mini page against the same Spring service, substituting only wx transport.
  const mini = loadMini(origin)
  let disconnected = false
  mini.wx.request = async ({ url, method, header, data, success, fail }) => {
    try {
      if (disconnected) throw new Error('offline')
      const res = await http(url, { method, headers: header, body: JSON.stringify(data) })
      success({ statusCode: res.status, data: await res.json() })
    } catch (error) { fail(error) }
  }
  await mini.page.onLoad()
  await mini.page.submitLogin({ detail: { value: { username: '测试甲', password: 'temporary test 42!' } } })
  assert.equal(mini.page.data.syncMode, '云端已同步')
  assert.equal(mini.page.data.yellowStars, 0)
  assert.equal(mini.page.data.wrongWords.length, 0)
  assert.equal(mini.page.data.leaderboard.length, 0)
  await click('立即同步')
  await click('退出')
  assert.equal(localStorage.getItem('wordtrail_auth_v2'), null)
  await signIn(false)
  const auth = JSON.parse(localStorage.getItem('wordtrail_auth_v2'))
  const get = async path => (await http(origin + '/api/' + path, {
    headers: { Authorization: 'Bearer ' + auth.token }
  })).json()
  await click('返回')
  await click('选单元')
  await click('开始')
  await until(() => document.querySelector('h1[lang=en]'), 'round started online')
  offline = true
  for (let i = 0; i < 5; i++) await answer(i === 0)
  await until(() => document.body.textContent.includes('待同步'), 'offline finish')
  assert.equal((await get('sync/state')).yellowStars, 0)
  assert.equal((await get('wrong-words')).items.length, 0)
  offline = false
  w.dispatchEvent(new w.Event('online'))
  w.dispatchEvent(new w.Event('online'))
  await until(() => button('传云端榜') && responses.some(([p]) => p.endsWith('/batch')), 'settlement')
  assert.equal((await get('sync/state')).yellowStars, 3)
  assert.equal((await get('wrong-words')).items.length, 1)
  await click('传云端榜')
  const form = document.querySelector('form')
  assert.equal(form.querySelector('input').maxLength, 16)
  assert.ok([...form.querySelectorAll('img')].every(img => img.alt && img.alt !== 'undefined'))
  input(form.querySelector('input'), '0123456789abcdef')
  await click('上传', form)
  await until(() => button('已传云端'), 'ranking')
  assert.equal((await get('leaderboard')).entries[0].score, 40)
  assert.equal((await get('leaderboard')).entries[0].name, '0123456789abcdef')
  await click('去错词本')
  await click('错词特训')
  await until(() => document.body.textContent.includes('1 / 1'), 'one word only')
  await answer()
  await until(() => button('传云端榜'), 'practice settlement')
  await click('选关')
  await click('开始')
  await until(() => document.body.textContent.includes('1 / 5'), 'restored book')
  assert.ok(!document.body.textContent.includes('看图听音特训闯关'))
  await click('返回')
  await click('更多')
  await click('抽卡')
  await until(() => button('1 黄星抽卡'), 'gacha ready')
  const draw = button('1 黄星抽卡')
  draw.click()
  draw.click()
  button('返回').click()
  await delay(600)
  await click('更多')
  await click('抽卡')
  assert.ok(button('1 黄星抽卡'))
  await until(() => responses.filter(([path, , method]) =>
    path.endsWith('/sync/state') && method === 'POST').length === 3, 'draw')
  const state = await get('sync/state')
  assert.equal(state.yellowStars, 5)
  assert.equal(state.rainbowStars, 1)
  assert.equal(Object.keys(state.collection).length, 1)
  assert.ok(responses.every(([, status]) => status === 200))
  await mini.page.handleRefresh()
  assert.equal(mini.page.data.yellowStars, 5)
  assert.equal(mini.page.data.rainbowStars, 1)
  assert.equal(mini.page.data.leaderboard[0].score, 40)
  const item = mini.page.data.wrongWords[0]
  disconnected = true
  await mini.page.handleMasterWord({ currentTarget: { dataset: { word: item.word, sense: item.wordSenseId } } })
  assert.equal(mini.page.data.wrongWords.length, 1)
  disconnected = false
  mini.wx.network({ isConnected: true })
  await until(() => mini.page.data.wrongWords.length === 0, 'mini mastery after reconnect')
  assert.equal((await get('wrong-words')).items[0].mastered, true)
  mini.page.onUnload()
  await stop()
  await start()
  assert.deepEqual(await get('sync/state'), state)
  assert.equal((await get('wrong-words')).items[0].wrongCount, 1)
  assert.equal((await get('wrong-words')).items[0].mastered, true)
  assert.equal((await get('leaderboard')).entries[0].score, 40)
})
