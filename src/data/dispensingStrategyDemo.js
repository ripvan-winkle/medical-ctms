// Entirely synthetic reference data, isolated from drug dictionary, inventory and packaging.
export const strategyDemo = [
  { projectNo: 'CTMS-2026-001', spec: 'DEMO-SPEC-A', name: '合成规格 A', institution: { id: 'DEMO-ORG-STR-A', version: 'v1.0', fields: [{ key: '包装说明', value: '外包装说明 A' }, { key: '记录备注', value: '机构备注 A' }] }, project: { id: 'DEMO-PRJ-STR-A', version: 'v1.1', reference: 'DEMO-ORG-STR-A', fields: [{ key: '包装说明', value: '外包装说明 A' }, { key: '记录备注', value: '项目备注 A' }] } },
  { projectNo: 'CTMS-2026-003', spec: 'DEMO-SPEC-B', name: '合成规格 B', institution: null, project: { id: 'DEMO-PRJ-STR-B', version: 'v1.0', reference: 'DEMO-ORG-STR-B', fields: [{ key: '包装说明', value: '项目样例 B' }] } }
]
export function isProjectStrategyView(menu, detail) {
  return menu === 'overview' && (detail === 'strategy-demo' || (Array.isArray(detail) && detail.includes('strategy-demo')))
}
export function resolveStrategyDemo(rows, projectNo, spec, scopedProject = '') {
  if (typeof projectNo !== 'string' || !projectNo || typeof spec !== 'string' || !spec || (scopedProject && scopedProject !== projectNo)) return { error: '项目或规格无法定位，请核对。' }
  const matches = rows.filter(x => x.projectNo === projectNo && x.spec === spec)
  if (matches.length !== 1) return { error: '项目或规格不存在、编号重复或不属于当前项目。' }
  const row = matches[0]
  if (!row.project || !row.project.id || !row.project.version || !row.project.reference) return { error: '项目策略来源不完整，待核对。' }
  if (!row.institution) return { row, missing: '机构引用来源缺失，待核对；无法比较字段。' }
  if (!row.institution.id || row.project.reference !== row.institution.id || !row.institution.version) return { error: '引用来源冲突，关联不可确认。' }
  if (!Array.isArray(row.project.fields) || !Array.isArray(row.institution.fields)) return { error: '字段来源缺失，待核对。' }
  const a = row.institution.fields, b = row.project.fields
  if ([a,b].some(fields => fields.some(f => !f.key || typeof f.value !== 'string') || new Set(fields.map(f => f.key)).size !== fields.length)) return { error: '字段来源冲突，待核对。' }
  const keys = [...new Set([...a.map(f => f.key), ...b.map(f => f.key)])]
  return { row, differences: keys.map(key => ({ key, institution: a.find(f => f.key === key)?.value ?? '未提供', project: b.find(f => f.key === key)?.value ?? '未提供' })) }
}
