export function enrollmentPlanSource(rows, projectNo) {
  const matches = rows.filter(row => row.projectNo === projectNo && projectNo)
  return matches.length === 1 ? matches[0] : null
}

export function enrollmentPlanDraftError({ source, projectNo, openedProject, snapshot, draft, allowed }) {
  if (!allowed || !projectNo || projectNo !== openedProject || !source || source.projectNo !== projectNo || JSON.stringify(source) !== snapshot) return '项目、权限或入组计划已变化，请重新打开'
  const validCount = n => n !== null && n !== '' && n !== undefined && Number.isInteger(Number(n)) && Number(n) >= 0
  const months = draft?.months || []
  const seen = new Set()
  for (const month of months) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month.month || '')) || seen.has(month.month)) return '月份格式应为 YYYY-MM，且不能重复'
    seen.add(month.month)
    if (![month.planned, month.enrolled].every(validCount)) return '月度人数应为非负整数'
  }
  if (![draft.planned, draft.enrolled].every(validCount)) return '入组人数应为非负整数'
  return ''
}
