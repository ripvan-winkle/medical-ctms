export function scopedSafetyEvent(rows, projectNo, eventNo) {
  if (!projectNo || !eventNo) return null
  const matches = rows.filter(row => row.projectNo === projectNo && String(row.eventNo) === String(eventNo))
  return matches.length === 1 ? matches[0] : null
}
export function safetyProcessEvent(rows, projectNo, eventNo, view, allowed) {
  if (!allowed || !['events', 'sae', 'susar'].includes(view)) return null
  const row = scopedSafetyEvent(rows, projectNo, eventNo)
  if (!row || rows.filter(item => item.eventNo === row.eventNo).length !== 1) return null
  if (view === 'sae' && row.eventType !== 'SAE') return null
  if (view === 'susar' && !['SUSAR', 'DSUR'].includes(row.eventType)) return null
  return row
}
export function safetyEventDraftError({ allowed, projectNo, openedProject, source, snapshot, creating, draft }) {
  if (!allowed || !projectNo || projectNo !== openedProject || draft.projectNo !== projectNo) return '项目或权限已变化，请重新打开'
  if (!creating && (!source || JSON.stringify(source) !== snapshot)) return '安全事件已变化，请重新打开'
  if (!String(draft.eventName || '').trim() || !String(draft.reporter || '').trim() || !draft.occurredAt || !['SAE', 'SUSAR', 'DSUR'].includes(draft.eventType)) return '请完善事件类型、名称、发生时间和报告人'
  return ''
}
