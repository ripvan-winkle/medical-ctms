import { shallowRef } from 'vue'
import { applyHandoff, createHandoffState } from '../utils/recruitmentHandoff.js'

const storageKey = 'ctms001CandidateHandoff.v1'
function readState() {
  try {
    const stored = JSON.parse(globalThis.sessionStorage?.getItem(storageKey))
    if (stored && /^[a-z0-9-]{20,50}$/i.test(stored.epoch) && Number.isSafeInteger(stored.revision) &&
        stored.revision > 0 && ['C1', 'C2'].includes(stored.condition) && ['E1', 'E2'].includes(stored.evidence) &&
        ['draft', 'pending', 'needsEvidence', 'reviewed'].includes(stored.status) && Array.isArray(stored.history)) return stored
  } catch { /* The session may run without browser storage. */ }
  const epoch = globalThis.crypto?.randomUUID?.() ?? `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return createHandoffState(epoch)
}
export const handoffState = shallowRef(readState())
export function performHandoff(context, operation) {
  const next = applyHandoff(handoffState.value, context, operation, new Date().toISOString())
  if (!next) return false
  handoffState.value = next
  try { globalThis.sessionStorage?.setItem(storageKey, JSON.stringify(next)) } catch { /* Keep in-memory state if storage is unavailable. */ }
  return true
}
