import { canUseInterviewExecution } from './interviewScenario.js'
import { CRITERIA_VERSIONS } from '../data/recruitmentCriteria.js'
import { defaultRolePermissionKeys, getUserProjectRoles, userRows } from '../data/platformManagement.js'
import { keepItem } from '../composables/useMenuAccess.js'
import { recruitmentMenuRoles } from '../data/sidebarMenus.js'
import { HANDOFF, handoffSources } from './recruitmentHandoff.js'
import { evaluateEvidenceRule, overallEvidenceOutcome } from './projectEvidenceChecks.js'
import { projectFields } from './projectPrescreenDraft.js'

export const projectPrescreenVersion = {
  protocol: 'V2.0', amendment: '修订 A1', criteria: 'v2.0', dataset: 'TUM-001-v1'
}
export function projectProtocolAvailable() {
  const published = CRITERIA_VERSIONS.filter(record => record.status === '已发布')
  return published.length === 1 && published[0].v === projectPrescreenVersion.criteria
}
export function projectPrescreenAccess({ account, role, projectId, projectNo, scopeValid }) {
  if (!scopeValid || projectId !== HANDOFF.projectId || projectNo !== HANDOFF.projectNo) return false
  return userRows.some(user => user.account === account && user.status === '启用' &&
    (user.systemRoles?.includes(role) || user.projectRoles.some(item => [projectId, projectNo].includes(String(item.projectId))))) &&
    getUserProjectRoles(account, projectId).includes(role) &&
    keepItem(role, 'recruitment', { key: 'screening' }, recruitmentMenuRoles)
}
export function canRunProjectPrescreen(context) {
  return projectPrescreenAccess(context) && canUseInterviewExecution(context, 'execution') && (context.day ?? 'execution') === 'execution' &&
    (defaultRolePermissionKeys[context.role] || []).includes('recruitment.screening.edit') && projectProtocolAvailable()
}

function source(number, part, quote, facts) {
  return { id: `TUM-SYN-${number}-${part}`, date: '2026-11-10', location: '001 合成病例 · 诊断与分层登记', quote, facts }
}
const fixtureCases = [
  { id: 'TUM-SYN-002', sources: [source('002', 'R1', '合成病理支持实体瘤。演示分层记录为 L1。', { pathology: 'solid', stratum: 'L1' })] },
  { id: 'TUM-SYN-003', sources: [source('003', 'R1', '合成病理支持实体瘤。演示分层记录为 L2。', { pathology: 'solid', stratum: 'L2' })] },
  { id: 'TUM-SYN-004', sources: [source('004', 'R1', '演示分层登记为 L1。病理报告尚未归档。', { stratum: 'L1' })] },
  { id: 'TUM-SYN-005', sources: [
    source('005', 'R1', '合成病理支持实体瘤。首份演示分层记录为 L1。', { pathology: 'solid', stratum: 'L1' }),
    source('005', 'R2', '另一份合成登记记载演示分层为 L2，尚未完成核对。', { stratum: 'L2' })
  ] },
  { id: 'TUM-SYN-006', sources: [source('006', 'R1', '合成病理明确为非实体瘤。演示分层记录为 L1。', { pathology: 'nonSolid', stratum: 'L1' })] }
]
export function projectCases(evidence) {
  if (!['E1', 'E2'].includes(evidence)) return []
  return [{ id: HANDOFF.candidate, sources: handoffSources({ evidence }) }, ...fixtureCases]
}
export function projectRulesValid(rules) {
  return Array.isArray(rules) && rules.length > 0 && rules.length <= 2 &&
    new Set(rules.map(rule => rule?.field)).size === rules.length &&
    rules.every(rule => rule && Object.hasOwn(projectFields, rule.field) && rule.operator === 'equals' &&
      projectFields[rule.field].allowed.includes(rule.value))
}
export function evaluateProjectPrescreen(rules, evidence) {
  if (!projectRulesValid(rules)) return []
  return projectCases(evidence).map(row => {
    const checks = rules.map(rule => evaluateEvidenceRule(rule, row.sources))
    const outcome = overallEvidenceOutcome(checks)
    return { ...row, outcome, checks }
  })
}

export function projectTaskKey(account, projectNo, protocol) {
  return `ctms:project-prescreen:${JSON.stringify([account, projectNo, protocol])}`
}

export function readProjectTask(storage, account, projectNo, protocol) {
  try {
    const record = JSON.parse(storage?.getItem(projectTaskKey(account, projectNo, protocol)))
    if (account && projectNo === HANDOFF.projectNo && protocol === projectPrescreenVersion.protocol && record?.account === account && record.projectNo === projectNo && record.protocol === protocol &&
        record.criteria === projectPrescreenVersion.criteria && record.dataset === projectPrescreenVersion.dataset && ['E1', 'E2'].includes(record.evidence) &&
        projectRulesValid(record.rules) && typeof record.savedAt === 'string') return record
  } catch { /* Storage may be unavailable. */ }
  return null
}

export function writeProjectTask(storage, context, run) {
  if (!canRunProjectPrescreen(context) || !run || !projectRulesValid(run.rules) || !['E1', 'E2'].includes(run.evidence)) return false
  const record = { ...run, account: context.account, projectNo: context.projectNo,
    protocol: projectPrescreenVersion.protocol, criteria: projectPrescreenVersion.criteria, dataset: projectPrescreenVersion.dataset, savedAt: new Date().toISOString() }
  try {
    if (!storage) return false
    storage.setItem(projectTaskKey(record.account, record.projectNo, record.protocol), JSON.stringify(record))
    return true
  } catch { return false }
}
