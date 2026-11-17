// Fixed examples; project identities reference the existing local demo projects only.
export const orgDemoProjects = [
  { id: '2', projectNo: 'CTMS-2026-002', shortName: 'ABX-102随机对照', stage: '立项阶段' },
  { id: '1', projectNo: 'CTMS-2026-001', shortName: 'CT-101实体瘤I期', stage: '实施阶段' },
  { id: '3', projectNo: 'CTMS-2026-003', shortName: '新型抗凝药房颤研究', stage: '实施阶段' },
  { id: '4', projectNo: 'CTMS-2026-004', shortName: 'CT-201淋巴瘤研究', stage: '关中心阶段' }
]
export const orgDemoTasks = [
  { id: 'DEMO-ORG-01', title: '立项资料待复核', projectNo: 'CTMS-2026-002', status: '待复核', source: { id: 'DEMO-ORG-SRC-01', date: '2026-09-01', description: '合成说明：该项目的立项资料需要复核。' }, targetProjectId: '2' },
  { id: 'DEMO-ORG-02', title: '质控整改材料待核对', projectNo: 'CTMS-2026-001', status: '待核对', source: { id: 'DEMO-ORG-SRC-02', date: '2026-09-08', description: '合成说明：该项目的质控整改材料需要核对。' } },
  { id: 'DEMO-ORG-03', title: '关中心材料状态待核对', projectNo: 'CTMS-2026-004', status: '来源缺失 · 待核对', source: null }
]
export const orgStages = ['立项阶段', '实施阶段', '关中心阶段']
export function orgProjectsForKeyword(keyword) {
  const q = String(keyword || '').trim().toLowerCase()
  return orgDemoProjects.filter(p => !q || [p.projectNo, p.shortName].some(v => v.toLowerCase().includes(q)))
}
export function orgTaskForVisibleProjects(id, projects) {
  if (typeof id !== 'string' || !id) return null
  const matches = orgDemoTasks.filter(t => t.id === id && projects.some(p => p.projectNo === t.projectNo))
  return matches.length === 1 ? matches[0] : null
}
export function orgTargetProject(task, projects) {
  if (!task?.source || !task.targetProjectId) return null
  const matches = projects.filter(p => String(p.id) === task.targetProjectId && p.projectNo === task.projectNo)
  const sameId = projects.filter(p => String(p.id) === task.targetProjectId)
  const sameNo = projects.filter(p => p.projectNo === task.projectNo)
  return matches.length === 1 && sameId.length === 1 && sameNo.length === 1 ? matches[0] : null
}
