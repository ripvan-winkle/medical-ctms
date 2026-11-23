export function evaluateEvidenceRule(rule, records) {
  const sources = records.filter(record => Object.hasOwn(record.facts, rule.field))
  const values = [...new Set(sources.map(record => record.facts[rule.field]))]
  const outcome = values.length !== 1 ? 'pending' : values[0] === rule.value ? 'met' : 'conflict'
  const reason = values.length === 0 ? '缺少字段的原文证据' : values.length > 1 ? '多份原文记录互相矛盾' : outcome === 'met' ? '证据与条件一致' : '明确证据与条件冲突'
  return { ...rule, outcome, reason, values, sources }
}

export function overallEvidenceOutcome(checks) {
  if (checks.some(check => check.outcome === 'conflict')) return 'conflict'
  return checks.some(check => check.outcome === 'pending') ? 'pending' : 'met'
}
