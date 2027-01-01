import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export function loadMini(origin) {
  const requests = []
  const storage = new Map()
  const wx = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    request: options => requests.push(options),
    onNetworkStatusChange(fn) { this.network = fn },
    showToast() {}
  }
  const module = { exports: {} }
  const source = file => readFileSync(new URL('../miniprogram/' + file, import.meta.url), 'utf8')
  let app
  vm.runInNewContext(source('app.js'), { App(config) { app = config } })
  if (origin) app.globalData.apiBaseUrl = origin
  vm.runInNewContext(source('utils/request.js'), { wx, module, getApp: () => app })
  let page
  vm.runInNewContext(source('pages/index/index.js'), {
    wx, require: () => module.exports,
    Page(config) {
      page = config
      page.setData = patch => Object.assign(page.data, patch)
    }
  })
  return { api: module.exports, requests, page, wx, storage }
}
