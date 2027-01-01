import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer as createSocket } from 'node:net'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const win = process.platform === 'win32'
const demo = process.argv.includes('--demo')
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', win ? 'java.exe' : 'java') : 'java'
const jar = 'target/wordtrail-backend-1.0.0.jar'
const host = '127.0.0.1'
const port = 8088

function run(command, args, cwd = '.') {
  const child = spawnSync(command, args, { cwd, stdio: 'inherit', windowsHide: true })
  if (child.error) throw child.error
  if (child.status !== 0) throw Error(command + ' failed')
}

async function available(port) {
  const socket = createSocket()
  await new Promise((resolve, reject) => socket.once('error', reject).listen(port, host, resolve))
  await new Promise(resolve => socket.close(resolve))
}

let backend, vite
let closing = false
async function close(code) {
  if (closing) return
  closing = true
  process.exitCode = code
  backend?.kill()
  await vite?.close()
}

async function start() {
  if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Requires Node.js 22+')
  if (!demo && Buffer.byteLength(process.env.WORDTRAIL_JWT_SECRET?.trim() || '') < 32) {
    throw Error('Set WORDTRAIL_JWT_SECRET (32+ bytes) or use npm start -- --demo for a temporary demo')
  }
  run(java, ['-version'])
  await available(port)
  await available(5173)
  if (!existsSync('node_modules/vite/package.json')) {
    if (win) run('cmd.exe', ['/d', '/c', 'npm.cmd', 'ci'])
    else run('npm', ['ci'])
  }
  run(process.execPath, ['scripts/catalog.mjs', '--check'])
  if (win) run('cmd.exe', ['/d', '/c', 'mvnw.cmd', '-B', '-ntp', 'package'], 'backend')
  else run('sh', ['mvnw', '-B', '-ntp', 'package'], 'backend')
  if (!existsSync(join('backend', jar))) throw Error('Missing Spring Boot JAR')
  const options = ['-jar', jar, '--server.address=' + host, '--server.port=' + port]
  if (demo) options.push('--spring.profiles.active=demo')
  backend = spawn(java, options, { cwd:'backend', stdio:'inherit', windowsHide:true })
  backend.on('error', err => { console.error(err.message); close(1) })
  backend.on('exit', code => close(code || 1))
  for (let i = 0; i < 120 && !closing; i++) {
    await delay(500)
    const response = await fetch('http://127.0.0.1:8088/api/stats/overview', {
      signal: AbortSignal.timeout(1500)
    }).catch(() => null)
    if (!response?.ok || !Array.isArray((await response.json()).topWrongWords)) continue
    if (closing) return
    process.env.VITE_API_PROXY = 'http://127.0.0.1:8088'
    const { createServer } = await import('vite')
    vite = await createServer({ server:{ host, port:5173, strictPort:true } })
    if (closing) return vite.close()
    await vite.listen()
    vite.printUrls()
    if (process.argv.includes('--check')) {
      const result = await fetch('http://127.0.0.1:5173/api/stats/overview')
      if (!result.ok || !Array.isArray((await result.json()).topWrongWords)) throw Error('Vite proxy check failed')
      if (demo) {
        const origin = 'http://127.0.0.1:5173'
        const check = await fetch(origin + '/api/auth/login', {
          method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}'
        })
        if (check.status !== 400 || (await check.json()).status !== 400) throw Error('Vite same-origin login check failed')
      }
      console.log('Wordtrail proxy OK')
      await close(0)
    }
    return
  }
  if (!closing) throw Error('Spring Boot readiness check timed out')
}

for (const sig of ['SIGINT','SIGTERM']) process.on(sig, () => close(0))
start().catch(error => { console.error(error.message); close(1) })
