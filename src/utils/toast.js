import { reactive } from 'vue'

let nextId = 1

/** 全局顶部统一日志/提示队列（供全站任意模块调用 pushToast） */
export const toastState = reactive({
  items: []
})

/**
 * 在页面正上方弹出一条统一日志提示
 * @param {string} message 提示文字
 * @param {'info' | 'success' | 'warn'} type 提示类型
 * @param {number} duration 自动消失毫秒数（默认 2200ms）
 */
export function pushToast(message, type = 'info', duration = 2200) {
  const id = nextId++
  toastState.items.push({ id, message, type })
  // 最多同时保留 3 条，避免刷屏遮挡画面
  if (toastState.items.length > 3) {
    toastState.items.shift()
  }
  setTimeout(() => {
    const idx = toastState.items.findIndex(item => item.id === id)
    if (idx !== -1) toastState.items.splice(idx, 1)
  }, duration)
}
