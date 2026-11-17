// Synthetic examples, independent of the participant, inventory and clinical stores.
export const evidenceCases = [
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-01' },
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-02' },
  { projectNo: 'CTMS-2026-003', subjectNo: 'DEMO-REL-01' }
]
export const evidenceProjectInventory = [{ projectNo: 'CTMS-2026-001', batch: 'DEMO-BATCH-B' }]
export const evidenceSources = [
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-01', type: 'visit', id: 'DEMO-VIS-011', date: '2026-08-05', module: '访视管理', status: '已登记', description: '合成访视登记，仅用于展示关联。' },
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-01', type: 'drug', id: 'DEMO-DRUG-011', date: '2026-08-05', module: '药品管理', status: '已登记', batch: 'DEMO-BATCH-A', visitId: 'DEMO-VIS-011', description: '合成参与者流转登记，引用所列批次与访视。' },
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-01', type: 'safety', id: 'DEMO-SAFE-011', date: '2026-08-06', module: '安全事项', status: '已登记', description: '合成安全事项登记，仅展示来源和登记状态。' },
  { projectNo: 'CTMS-2026-001', subjectNo: 'DEMO-REL-02', type: 'visit', id: 'DEMO-VIS-012', date: '2026-08-07', module: '访视管理', status: '已登记', description: '合成访视登记，仅用于展示关联。' },
  { projectNo: 'CTMS-2026-003', subjectNo: 'DEMO-REL-01', type: 'visit', id: 'DEMO-VIS-031', date: '2026-08-09', module: '访视管理', status: '已登记', description: '项目 3 的合成访视登记，仅用于展示关联。' },
  { projectNo: 'CTMS-2026-003', subjectNo: 'DEMO-REL-01', type: 'safety', id: 'DEMO-SAFE-031', date: '2026-08-10', module: '安全事项', status: '已登记', description: '项目 3 的合成安全事项登记，仅展示来源和登记状态。' }
]
const valid = value => typeof value === 'string' && !!value
export function evidenceCase(projectNo, subjectNo) {
  if (!valid(projectNo) || !valid(subjectNo)) return null
  const matches = evidenceCases.filter(c => c.projectNo === projectNo && c.subjectNo === subjectNo)
  return matches.length === 1 ? matches[0] : null
}
export function sourcesForCase(projectNo, subjectNo, type) {
  if (!evidenceCase(projectNo, subjectNo) || !['visit', 'drug', 'safety'].includes(type)) return []
  return evidenceSources.filter(s => s.projectNo === projectNo && s.subjectNo === subjectNo && s.type === type && (type !== 'drug' || !!s.batch))
}
export function evidenceSource(projectNo, subjectNo, type, id) {
  if (!valid(type) || !valid(id)) return null
  const matches = sourcesForCase(projectNo, subjectNo, type).filter(s => s.id === id)
  return matches.length === 1 ? matches[0] : null
}

// Resolve both ends within the same unique synthetic case before offering navigation.
export function linkedVisit(projectNo, subjectNo, drugId) {
  const drug = evidenceSource(projectNo, subjectNo, 'drug', drugId)
  if (!drug || !valid(drug.visitId)) return null
  const visit = evidenceSource(projectNo, subjectNo, 'visit', drug.visitId)
  return visit ? { drug, visit } : null
}
