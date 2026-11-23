import { shallowRef } from 'vue'
import { interviewEvidence, resolveInterviewEvidence } from './interviewProjectEvidence.js'
import { projectRows } from './projectManagement.js'
import { financeSessionContracts } from './financeSessionStore.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { dayText, nowTextSec } from '../utils/datetime.js'
import { keepItem } from '../composables/useMenuAccess.js'
import { canEditProjectMenu } from '../utils/returnedInstance.js'
import { canEditProjectApproval } from '../utils/approvalTask.js'
import { isInterviewReplay } from '../utils/interviewScenario.js'
import { readInterviewTabState, writeInterviewTabState } from '../utils/interviewSessionStorage.js'
import { currentAccount, defaultRolePermissionKeys } from './platformManagement.js'

const historicalApplication = interviewEvidence.applications[0]
export const INTERVIEW_APPLICATION = historicalApplication.id
export const INTERVIEW_PROJECT = historicalApplication.projectNo
export const INTERVIEW_HISTORICAL_START = interviewEvidence.startup.date
export const interviewApplicationRoute = { path: '/project', query: { view: 'application', detail: 'interview-case', record: INTERVIEW_APPLICATION } }
export const interviewApprovalRoute = { path: '/project', query: { view: 'approval', detail: 'interview-approval', record: INTERVIEW_APPLICATION } }

export const centerChecks = [
  { key: 'team', label: '中心与研究团队', detail: '核对中心授权与人员培训' },
  { key: 'protocol', label: '方案与访视', detail: '核对同一方案版本的启动培训及访视安排' },
  { key: 'drug', label: '药品与物资', detail: '核对发放前的药品与物资就绪状态' }
]
export const sampleVariants = [
  { key: 'complete', label: '原始合成证据' },
  { key: 'ethics-missing', label: '缺伦理批件' },
  { key: 'ethics-mismatch', label: '伦理方案错版' },
  { key: 'contract-inactive', label: '主合同未生效' }
]
const actionLabels = {
  returned: '退回补件', revised: '补件并重新提交', approved: '批准立项',
  center: '中心准备核对', sample: '切换合成证据样本', launched: '模拟中心启动'
}
const statuses = {
  submitted: { label: '审批中', phase: '待机构审批', next: '机构办退回并记录缺件' },
  returned: { label: '已退回', phase: '退回补件', next: '申请人补件并重新提交' },
  revised: { label: '审批中', phase: '修订版待审批', next: '机构办复核并批准' },
  approved: { label: '已通过', phase: '启动准备', next: '项目组核对批件、合同及中心准备' },
  launched: { label: '已通过', phase: '本次模拟已启动', next: '回看本次中心启动记录' }
}
export function newInterviewSession() {
  return { status: 'submitted', revision: 1, events: [], checked: {}, sample: 'complete' }
}

export function interviewProgress(state) {
  return { ...statuses[state.status], revision: state.revision, protocolVersion: state.revision > 1 ? historicalApplication.protocolVersion : 'V1.0' }
}

export function interviewStartupChecks(state, projects, contracts, asOf) {
  const progress = interviewProgress(state)
  const app = { ...historicalApplication, protocolVersion: progress.protocolVersion }
  const source = {
    ...interviewEvidence,
    applications: [app],
    ethics: state.sample === 'ethics-missing' ? [] : interviewEvidence.ethics.map(row =>
      state.sample === 'ethics-mismatch' ? { ...row, protocolVersion: 'V1.0' } : row)
  }
  const contractRows = state.sample === 'contract-inactive' ? contracts.map(row =>
    row.contractNo === app.contractNo && row.projectNo === app.projectNo ? { ...row, status: '审批中' } : row) : contracts
  const evidence = resolveInterviewEvidence(INTERVIEW_PROJECT, projects, contractRows, source, asOf)
  const isApproved = ['approved', 'launched'].includes(state.status)
  const ethic = source.ethics[0]
  return [
    { key: 'approval', label: '同一申请修订与批准', ok: isApproved && !!evidence.institution,
      reason: isApproved ? evidence.institution ? `${evidence.institution.id} · ${evidence.institution.date}` : '院内批准记录缺失或无效' : `${INTERVIEW_APPLICATION} 第 ${progress.revision} 版尚未通过` },
    { key: 'ethics', label: '伦理批件', ok: !!evidence.ethics,
      reason: evidence.ethics ? `${evidence.ethics.approvalNo} · ${evidence.ethics.protocolVersion} · ${evidence.ethics.approvedAt}`
        : !ethic ? '缺少伦理批件' : ethic.protocolVersion !== progress.protocolVersion ? `批件方案 ${ethic.protocolVersion} 与申请方案 ${progress.protocolVersion} 不符`
        : '伦理批件过期、尚未生效、重复或归属无效' },
    { key: 'contract', label: '主合同', ok: !!evidence.contract,
      reason: evidence.contract ? `${app.contractNo} · ${evidence.contract.approvedAt} 生效`
        : state.sample === 'contract-inactive' ? '主合同尚未生效' : '有效主合同缺失、重复、跨项目或尚未生效' },
    ...centerChecks.map(item => ({ ...item, ok: state.checked[item.key] === true,
      reason: state.checked[item.key] ? `已按 ${progress.protocolVersion} 核对` : `待核对：${item.detail}` }))
  ]
}

