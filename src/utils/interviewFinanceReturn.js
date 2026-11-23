import { APPROVAL_REPLAY, replayLocation } from './interviewScenario.js'

// Fixed internal source keys only; no caller-provided URL is accepted.
const STARTUP_SOURCES = new Set(['institution-review', 'ethics-review', 'contract-budget', 'startup-prep'])
export function interviewFinanceSource(route, projectId) {
  if (!route || String(projectId) !== '1') return ''
  const q = route.query || {}
  if (route.path === '/project' && q.view === 'application' && q.detail === 'interview-case' && q.record === 'DEMO-APP-001') return 'application'
  if (route.path === '/workspace/1/startup' && typeof q.view === 'string' && STARTUP_SOURCES.has(q.view) && !Object.hasOwn(q, 'detail') && !Object.hasOwn(q, 'record')) return q.view
  return ''
}
export function interviewFinanceReturn({ source, stateSource, scenario, stateReplay, projectId, projectNo, record, contractNo, evidenceValid, canAccess }) {
  if (typeof source !== 'string' || source !== stateSource || String(projectId) !== '1' || projectNo !== 'CTMS-2026-001' || record !== '101' || contractNo !== 'HT-KX301-2026-01' || !evidenceValid || typeof canAccess !== 'function') return null
  let target
  if (source === 'application') target = { path:'/project', query:{ view:'application', detail:'interview-case', record:'DEMO-APP-001' } }
  else if (STARTUP_SOURCES.has(source)) target = { path:'/workspace/1/startup', query:{ view:source } }
  else return null
  if (scenario === APPROVAL_REPLAY && stateReplay === true) target = replayLocation(target)
  return canAccess(target) ? target : null
}
