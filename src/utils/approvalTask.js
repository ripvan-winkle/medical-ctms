import { ROLE_LIST, canEdit } from '../data/roleMenuMatrix.js'
import { findUniqueApplication } from './applicationDrafts.js'

/** New flows use application ID; older demo flows already use a project number. */
export function approvalProjectNo(task, applications) {
  const key = String(task?.businessKey || '')
  if (!key) return ''
  if (!key.startsWith('APP-')) return key
  const application = findUniqueApplication(applications, key)
  return application?.projectNo && application.projectNo !== '待生成' ? application.projectNo : ''
}

/** Resolve only a currently available task that the enclosing menu allows. */
export function findApprovalTask(tasks, record, allowed) {
  if (!allowed || record === null || record === undefined || String(record) === '') return null
  const matches = tasks.filter(task => task.id != null && String(task.id) === String(record))
  return matches.length === 1 ? matches[0] : null
}

export function isApprovalTaskActionable(task) {
  return !!task && task.status !== '已完成'
}

/** A project can legitimately have multiple pending tasks; only auto-open one unambiguous task. */
export function findApprovalTasksForProject(tasks, projectNo) {
  if (!projectNo) return []
  return tasks.filter(task => (task.projectNo ?? task.businessKey) === projectNo && isApprovalTaskActionable(task))
}

/** Matrix roles use edit permission; legacy roles retain the existing menu behavior. */
export function canEditProjectApproval(role) {
  return !ROLE_LIST.includes(role) || canEdit('project.approval', role)
}
