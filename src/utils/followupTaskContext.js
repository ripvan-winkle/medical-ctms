export function followupTaskContextValid(context, { allowed, validScope, projectNo, role, type }) {
  return Boolean(context && allowed && validScope && context.projectNo === projectNo && context.role === role && context.type === type)
}

export function followupCompletionContextValid(context, { allowed, validScope, projectNo, role, type, path, rows }) {
  if (!followupTaskContextValid(context, { allowed, validScope, projectNo, role, type }) || context.path !== path) return false
  const matches = rows.filter(row => String(row.id) === String(context.row.id) && row.taskNo === context.row.taskNo)
  return matches.length === 1 && matches[0] === context.row && JSON.stringify(context.row) === context.snapshot && ['待随访', '随访中'].includes(context.row.status)
}
