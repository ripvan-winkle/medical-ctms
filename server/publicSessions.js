import { createHash, randomBytes } from 'node:crypto'

export const SESSION_COOKIE = '__Host-ctms_session'
const tokenPattern = /^[A-Za-z0-9_-]{43}$/
const digest = token => createHash('sha256').update(token).digest('hex')

function cookieToken(req) {
  const values = (req.headers.cookie || '').split(';').map(part => part.trim())
    .filter(part => part.startsWith(`${SESSION_COOKIE}=`))
  if (values.length !== 1) return ''
  const token = values[0].slice(SESSION_COOKIE.length + 1)
  return tokenPattern.test(token) ? token : ''
}

function cookie(token, seconds) {
  return `${SESSION_COOKIE}=${token}; Max-Age=${seconds}; Path=/; HttpOnly; Secure; SameSite=Strict`
}

export function createPublicSessions(ttlSeconds, now = Date.now) {
  const active = new Map()

  function get(req) {
    const token = cookieToken(req)
    if (!token) return null
    const key = digest(token)
    const session = active.get(key)
    if (session && session.expiresAt <= now()) {
      active.delete(key)
      return null
    }
    return session ?? null
  }
  function revoke(req) {
    const token = cookieToken(req)
    if (token) active.delete(digest(token))
  }
  function start(req, res, account) {
    revoke(req)
    const time = now()
    for (const [key, session] of active) if (session.expiresAt <= time) active.delete(key)
    const token = randomBytes(32).toString('base64url')
    const session = { ...account, taskGeneration: randomBytes(18).toString('base64url'), expiresAt: time + ttlSeconds * 1000 }
    active.set(digest(token), session)
    res.setHeader('Set-Cookie', cookie(token, ttlSeconds))
    return session
  }
  function end(req, res) {
    revoke(req)
    res.setHeader('Set-Cookie', cookie('', 0))
  }
  return { get, start, end }
}
