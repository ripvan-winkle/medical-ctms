export function uniqueRecruitmentProtocol(rows, id) {
  if (!id) return null
  const matches = rows.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}
export function recruitmentProtocolError({ allowed, rows, source, sourceId, snapshot, draft }) {
  if (!allowed) return '当前入口或权限已变化，请重新打开'
  const no = String(draft.protocolNo || '').trim(), title = String(draft.title || '').trim()
  if (!no || !title) return '请填写方案号和方案名称'
  if (!Number.isInteger(draft.planned) || draft.planned < 1 || draft.planned > 9999) return '请填写有效的拟入组例数'
  if (sourceId && (!source || JSON.stringify(source) !== snapshot)) return '方案已变化，请重新打开'
  if (sourceId && no !== source.protocolNo) return '方案号关联纳排标准，暂不支持在此修改'
  if (rows.some(row => row !== source && row.protocolNo === no)) return '方案号已存在'
  return ''
}
