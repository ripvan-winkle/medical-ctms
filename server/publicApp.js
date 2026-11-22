import { createServer as createHttpServer } from 'node:http'
import { createServer as createHttpsServer } from 'node:https'
import { readFile, realpath } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { authenticatePublicAccount, loadPublicAccounts } from './publicAccounts.js'
import { createPublicSessions } from './publicSessions.js'
import { createPrescreenTaskProvenance } from './prescreenTaskProvenance.js'
import { publicTaskStore } from './publicPrescreenTasks.js'
import { createPrescreenDraftMiddleware } from './prescreenDraft.js'
import { createPrescreenFactsMiddleware } from './prescreenFacts.js'
import { providerSettings, readJsonInput } from './prescreenService.js'
import { PRESCREEN_DRAFT_PATH } from '../src/utils/prescreenDraftContract.js'
import { PRESCREEN_FACTS_PATH } from '../src/utils/prescreenFactsContract.js'

export const PUBLIC_HOST = '127.0.0.1'
const mime = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.ico': 'image/x-icon'
}

export function publicSettings(env) {
  let origin
  try {
    origin = new URL(env.CTMS_PUBLIC_ORIGIN)
    if (origin.protocol !== 'https:' || origin.origin !== env.CTMS_PUBLIC_ORIGIN) throw new Error()
  } catch { throw new Error('origin_config') }
  const port = Number(env.CTMS_PUBLIC_PORT || 8080)
  const ttl = Number(env.CTMS_PUBLIC_SESSION_SECONDS || 3600)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('port_config')
  if (!Number.isInteger(ttl) || ttl < 60 || ttl > 86400) throw new Error('session_config')
  const proxy = env.CTMS_PUBLIC_TRUST_PROXY === '1'
  const certPath = env.CTMS_PUBLIC_TLS_CERT_FILE
  const keyPath = env.CTMS_PUBLIC_TLS_KEY_FILE
  if (proxy ? certPath || keyPath : !certPath || !keyPath) throw new Error('transport_config')
  return { origin, port, ttl, proxy, certPath, keyPath }
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(body === undefined ? undefined : JSON.stringify(body))
}

const sessionSummary = ({ account, canScreen, expiresAt }) => ({ account, canScreen, expiresAt })

function withoutCache(res, type, body, head) {
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(head ? undefined : body)
}

function isPublicTransport(req, settings) {
  return req.socket.remoteAddress === PUBLIC_HOST && req.headers.host === settings.origin.host &&
    (settings.proxy ? req.headers['x-forwarded-proto'] === 'https' : req.socket.encrypted === true)
}

