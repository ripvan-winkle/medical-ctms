function validDateTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value)
  if (!match) return false
  const [, y, m, d, h, minute] = match.map(Number)
  const date = new Date(y, m - 1, d, h, minute)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d && date.getHours() === h && date.getMinutes() === minute
}

export function remoteProjectSubjectIds(projectNo, subjects, profiles) {
  if (!projectNo) return []
  const known = new Set(profiles.map(profile => profile.subject))
  return [...new Set(subjects.filter(row => row.projectNo === projectNo && known.has(row.screenNo)).map(row => row.screenNo))]
}

export function remoteApplicationError({ allowed, projectNo, openedProject, form, subjectIds, roleScopes }) {
  if (!allowed || !projectNo || projectNo !== openedProject || form.projectNo !== projectNo) return '项目或权限已变化，请返回后重新打开'
  if (!form.accessStart || !form.accessEnd || !String(form.reason || '').trim()) return '请完整填写授权时间和申请原因'
  if (!validDateTime(form.accessStart) || !validDateTime(form.accessEnd) || form.accessStart >= form.accessEnd) return '请填写有效的授权时间，结束时间须晚于开始时间'
  if (!form.subjects.length || !form.scope.length) return '请至少选择一个试验参与者范围和一项申请权限'
  if (form.subjects.some(id => id !== '全部试验参与者' && !subjectIds.includes(id))) return '试验参与者不属于当前项目，请重新选择'
  if (!roleScopes[form.requestedRole] || form.scope.some(scope => !roleScopes[form.requestedRole].includes(scope))) return '申请权限不属于所选角色，请重新选择'
  return ''
}
