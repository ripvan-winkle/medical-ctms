export function validateVisitVersionDraft({ projectNo, version, remark, versions, groups, schedules, activities }) {
  const number = String(version || '').trim()
  if (!projectNo || !number || !String(remark || '').trim()) return '请填写新版本号和版本修改说明'
  if (versions.some(row => row.projectNo === projectNo && String(row.version).trim().toLowerCase() === number.toLowerCase())) return '该版本号已存在，请使用新的版本号'
  if (!groups.length || !schedules.length) return '新版本至少需要配置访视组和访视节点'
  const names = groups.map(row => String(row.name || '').trim())
  if (names.some(name => !name) || new Set(names).size !== names.length) return '访视组名称不能为空或重复'
  if (schedules.some(row => !names.includes(row.group))) return '访视节点引用了不存在的访视组'
  if (activities.some(row => !schedules.some(item => item.group === row.group && item.visit === row.visit))) return '活动项引用了不存在的访视节点'
  return ''
}
export function visitVersionSourceSnapshot(projectNo, ...lists) {
  return JSON.stringify(lists.map(list => list.filter(item => item.projectNo === projectNo)))
}