function requiresOrigin(req, settings) {
  return req.headers.origin === settings.origin.origin &&
    (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin')
}

async function loadStatic(dist) {
  let root, index
  try {
    root = await realpath(dist)
    index = await readFile(resolve(root, 'index.html'), 'utf8')
  } catch { throw new Error('build_config') }
  if (!index.includes('</head>')) throw new Error('build_config')
  return async function serveStatic(req, res, path, session) {
    const head = req.method === 'HEAD'
    if (!head && req.method !== 'GET') return json(res, 405, { code: 'method' })
    if (path === '/' || path === '/index.html') {
      const appMode = '<meta name="ctms-auth-mode" content="server">'
      const principal = session ? `<meta name="ctms-demo-account" content="${session.account}"><meta name="ctms-session-expiry" content="${session.expiresAt}"><meta name="ctms-task-generation" content="${session.taskGeneration}">` : ''
      return withoutCache(res, 'text/html; charset=utf-8', index.replace('</head>', `${appMode}${principal}</head>`), head)
    }
    const type = mime[extname(path)]
    if (!path.startsWith('/assets/') || !type) return json(res, 404, { code: 'not_found' })
    try {
      const file = await realpath(resolve(root, `.${path}`))
      if (!file.startsWith(`${root}${sep}assets${sep}`)) return json(res, 404, { code: 'not_found' })
      const body = await readFile(file)
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable' })
      return res.end(head ? undefined : body)
    } catch { return json(res, 404, { code: 'not_found' }) }
  }
}

export async function createPublicApp({
  env = process.env, dist = resolve('dist'), fetcher, log, now
} = {}) {
  const settings = publicSettings(env)
  const [accounts, serveStatic, tasks] = await Promise.all([
    loadPublicAccounts(env.CTMS_PUBLIC_ACCOUNTS_FILE), loadStatic(dist),
    publicTaskStore(env.CTMS_PUBLIC_TASK_DIR, dist)
  ])
  const sessions = createPublicSessions(settings.ttl, now)
  const provenance = createPrescreenTaskProvenance(now)
  const taskRequestScopes = new WeakMap()
  const providerReady = !providerSettings(env, true).error
  const modelOptions = { env: { ...env, CTMS_PRESCREEN_MODE: 'live' }, fetcher, log,
    qwenOnly: true, publicOrigin: settings.origin.origin,
    onResult: (req, draft, trace) => provenance.remember(taskRequestScopes.get(req), draft, trace) }
  const modelEndpoints = new Map([
    [PRESCREEN_DRAFT_PATH, createPrescreenDraftMiddleware(modelOptions)],
    [PRESCREEN_FACTS_PATH, createPrescreenFactsMiddleware(modelOptions)]
  ])

  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    // This probe is also available directly to loopback supervisors.
    const path = req.url.split('?')[0]
    if (path === '/healthz' && req.method === 'GET' && req.socket.remoteAddress === PUBLIC_HOST) {
      return json(res, 200, { status: 'ok', model: providerReady ? 'configured' : 'unavailable' })
    }
    if (!isPublicTransport(req, settings)) return json(res, 421, { code: 'transport' })
    if (path.startsWith('/api/')) {
      if (path === '/api/auth/session') {
        if (req.method !== 'GET') return json(res, 405, { code: 'method' })
        if (req.headers.origin && !requiresOrigin(req, settings)) return json(res, 403, { code: 'origin' })
        const session = sessions.get(req)
        return session ? json(res, 200, sessionSummary(session)) : json(res, 401, { code: 'session_required' })
      }
      if (path === '/api/prescreen/task') {
        if (!['GET', 'POST'].includes(req.method)) return json(res, 405, { code: 'method' })
        if ((req.method === 'POST' || req.headers.origin) && !requiresOrigin(req, settings) ||
            req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') {
          return json(res, 403, { code: 'origin' })
        }
        const session = sessions.get(req)
        if (!session) return json(res, 401, { code: 'session_required' })
        if (!session.canScreen) return json(res, 403, { code: 'screening_forbidden' })
        if (req.headers['x-ctms-task-generation'] !== session.taskGeneration) {
          return json(res, 409, { status: 'session_changed' })
        }
        if (!tasks) return json(res, 503, { status: 'unavailable' })
        if (req.method === 'GET') {
          const result = await tasks.read(session.taskScope)
          return json(res, result.status === 'unavailable' ? 503 : 200, result)
        }
        let input
        try { input = await readJsonInput(req, 16384) } catch { return json(res, 400, { status: 'invalid' }) }
        if (!input || Object.getPrototypeOf(input) !== Object.prototype ||
            Object.keys(input).some(key => !['conditions', 'queue', 'trace'].includes(key))) {
          return json(res, 400, { status: 'invalid' })
        }
        const saved = await tasks.read(session.taskScope)
        if (saved.status === 'unavailable') return json(res, 503, { status: 'unavailable' })
        const verified = provenance.verify(session.taskScope, input, saved.task)
        if (!verified) return json(res, 400, { status: 'invalid' })
        const status = await tasks.save(session.taskScope, verified)
        return json(res, status === 'ready' ? 200 : status === 'invalid' ? 400 : 503, { status })
      }
      const model = modelEndpoints.get(path)
      if (!model && !['/api/auth/login', '/api/auth/logout'].includes(path)) return json(res, 404, { code: 'not_found' })
      if (req.method !== 'POST') return json(res, 405, { code: 'method' })
      if (!requiresOrigin(req, settings)) return json(res, 403, { code: 'origin' })
      if (path === '/api/auth/login') {
        let input
        try { input = await readJsonInput(req) } catch { return json(res, 400, { code: 'input' }) }
        if (!input || typeof input !== 'object' || Object.keys(input).length !== 2 ||
            !Object.hasOwn(input, 'username') || !Object.hasOwn(input, 'password')) return json(res, 400, { code: 'input' })
        const account = await authenticatePublicAccount(accounts, input.username, input.password)
        if (!account) return json(res, 401, { code: 'invalid_credentials' })
        return json(res, 200, sessionSummary(sessions.start(req, res, account)))
      }
      if (path === '/api/auth/logout') {
        sessions.end(req, res)
        return json(res, 204)
      }
      const session = sessions.get(req)
      if (!session) return json(res, 401, { code: 'session_required' })
      if (!session.canScreen) return json(res, 403, { code: 'screening_forbidden' })
      if (!providerReady) return json(res, 503, { code: 'model_unavailable' })
      if (path === PRESCREEN_DRAFT_PATH) taskRequestScopes.set(req, session.taskScope)
      return model(req, res, () => json(res, 404, { code: 'not_found' }))
    }
    return serveStatic(req, res, path, sessions.get(req))
  }

  function listener(req, res) {
    handle(req, res).catch(() => {
      if (!res.headersSent && !res.destroyed) json(res, 500, { code: 'server_error' })
      else res.destroy()
    })
  }
  let server
  try {
    server = settings.proxy ? createHttpServer(listener) : createHttpsServer({
      cert: await readFile(settings.certPath), key: await readFile(settings.keyPath)
    }, listener)
  } catch { throw new Error('transport_config') }
  return { server, port: settings.port }
}
