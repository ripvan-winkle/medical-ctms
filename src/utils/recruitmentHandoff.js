import { canUseInterviewExecution } from './interviewScenario.js'
import { evaluateEvidenceRule, overallEvidenceOutcome } from './projectEvidenceChecks.js'
import { keepItem } from '../composables/useMenuAccess.js'
import { defaultRolePermissionKeys, getUserProjectRoles, userRows } from '../data/platformManagement.js'
import { recruitmentMenuRoles } from '../data/sidebarMenus.js'

export const HANDOFF = Object.freeze({
  projectId: '1', projectNo: 'CTMS-2026-001', candidate: 'CAND-SYN-001-01', detail: 'recruitment-handoff',
  sources: [
    { id: 'TUM-SYN-001-R1', facts: { pathology: 'solid' }, date: '2026-11-10', location: '合成病例 · 诊断登记', quote: '合成组织病理登记为实体瘤。试验预筛分层字段待补录。' },
    { id: 'TUM-SYN-001-R2', facts: { stratum: 'L1' }, date: '2026-11-12', location: '合成补证 · 分层登记', quote: '本次补录的演示分层字段为 L1。' }
  ]
})

export const handoffStatus = Object.freeze({ draft: '待提交', pending: '待研究者复核', needsEvidence: '待补证', reviewed: '已记录研究者复核' })
export const handoffOutcome = Object.freeze({ pending: '资料不足待复核', met: '满足本次模拟预筛条件', conflict: '发现模拟条件冲突' })
export const handoffActions = Object.freeze({
  submit: '提交复核', requestEvidence: '要求补证', supplement: '补证并重算',
  review: '记录复核结论', changeCondition: '切换条件版本并重算', reset: '重置合成候选'
})

export function handoffAccess({ scoped, scopeValid, projectId, projectNo, view, role, account, replay }) {
  if (replay || !scoped || !scopeValid || projectId !== HANDOFF.projectId || projectNo !== HANDOFF.projectNo ||
      typeof account !== 'string' || !account || !getUserProjectRoles(account, projectId).includes(role)) return false
  const user = userRows.find(item => item.account === account && item.status === '启用')
  if (!user?.projectRoles.some(item => [projectId, projectNo].includes(String(item.projectId)))) return false
  const assigned = view === 'screening' ? role === 'CRC' : view === 'review' && ['PI', 'Sub-I'].includes(role)
  return assigned && keepItem(role, 'recruitment', { key: view }, recruitmentMenuRoles) &&
    (defaultRolePermissionKeys[role] || []).includes(`recruitment.${view}.edit`)
}

export function createHandoffState(epoch) {
  return { epoch, revision: 1, condition: 'C1', evidence: 'E1', status: 'draft', confirmation: null, history: [] }
}
export const handoffRevision = state => `${state.epoch}.${state.revision}`
export const handoffSources = state => state.evidence === 'E2' ? HANDOFF.sources : HANDOFF.sources.slice(0, 1)
export const handoffRequiredValue = state => state.condition === 'C1' ? 'L1' : 'L2'
export function evaluateHandoff(state) {
  const rules = [{ field: 'pathology', value: 'solid' }, { field: 'stratum', value: handoffRequiredValue(state) }]
  const records = handoffSources(state)
  return overallEvidenceOutcome(rules.map(rule => evaluateEvidenceRule(rule, records)))
}

export function lookupHandoff(state, context, query = {}) {
  if (!handoffAccess(context) || query.view !== context.view || query.detail !== HANDOFF.detail ||
      query.record !== HANDOFF.candidate) return 'denied'
  if (typeof query.rev !== 'string' || query.rev !== handoffRevision(state)) return 'stale'
  return 'current'
}

export function allowedHandoffActions(state, context) {
  if (!handoffAccess(context) || (context.day ?? 'execution') !== 'execution' || !canUseInterviewExecution(context, 'execution')) return []
  if (context.view === 'review') {
    if (state.status !== 'pending') return []
    return evaluateHandoff(state) === 'pending' ? ['requestEvidence'] : ['review']
  }
  const actions = ['reset']
  if (state.status === 'draft') actions.unshift('submit')
  if (state.evidence === 'E1' && ['draft', 'needsEvidence'].includes(state.status)) actions.unshift('supplement')
  if (state.condition === 'C1') actions.splice(-1, 0, 'changeCondition')
  return actions
}

export function applyHandoff(state, context, operation, at) {
  if (lookupHandoff(state, context, operation.query) !== 'current' ||
      operation.rev !== operation.query.rev ||
      operation.actor !== context.account || operation.role !== context.role ||
      !allowedHandoffActions(state, context).includes(operation.action)) return null
  if (operation.action === 'reset') return { ...createHandoffState(state.epoch), revision: state.revision + 1 }

  const reason = typeof operation.reason === 'string' ? operation.reason.trim() : ''
  if (!reason || reason.length > 300) return null

  const next = { ...state, revision: state.revision + 1 }
  switch (operation.action) {
    case 'submit':
      next.status = 'pending'
      break
    case 'requestEvidence':
      next.status = 'needsEvidence'
      next.confirmation = null
      break
    case 'supplement':
      next.evidence = 'E2'
      next.status = 'draft'
      next.confirmation = null
      break
    case 'review':
      next.status = 'reviewed'
      next.confirmation = evaluateHandoff(next)
      break
    case 'changeCondition':
      next.condition = 'C2'
      next.status = 'draft'
      next.confirmation = null
      break
  }

  const event = {
    action: operation.action, actor: context.account, role: context.role, at, reason,
    condition: next.condition, evidence: next.evidence, revision: next.revision,
    previousOutcome: evaluateHandoff(state), previousEvidence: state.evidence, previousCondition: state.condition,
    outcome: evaluateHandoff(next), confirmed: next.confirmation,
    replacedConfirmation: state.confirmation !== null && next.confirmation === null
  }
  return { ...next, history: [...state.history, event] }
}
