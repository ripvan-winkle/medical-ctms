import { interviewEvidence } from '../data/interviewProjectEvidence.js'
import { executionDate, executionIdentity as x } from './interviewExecutionRoutes.js'

export const APPROVAL_REPLAY = 'approval-replay'
export const approvedInterviewVersion = interviewEvidence.applications[0].protocolVersion
export const approvedInterviewStartupDate = interviewEvidence.startup.date

export function replayRequested(route) {
  return [route?.query?.scenario].flat().includes(APPROVAL_REPLAY)
}
export function replayLocation(location) {
  return { ...location, query: { ...location.query, scenario: APPROVAL_REPLAY } }
}
export function isInterviewReplay(route) {
  if (route?.query?.scenario !== APPROVAL_REPLAY) return false
  const { path, query } = route
  if (path === '/project') return query.record === 'DEMO-APP-001' &&
    (query.view === 'application' && query.detail === 'interview-case' ||
     query.view === 'approval' && query.detail === 'interview-approval')
  return path === `/workspace/${x.projectId}/startup` && query.view === 'startup-prep' &&
    !Object.hasOwn(query, 'detail') && !Object.hasOwn(query, 'record')
}

export function approvedInterviewScenario(day, source = interviewEvidence) {
  if (!Object.hasOwn(executionDate, day)) return false
  const date = executionDate[day]
  const { applications, institutions, ethics, startup } = source
  const single = (list, condition) => {
    const rows = Array.isArray(list) ? list.filter(condition) : []
    return rows.length === 1 ? rows[0] : null
  }
  const application = single(applications, row => row?.id === 'DEMO-APP-001')
  const institution = single(institutions, row => row?.id === application?.institutionId)
  const approval = single(ethics, row => row?.id === application?.ethicsId)
  return application?.projectNo === x.projectNo && application.status === '已批准' && application.protocolVersion === approvedInterviewVersion &&
    institution?.projectNo === x.projectNo && institution.status === '已批准' && institution.date <= startup?.date &&
    approval?.projectNo === x.projectNo && approval.status === '已批准' && approval.protocolVersion === approvedInterviewVersion &&
    approval.approvedAt <= startup?.date && date <= approval.validTo &&
    startup?.projectNo === x.projectNo && startup.status === '已启动（合成快照）' && startup.date <= date
}
export function canUseInterviewExecution(context, day) {
  return !context?.replay && approvedInterviewScenario(day)
}
export function interviewScenarioFor(state) {
  const day = state.day
  const decision = day === 'closing' && state.decision?.projectNo === x.projectNo &&
    state.decision.centerId === x.centerId && state.decision.id === x.close ? state.decision : null
  return {
    day, date: executionDate[day], protocol: approvedInterviewVersion, startupDate: approvedInterviewStartupDate,
    label: day === 'closing' ? '关中心核对日' : '执行日',
    // The fixed center B remains active after the decision for center A.
    projectPhase: '实施阶段',
    centerA: decision ? '已关闭' : '已启动',
    centerB: '实施中'
  }
}
