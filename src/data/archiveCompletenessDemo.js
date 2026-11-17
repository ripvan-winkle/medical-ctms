// Independent synthetic checklists; no relation to the project archive store.
const required = (name, record = null) => ({ name, kind: '必需', record })
const optional = (name, record = null) => ({ name, kind: '可选', record })
const excluded = name => ({ name, kind: '不适用', record: null })
export const archiveDemoBatches = [
  { id: 'DEMO-ARC-01', projectId: '1', center: '演示中心 A', source: 'DEMO-CL-01', version: '演示 v1.0', items: [required('结题小结', 'DEMO-DOC-001'), required('监查报告', 'DEMO-DOC-002'), optional('补充说明'), excluded('其他中心材料')] },
  { id: 'DEMO-ARC-02', projectId: '1', center: '演示中心 B', source: 'DEMO-CL-02', version: '演示 v1.0', items: [required('结题小结', 'DEMO-DOC-003'), required('监查报告', 'DEMO-DOC-004'), required('遗留事项清单')] },
  { id: 'DEMO-ARC-03', projectId: '3', center: '演示中心 A', source: 'DEMO-CL-03', version: '演示 v1.0', items: [optional('补充说明'), excluded('其他中心材料')] },
  { id: 'DEMO-ARC-04', projectId: '3', center: '演示中心 B', source: 'DEMO-CL-04', version: null, items: null }
]
export function completeness(batch) {
  if (!Array.isArray(batch?.items)) return { count: '—', rate: '—', status: '来源缺失 · 待核对' }
  const requiredItems = batch.items.filter(item => item.kind === '必需')
  const done = requiredItems.filter(item => !!item.record).length, total = requiredItems.length
  if (!total) return { count: '—', rate: '—', status: '无适用必需项' }
  const missing = total - done
  return { count: `${done}/${total}`, rate: `${Math.round(done / total * 100)}%`, status: missing ? `缺少 ${missing} 项必需材料` : '必需项齐备' }
}
export function archiveBatchForProject(projectId, id) {
  if (typeof projectId !== 'string' || typeof id !== 'string' || !projectId || !id) return null
  const matches = archiveDemoBatches.filter(item => item.projectId === projectId && item.id === id)
  return matches.length === 1 ? matches[0] : null
}
