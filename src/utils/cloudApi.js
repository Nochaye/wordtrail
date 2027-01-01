import { apiFetch, activateSession, logoutCloud, validSession, checkSession, sessionVersion } from './session.js'
import { detectCurrentPlatform } from './platform.js'
import { resumeSync } from './studySync.js'

// Keep the public imports used by all Vue views stable.
export { detectCurrentPlatform }
export { lookupWordMeta } from './wordMeta.js'
export * from './studySync.js'
export * from './statsApi.js'
export {
  authState, buildApiUrl, getActiveServerDisplay, logoutCloud, serverConfig, setServerOrigin
} from './session.js'

export async function loginCloud({ username, password, nickname, gradeLabel, mode = 'login' }) {
  const cleanUser = String(username || '').trim()
  if (!cleanUser || !password?.trim()) throw new Error('请输入账号和密码')
  // Switching accounts cancels in-flight requests, including a previous sign-in attempt.
  logoutCloud()
  const version = sessionVersion.value
  const path = mode === 'register' ? '/api/auth/register' : '/api/auth/login'
  const payload = await apiFetch(path, {
    method: 'POST',
    body: JSON.stringify({
      username: cleanUser, password, nickname: nickname?.trim() || cleanUser,
      gradeLabel, platform: detectCurrentPlatform()
    })
  }, 5500, { anonymous: true })
  checkSession(version)
  if (!validSession(payload)) throw new Error('登录响应无效，请检查服务器地址')
  activateSession(payload)
  resumeSync()
  return { user: payload.user, token: payload.token, offline: false }
}
