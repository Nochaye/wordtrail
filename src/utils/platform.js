export function detectCurrentPlatform() {
  if (typeof window !== 'undefined') {
    if (window.__wxjs_environment === 'miniprogram') return 'MINIPROGRAM'
    if (window.Capacitor?.isNativePlatform?.()) return 'ANDROID'
  }
  return 'WEB'
}
