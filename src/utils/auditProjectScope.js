/** Unattributed audit entries must not be assigned to an arbitrary project. */
export function auditRowsForProject(rows, projectNo, validScope) {
  if (!validScope || !projectNo) return []
  return rows.filter(row => row.projectNo === projectNo)
}
