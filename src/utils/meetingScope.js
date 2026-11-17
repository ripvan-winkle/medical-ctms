/** Meeting records are keyed by project number, so ambiguous or provisional numbers cannot be scoped safely. */
export function hasUniqueMeetingProject(projects, projectId, projectNo) {
  const number = String(projectNo || '').trim()
  if (!projectId || !number || number === '待生成') return false
  if (projects.filter(project => project.id != null && String(project.id) === String(projectId)).length !== 1) return false
  const matches = projects.filter(project => String(project.projectNo || '').trim() === number)
  return matches.length === 1 && String(matches[0].id) === String(projectId)
}
export function meetingForScope(rows, record, allowed) {
  if (!allowed || record == null || String(record) === '') return null
  if (Array.isArray(record)) return null
  const matches = rows.filter(row => row.id != null && String(row.id) === String(record))
  return matches.length === 1 ? matches[0] : null
}
