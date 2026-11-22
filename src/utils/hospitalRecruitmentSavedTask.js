import { PRESCREEN_CASE_VERSION_V2 } from '../data/recruitmentPrescreenCasesV2.js'
import { validateRecruitmentConditions } from './hospitalRecruitmentConditions.js'
import { queryConditionMatchesExcerpt, supportedQueryExcerpt } from './prescreenQueryDraft.js'

const schemaVersion = 1
// Bump when confirmation or rule semantics become incompatible with saved conditions.
const ruleVersion = 'hospital-recruitment-1'
const limit = 65_536
const requestIdPattern = /^[a-zA-Z0-9_-]{1,80}$/
const queueNames = ['met', 'conflict', 'pending']
const sourceNames = ['manual', 'example', 'edited', 'ai', 'ai-fixture']

export async function prescreenTaskKey(account, subtle = globalThis.crypto?.subtle) {
  if (typeof account !== 'string' || !account.trim() || !subtle) return ''
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(`ctms-local-prescreen:${account}`))
  const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  return `ctms-local-prescreen-task:${fingerprint}`
}

function snapshotCondition(condition, index) {
  if (!condition || !sourceNames.includes(condition.source)) return null
  const { field, operator, subject, zone, source, value, excerpt } = condition
  if (excerpt && supportedQueryExcerpt(excerpt.quote)?.field !== field) return null
  const edited = excerpt && !queryConditionMatchesExcerpt(condition)
  if (edited && source !== 'edited') return null
  if (!excerpt && (source === 'ai' || source === 'ai-fixture')) return null
  if (excerpt && (source === 'manual' || source === 'example')) return null
  return {
    id: `saved-${index + 1}`, field, operator, subject, zone, source,
    value: field === 'age' ? { min: value?.min, max: value?.max } : value,
    ...(excerpt ? { excerpt: { quote: excerpt.quote } } : {})
  }
}

function snapshotOrigin(trace) {
  if (!trace || typeof trace.requestId !== 'string' || !requestIdPattern.test(trace.requestId) ||
      !['fixture', 'live'].includes(trace.mode) ||
      (trace.provider !== undefined && !['ollama', 'qwen'].includes(trace.provider))) return null
  return { requestId: trace.requestId, mode: trace.mode, ...(trace.provider ? { provider: trace.provider } : {}) }
}

function validatedTask({ conditions, queue, trace }) {
  if (!Array.isArray(conditions) || !queueNames.includes(queue)) return null
  const saved = conditions.map(snapshotCondition)
  if (saved.some(item => !item) || validateRecruitmentConditions(saved)) return null
  const hasOrigin = saved.some(item => item.excerpt)
  const origin = hasOrigin ? snapshotOrigin(trace) : null
  if (hasOrigin && !origin) return null
  if (saved.some(item => item.source === 'ai' && origin?.mode !== 'live' ||
    item.source === 'ai-fixture' && origin?.mode !== 'fixture')) return null
  return { conditions: saved, queue, trace: origin }
}

export function writePrescreenTask(storage, key, task) {
  if (!key) return 'unavailable'
  const saved = validatedTask(task)
  if (!saved) return 'invalid'
  const record = JSON.stringify({
    schemaVersion, ruleVersion, datasetVersion: PRESCREEN_CASE_VERSION_V2, scope: key, ...saved
  })
  if (record.length > limit) return 'invalid'
  try { storage.setItem(key, record) } catch { return 'unavailable' }
  return 'ready'
}

export function readPrescreenTask(storage, key) {
  if (!key) return { status: 'unavailable' }
  let raw
  try { raw = storage.getItem(key) } catch { return { status: 'unavailable' } }
  if (raw === null) return { status: 'empty' }
  if (typeof raw !== 'string' || raw.length > limit) return { status: 'invalid' }
  let record
  try { record = JSON.parse(raw) } catch { return { status: 'invalid' } }
  if (!record || record.scope !== key) return { status: 'invalid' }
  if (record.schemaVersion !== schemaVersion || record.ruleVersion !== ruleVersion ||
      record.datasetVersion !== PRESCREEN_CASE_VERSION_V2) return { status: 'stale' }
  const task = validatedTask(record)
  return task ? { status: 'ready', task } : { status: 'invalid' }
}
