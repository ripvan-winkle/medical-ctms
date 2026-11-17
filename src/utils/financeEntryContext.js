/** Keep the opening context until the editor closes or changes mode. */
export function nextFinanceEntryContext(current, { mode, allowed, projectNo, role, contracts, subjects, scopeKey = '' }) {
  if (!mode) return null
  if (current?.mode === mode) return current
  if (!allowed) return null
  return { mode, projectNo, role, scopeKey, contracts: JSON.stringify(contracts), subjects: JSON.stringify(subjects) }
}

export function financeEntryContextValid({ context, mode, allowed, projectNo, role, payload, contracts, subjects, scopeKey = '' }) {
  return !!context && context.mode === mode && !!allowed && !!projectNo && context.projectNo === projectNo && context.role === role && (context.scopeKey || '') === scopeKey && payload?.projectNo === projectNo && context.contracts === JSON.stringify(contracts) && (mode !== 'expense' || context.subjects === JSON.stringify(subjects))
}
