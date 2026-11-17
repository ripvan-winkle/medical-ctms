export function uniqueApprovalRecord(rows, projectNo, id) {
  if (!projectNo || id === null || id === undefined || id === '') return null
  const matches = rows.filter(row => row.projectNo === projectNo && String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}
export function approvalRecordContextValid({ rows, projectNo, role, allowed, row, context, inherited = null }) {
  return !!context && !!allowed && projectNo === context.projectNo && role === context.role && uniqueApprovalRecord(rows, projectNo, context.id) === row && JSON.stringify(row) === context.snapshot && JSON.stringify(inherited) === context.inheritedSnapshot
}
