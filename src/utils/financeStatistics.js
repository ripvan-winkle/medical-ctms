/** Keep the actual rate visible while constraining only the progress bar. */
export function financeProgress(actual, target) {
  const total = Number(actual), base = Number(target)
  if (!Number.isFinite(total) || total < 0 || !Number.isFinite(base) || base <= 0) return { rate: null, barRate: 0 }
  const rate = Math.round(total / base * 100)
  return { rate, barRate: Math.min(100, rate) }
}

export function financeSubjectStats(subjects, expenses) {
  const map = new Map()
  subjects.forEach(s => {
    const budget = s.budget === null || s.budget === undefined || s.budget === '' || !Number.isFinite(Number(s.budget)) ? null : Number(s.budget)
    map.set(s.name, { name: s.name, budget, used: 0, pending: 0, count: 0 })
  })
  expenses.forEach(e => {
    if (!map.has(e.subject)) map.set(e.subject, { name: e.subject, budget: null, used: 0, pending: 0, count: 0 })
    const row = map.get(e.subject)
    row.count += 1
    if (['审批通过', '已支付'].includes(e.status)) row.used += Number(e.amount || 0)
    else if (e.status === '待审批') row.pending += Number(e.amount || 0)
  })
  return [...map.values()].map(row => ({ ...row, remain: row.budget === null ? null : row.budget - row.used, ...financeProgress(row.used, row.budget) })).sort((a, b) => b.used - a.used)
}
