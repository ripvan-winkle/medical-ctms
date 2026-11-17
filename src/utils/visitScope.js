/** Resolve a displayed visit against the authoritative store and current project. */
export function findScopedVisit(visits, row, projectNo, allowed) {
  if (!allowed || !projectNo || row?.id == null || row.projectNo !== projectNo) return null
  const matches = visits.filter(visit => String(visit.id) === String(row.id) && visit.projectNo === projectNo)
  return matches.length === 1 ? matches[0] : null
}
export function subjectBelongsToVisitProject(subjects, screenNo, projectNo) {
  if (!screenNo || !projectNo) return false
  const matches = subjects.filter(subject => subject.screenNo === screenNo)
  return matches.length === 1 && matches[0].projectNo === projectNo
}
export function visitAuditForProject(rows, projectNo, allowed) {
  return allowed && projectNo ? rows.filter(row => row.projectNo === projectNo) : []
}

export function validVisitDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
