const meta = name => globalThis.document?.querySelector?.(`meta[name="${name}"]`)?.content ?? ''

export const serverAuth = meta('ctms-auth-mode') === 'server'
export const serverAccount = meta('ctms-demo-account')
export const publicTaskGeneration = meta('ctms-task-generation')

async function post(path, body) {
  try {
    return await fetch(`/api/auth/${path}`, {
      method: 'POST', credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    })
  } catch { return null }
}

export async function signInPublic(username, password) {
  const response = await post('login', { username, password })
  if (response?.status === 401) return { error: '账号或密码不正确。' }
  if (!response?.ok) return { error: '登录服务暂不可用，请稍后重试。' }
  try {
    const { account } = await response.json()
    if (typeof account === 'string' && account) return { account }
  } catch { /* Invalid response cannot begin a session. */ }
  return { error: '登录服务暂不可用，请稍后重试。' }
}

export async function signOutPublic() {
  return (await post('logout'))?.ok === true
}

export async function publicSessionIsCurrent() {
  if (!serverAccount) return false
  try {
    const res = await fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' })
    return res.ok && (await res.json()).account === serverAccount
  } catch { return false }
}

export function clearDemoLogin() {
  localStorage.removeItem('ctms_current_account')
  localStorage.removeItem('ctms_current_role')
}

export function reloadLogin(expired = false) {
  clearDemoLogin()
  const current = window.location.hash.slice(1)
  const next = new URLSearchParams({ reason: 'session', next: current })
  window.location.hash = expired ? `#/login?${next}` : '#/login'
  window.location.reload()
}

export function handlePublicModelResponse(response) {
  if (serverAuth && response.status === 401) reloadLogin(true)
}
