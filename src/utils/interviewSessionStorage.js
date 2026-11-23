// Account-scoped synthetic state within the current browser tab.
const key = (account, section) => JSON.stringify(['ctms-001-scenario-v1', account, section])

export function readInterviewTabState(account, section, valid, fallback) {
  try {
    const value = JSON.parse(globalThis.sessionStorage?.getItem(key(account, section)))
    if (valid(value)) return value
  } catch { /* An unavailable or invalid snapshot cannot supply business state. */ }
  return fallback()
}

export function writeInterviewTabState(account, section, value) {
  try {
    if (typeof window === 'undefined') return true
    if (!globalThis.sessionStorage) return false
    globalThis.sessionStorage.setItem(key(account, section), JSON.stringify(value))
    return true
  } catch { return false }
}
