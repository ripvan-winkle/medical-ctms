import { ROLE_LIST, canEdit } from '../data/roleMenuMatrix.js'

/** Multiple returns may share a business key; links use the process-instance ID. */
export function findReturnedInstance(rows, id, allowed) {
  if (!allowed || id == null || String(id) === '') return null
  const matches = rows.filter(row => row.instanceId != null && String(row.instanceId) === String(id))
  return matches.length === 1 ? matches[0] : null
}
export function findEditableReturnedApplication(applications, applicationId, allowed) {
  if (!allowed || applicationId == null || String(applicationId) === '') return null
  const matches = applications.filter(row => row.id != null && String(row.id) === String(applicationId))
  return matches.length === 1 && ['草稿', '待受理', '已退回'].includes(matches[0].status) ? matches[0] : null
}

export function canEditProjectMenu(role, menu) {
  return !ROLE_LIST.includes(role) || canEdit(`project.${menu}`, role)
}
