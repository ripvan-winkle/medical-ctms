/** Recheck the same scoped application after an asynchronous confirmation. */
export function canTransitionRemoteApplication({ allowed, projectNo, openedProject, rows, row, snapshot, expectedStatus }) {
  return Boolean(allowed && projectNo && projectNo === openedProject && row && row.projectNo === projectNo && rows.filter(item => item.id === row.id && item.requestNo === row.requestNo).length === 1 && rows.includes(row) && row.status === expectedStatus && JSON.stringify(row) === snapshot)
}

export function activeRemoteAuthorization(rows, projectNo, role, user, now) {
  if (!projectNo || !role || !user) return null
  return rows.find(item => item.status === '有效' && item.projectNo === projectNo && item.requestedRole === role && item.applicant === user && item.accessStart <= now && item.accessEnd >= now) || null
}
