export function matchingVisitWindowRules(visit, rules) {
  return rules.filter(rule => rule.group === visit.visitGroup && rule.visit === visit.visitName)
}

export function visitBatchLabel(visit) {
  return `${visit.screenNo || '—'} / ${visit.visitGroup || '—'} / ${visit.visitName || '—'} / 原计划 ${visit.plannedDate || '—'}`
}
