/** Recheck the person and criteria displayed when a screening action was opened. */
export function screeningOperationError(context, state) {
  if (!context || !state.allowed || context.role !== state.role || context.projectNo !== state.projectNo || context.standalone !== state.standalone) return '项目或角色已变化，请重新打开'
  const matches = state.patients.filter(row => row.patientId === context.patientId)
  if (matches.length !== 1 || matches[0] !== state.current || JSON.stringify(matches[0]) !== context.patientSnapshot || matches[0].queue === 'transferred') return '患者或筛选队列已变化，请重新打开'
  if (!state.group || JSON.stringify(state.group) !== context.groupSnapshot || JSON.stringify(state.verdict) !== context.verdictSnapshot) return '纳排标准或判定结果已变化，请重新打开'
  if (context.action === 'exclude' && state.verdict?.conclusion !== 'disq') return '当前判定不能执行排除'
  if (context.action === 'waive') {
    const rows = (state.verdict?.rows || []).filter(row => row.text === context.criterion)
    if (rows.length !== 1 || rows[0].verdict !== 'no' || rows[0].waivable === false || rows[0].waived || rows[0].confirmed) return '标准不可豁免或无法唯一确认'
  }
  return ''
}
