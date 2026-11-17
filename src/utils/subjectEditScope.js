export function subjectForEdit(rows, projectNo, screenNo) {
  if (!projectNo || !screenNo) return null
  const matches = rows.filter(row => row.projectNo === projectNo && String(row.screenNo) === String(screenNo))
  return matches.length === 1 ? matches[0] : null
}
export function subjectForVisibleDetail(rows, visible, projectNo, screenNo) {
  if (Array.isArray(screenNo)) return null
  const subject = subjectForEdit(rows, projectNo, screenNo)
  return subject && visible.some(row => row.projectNo === subject.projectNo && row.screenNo === subject.screenNo) ? subject : null
}
export function subjectDraftError({ allowed, projectNo, openedProject, source, snapshot, creating, draft, rows }) {
  if (!allowed || !projectNo || projectNo !== openedProject || draft.projectNo !== projectNo) return '项目或权限已变化，请重新打开'
  if (!['name', 'hospitalNo', 'screenNo', 'idCard'].every(key => String(draft[key] || '').trim())) return '请填写姓名、住院号、筛选号和身份证号'
  if (!creating && (!source || JSON.stringify(source) !== snapshot)) return '试验参与者记录已变化，请重新打开'
  if (!creating && String(draft.screenNo).trim() !== String(source.screenNo)) return '筛选号关联文件和业务记录，暂不支持在此修改'
  if (rows.some(row => row !== source && String(row.screenNo).trim() === String(draft.screenNo).trim())) return '筛选号已存在，请重新填写'
  return ''
}
