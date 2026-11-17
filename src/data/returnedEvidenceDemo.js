// Isolated, fixed synthetic evidence; never registered with the workflow store.
export const returnedEvidence = {
  applications: [{ id: 'DEMO-APP-H01', projectNo: 'DEMO-PROJECT-H01', projectName: '立项退回演示项目', status: '已退回' }],
  instances: [{ id: 'DEMO-INS-H01', applicationId: 'DEMO-APP-H01', projectNo: 'DEMO-PROJECT-H01', currentNode: '申请人修改', status: '待修改' }],
  tasks: [{ id: 'DEMO-TASK-H01', processInstanceId: 'DEMO-INS-H01', node: '申请人修改', status: '待处理' }],
  histories: [{ id: 'DEMO-HIST-H01', processInstanceId: 'DEMO-INS-H01', outcome: '退回', node: '机构资料审查', comment: '请补充演示用机构联系人信息。', time: '2026-11-17 10:00' }]
}
export function resolveReturnedEvidence(data, record) {
  if (typeof record !== 'string' || record !== 'DEMO-INS-H01') return { error: '无法定位该演示记录。' }
  const specs = [['instances', 'DEMO-INS-H01', '流程实例'], ['applications', 'DEMO-APP-H01', '申请'], ['tasks', 'DEMO-TASK-H01', '当前任务'], ['histories', 'DEMO-HIST-H01', '历史意见']]
  const found = {}
  for (const [key, id, label] of specs) {
    const rows = Array.isArray(data?.[key]) ? data[key].filter(x => x.id === id) : []
    if (!rows.length) return { error: `${label}来源缺失，待核对。` }
    if (rows.length !== 1) return { error: `${label}标识冲突，关联不可确认。` }
    found[key] = rows[0]
  }
  const { instances: i, applications: a, tasks: t, histories: h } = found
  if (typeof a.projectNo !== 'string' || !a.projectNo.trim() || typeof i.projectNo !== 'string' || !i.projectNo.trim()) return { error: '项目来源缺失，待核对。' }
  if (i.applicationId !== a.id || i.projectNo !== a.projectNo || t.processInstanceId !== i.id || h.processInstanceId !== i.id || a.status !== '已退回' || i.status !== '待修改' || i.currentNode !== '申请人修改' || t.node !== i.currentNode || t.status !== '待处理' || h.outcome !== '退回' || h.node !== '机构资料审查') return { error: '来源存在冲突，关联不可确认。' }
  if (typeof h.comment !== 'string' || !h.comment.trim() || typeof h.time !== 'string' || !h.time.trim()) return { error: '历史意见来源不完整，待核对。' }
  return { application: a, instance: i, task: t, history: h }
}
