/** Percentage is undefined when no positive target has been set. */
export function enrollmentProgress(planned, enrolled) {
  const target = Number(planned)
  const actual = Number(enrolled)
  if (!Number.isFinite(target) || target <= 0 || !Number.isFinite(actual) || actual < 0) return { rate: null, barRate: 0 }
  const rate = Math.round(actual / target * 100)
  return { rate, barRate: Math.min(100, rate) }
}

/** Return the latest event for the current status, never an unrelated history entry. */
export function subjectCurrentStatusEvent(subject) {
  return [...(subject.history || [])].reverse().find(item => item.status === subject.status) || null
}

export function subjectStatusReason(subject) {
  const entry = subjectCurrentStatusEvent(subject)
  const reason = entry ? entry.reason : subject.exitReason
  const text = String(reason || '').trim()
  return !text || ['新增试验参与者', '批量导入', '模拟批量导入'].includes(text) ? '' : text
}

/** Only a reason for the current terminal status resolves the risk. */
export function subjectNeedsAttention(subject) {
  if (subject.status === '筛选中') return true
  if (!['退出', '筛选失败'].includes(subject.status)) return false
  return !subjectStatusReason(subject)
}
