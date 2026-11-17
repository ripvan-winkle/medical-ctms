export function findProjectDrug(rows, projectNo, id, allowed) {
  if (!allowed || !projectNo || id == null || String(id) === '') return null
  const matches = rows.filter(row => row.projectNo === projectNo && String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}
export function projectDrugDraftError({ allowed, openedProject, projectNo, source, originalSnapshot, draft, master, rows }) {
  if (!allowed || !openedProject || openedProject !== projectNo) return '当前项目或访问权限已变化'
  if (!master || !draft.masterId || master.masterId !== draft.masterId) return '请选择有效药品'
  if (!Array.isArray(draft.useSpecs) || !draft.useSpecs.length || draft.useSpecs.some(spec => !master.specs.some(item => item.spec === spec))) return '请选择有效的使用规格'
  if (source && (source.projectNo !== projectNo || JSON.stringify(source) !== originalSnapshot || source.masterId !== draft.masterId)) return '药品记录已变化，请重新打开'
  if (!source && rows.some(row => row.projectNo === projectNo && row.masterId === draft.masterId)) return '该药品已配置到当前项目'
  return ''
}

export function updateProjectDrug(rows, projectNo, id, allowed, draft, originalSnapshot) {
  const source = findProjectDrug(rows, projectNo, id, allowed)
  if (!source || JSON.stringify(source) !== originalSnapshot) return null
  Object.assign(source, { role: draft.role, isBlinded: draft.isBlinded, useSpecs: [...draft.useSpecs], usageNote: draft.usageNote })
  return source
}
export function toggleProjectDrugStatus(rows, projectNo, row, allowed) {
  const source = findProjectDrug(rows, projectNo, row?.id, allowed)
  if (!source || source.status !== row.status) return null
  source.status = source.status === '启用' ? '停用' : '启用'
  return source
}
