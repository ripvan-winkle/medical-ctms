// Synthetic examples only. These records are independent of participant and file data.
const requirement = { id: 'DEMO-REQ-001', date: '2026-08-01', category: '合成项目版本说明', description: '示例项目当前要求版本为演示 v2.0。' }
const signing = (id, date, version) => ({ id, date, category: '合成签署登记', description: `示例登记记录签署版本为${version}。` })
export const consentDemoRecords = [
  { projectId: '1', id: 'DEMO-ICF-01', signed: '演示 v2.0', required: '演示 v2.0', signedSource: signing('DEMO-SIGN-001', '2026-08-05', '演示 v2.0'), requiredSource: requirement },
  { projectId: '1', id: 'DEMO-ICF-02', signed: '演示 v1.0', required: '演示 v2.0', signedSource: signing('DEMO-SIGN-002', '2026-06-10', '演示 v1.0'), requiredSource: requirement },
  { projectId: '3', id: 'DEMO-ICF-03', signed: '演示 v1.0', required: null, signedSource: signing('DEMO-SIGN-003', '2026-05-20', '演示 v1.0'), requiredSource: null },
  { projectId: '1', id: 'DEMO-ICF-04', signed: '演示 v2.0', required: '演示 v2.0', signedSource: signing('DEMO-SIGN-004', '2026-08-06', '演示 v2.0'), requiredSource: requirement, withdrawalSource: { id: 'DEMO-WITHDRAW-004', date: '2026-09-10', category: '合成撤回登记', description: '示例记录登记了后续撤回，需结合实际资料进一步核对。' } }
]
export function consentReviewStatus(record) {
  if (record.withdrawalSource) return '有撤回记录 · 待核对'
  if (!record.requiredSource || !record.required) return '当前要求来源缺失'
  return record.signed === record.required ? '版本一致' : '版本不同 · 待核对'
}
export function consentRecordForProject(projectId, recordId) {
  if (typeof recordId !== 'string' || !recordId) return null
  const matches = consentDemoRecords.filter(item => item.projectId === String(projectId) && item.id === recordId)
  return matches.length === 1 ? matches[0] : null
}