export function interviewActionPermissions(role) {
  return {
    canRevise: !!role && keepItem(role, 'project', { key: 'application' }) && canEditProjectMenu(role, 'application'),
    canApprove: !!role && keepItem(role, 'project', { key: 'approval' }) && canEditProjectApproval(role),
    canStart: !!role && keepItem(role, 'startup', { key: 'startup-prep' }) && (defaultRolePermissionKeys[role] || []).includes('startup.startup-prep.edit')
  }
}

export function transitionInterviewSession(state, action, context) {
  const { role, account, checks, time } = context
  if (!account || !role || !action || !time) return null
  const { canRevise, canApprove, canStart } = interviewActionPermissions(role)
  const { kind, key } = action
  const note = typeof action.note === 'string' ? action.note.trim() : ''
  if (kind === 'reset') return canRevise && canApprove ? newInterviewSession() : null
  let changes, detail = note
  if (kind === 'returned' && canApprove && ['submitted', 'revised'].includes(state.status) && note && note.length <= 300) {
    changes = { status: 'returned' }
  } else if (kind === 'revised' && canRevise && state.status === 'returned' && note && note.length <= 300) {
    changes = { status: 'revised', revision: state.revision + 1, checked: {} }
  } else if (kind === 'approved' && canApprove && state.status === 'revised') {
    changes = { status: 'approved' }
  } else if (kind === 'center' && canStart && state.status === 'approved' && centerChecks.some(item => item.key === key)) {
    const checked = !state.checked[key]
    changes = { checked: { ...state.checked, [key]: checked } }
    detail = `${centerChecks.find(item => item.key === key).label} · ${checked ? '已核对' : '撤销核对'}`
  } else if (kind === 'sample' && canStart && state.status === 'approved' && key !== state.sample && sampleVariants.some(item => item.key === key)) {
    changes = { sample: key }
    detail = sampleVariants.find(item => item.key === key).label
  } else if (kind === 'launched' && canStart && state.status === 'approved' && checks?.length === 3 + centerChecks.length && checks.every(item => item.ok)) {
    changes = { status: 'launched' }
  } else return null
  return { ...state, ...changes, events: [...state.events, {
    kind, label: actionLabels[kind], account, role, time, detail, revision: changes.revision ?? state.revision
  }] }
}

export const startedInterviewSnapshot = Object.freeze({
  status: 'launched', revision: 2, events: [], checked: Object.freeze({ team: true, protocol: true, drug: true }), sample: 'complete'
})
export const interviewSession = shallowRef(readInterviewTabState(currentAccount, 'approval-replay', value =>
  !!value && Object.hasOwn(statuses, value.status) && Number.isSafeInteger(value.revision) && value.revision >= 1 &&
  value.checked && Array.isArray(value.events) && sampleVariants.some(sample => value.sample === sample.key), newInterviewSession))
export function interviewSessionForRoute(route) {
  return isInterviewReplay(route) ? interviewSession.value : startedInterviewSnapshot
}

export function currentInterviewProject() {
  const project = projectRows.find(item => item.projectNo === INTERVIEW_PROJECT)
  return project && hasUniqueMeetingProject(projectRows, project.id, INTERVIEW_PROJECT) ? project : null
}

export function getInterviewChecks(route, asOf = dayText()) {
  return interviewStartupChecks(interviewSessionForRoute(route), projectRows, financeSessionContracts.value, asOf)
}

const replayActions = {
  application: ['revised', 'reset'],
  approval: ['returned', 'approved'],
  'startup-prep': ['center', 'sample', 'launched']
}
export function updateInterviewSession(expected, action, role, account, route) {
  if (!isInterviewReplay(route) || !replayActions[route.query.view]?.includes(action?.kind) || account !== currentAccount || interviewSession.value !== expected || !currentInterviewProject()) return false
  const next = transitionInterviewSession(expected, action, {
    role, account, checks: action.kind === 'launched' ? getInterviewChecks(route) : null, time: nowTextSec()
  })
  if (!next || !writeInterviewTabState(account, 'approval-replay', next)) return false
  interviewSession.value = next
  return true
}
