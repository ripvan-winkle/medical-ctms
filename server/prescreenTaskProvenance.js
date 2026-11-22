import { toQueryCondition } from '../src/utils/prescreenQueryDraft.js'

const MAX_ISSUANCE = 256
const VALID_MS = 20 * 60 * 1000
const modelSources = new Set(['ai', 'ai-fixture'])

const clauseKey = ({ field, subject, zone, operator, value, source, excerpt }) => JSON.stringify([
  field, subject, zone, operator, field === 'age' ? [value?.min, value?.max] : value, source, excerpt?.quote
])

export function createPrescreenTaskProvenance(now = Date.now) {
  const issued = new Map()
  return {
    remember(scope, draft, trace) {
      if (!scope || !draft?.clauses?.length ||
          draft.issues.some(item => ['mismatch', 'omitted', 'conflict'].includes(item.reason))) return
      const source = trace.mode === 'fixture' ? 'ai-fixture' : 'ai'
      const entry = {
        scope, expires: now() + VALID_MS, trace: { requestId: trace.requestId, mode: trace.mode,
          ...(trace.provider ? { provider: trace.provider } : {}) },
        keys: new Set(draft.clauses.map((clause, i) => clauseKey(toQueryCondition(clause, String(i), source))))
      }
      for (const [key, item] of issued) if (item.expires <= now()) issued.delete(key)
      while (issued.size >= MAX_ISSUANCE) issued.delete(issued.keys().next().value)
      issued.set(trace.requestId, entry)
    },
    verify(scope, input, restoredTask) {
      if (!Array.isArray(input.conditions) || input.conditions.some(item => !item || Array.isArray(item) || typeof item !== 'object')) return null
      const claimed = input.conditions.filter(item => modelSources.has(item.source))
      let trace = null
      if (claimed.length) {
        const id = input.trace?.requestId
        let entry = issued.get(id)
        if (!entry || entry.scope !== scope || entry.expires <= now()) {
          entry = restoredTask?.trace?.requestId === id && restoredTask?.trace ? {
            trace: restoredTask.trace,
            keys: new Set(restoredTask.conditions.filter(item => modelSources.has(item.source)).map(clauseKey))
          } : null
        }
        if (!entry || claimed.some(item => !entry.keys.has(clauseKey(item)))) return null
        trace = entry.trace
      }
      // A human edit is not a verified model statement. Do not retain its claimed citation.
      const conditions = input.conditions.map(item => {
        if (modelSources.has(item.source)) return item
        const { field, subject, zone, operator, value, source, id } = item
        return { field, subject, zone, operator, value, source: source === 'example' ? 'example' : 'manual', id }
      })
      return { conditions, queue: input.queue, trace }
    }
  }
}
