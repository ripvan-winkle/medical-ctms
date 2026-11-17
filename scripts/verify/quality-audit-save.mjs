import assert from 'node:assert/strict'
import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
ElMessage.success = () => {}
ElMessage.warning = () => {}
ElMessage.info = () => {}
const { useQualityManagement } = await import('../../src/composables/useQualityManagement.js')
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project/:projectId', component: {} }] })
await router.push('/project/1'); await router.isReady()
const app = createApp({}); app.use(router)
const store = app.runWithContext(() => useQualityManagement())
const row = store.records.value.find(item => item.qualityType === '稽查')
assert.ok(row, 'audit fixture exists')
const beforeItems = JSON.stringify(row.auditItems)
const result = store.saveAudit({ id: row.id, taskNo: row.taskNo, projectNo: row.projectNo, audit: { ...row.audit, auditor: '更新的稽查方' } })
assert.equal(result, true)
assert.equal(row.audit.auditor, '更新的稽查方')
assert.equal(JSON.stringify(row.auditItems), beforeItems, 'editing a plan preserves audit checklist')
assert.equal(store.saveAudit({ id: row.id, taskNo: row.taskNo, projectNo: 'wrong', audit: {} }), false)
assert.equal(store.saveAudit({ id: row.id, taskNo: 'wrong', projectNo: row.projectNo, audit: {} }), false)
const mon = store.records.value.find(item => item.qualityType === '监查' && item.sdvPlan)
assert.ok(mon, 'monitoring fixture exists')
const sdvBefore = JSON.stringify(mon.sdvRows)
const savedMon = store.saveMonitoring({ id: mon.id, taskNo: mon.taskNo, projectNo: mon.projectNo, monitoring: { ...mon.monitoring, executor: '更新的执行方' }, sdvSubjects: [...mon.sdvPlan.subjects], sdvVisits: [...mon.sdvPlan.visits], sdvRatio: mon.sdvPlan.ratio })
assert.equal(savedMon, true)
assert.equal(mon.monitoring.executor, '更新的执行方')
assert.equal(JSON.stringify(mon.sdvRows), sdvBefore, 'monitoring edit preserves SDV values and identities')
assert.equal(store.saveMonitoring({ id: mon.id, taskNo: mon.taskNo, projectNo: 'wrong' }), false)
const checklist = row.auditItems.map(item => ({ ...item }))
assert.ok(checklist.length)
checklist[0].id = 'test-audit-item'; checklist[0].result = '不符合'; checklist[0].evidence = '证据'
store.saveAuditChecklist(row, checklist, '测试稽查员')
checklist[0].evidence = '本地未保存变更'
assert.equal(row.auditItems[0].evidence, '证据')
assert.equal(store.findingsFromAudit(row, row.auditItems.filter(item => item.id === 'test-audit-item'), '测试稽查员'), 1)
assert.equal(store.findingsFromAudit(row, row.auditItems.filter(item => item.id === 'test-audit-item'), '测试稽查员'), 0)
const finding = row.issueItems.find(item => item.auditItemId === 'test-audit-item')
assert.ok(finding)
assert.equal(store.saveCapa(row, finding.uid, { rootCause: '原因', corrective: '纠正', preventive: '预防', owner: '责任人', dueDate: '2026-12-01' }, '提交人'), true)
assert.equal(store.verifyCapa(row, finding.uid, { verifiedBy: '责任人', verifyNote: '已核验' }, '验证人'), false)
assert.equal(store.verifyCapa(row, finding.uid, { verifiedBy: '独立验证人', verifyNote: '已核验' }, '验证人'), true)
assert.equal(finding.status, '已关闭')
const qc = store.records.value.find(item => item.qualityType === '阶段质控')
assert.ok(qc)
qc.sopTemplateId = 'TEST-TEMPLATE'
qc.issueItems = [{ uid: 'existing', id: 'C1', source: 'checklist', status: '已关闭', response: '已整改' }, { uid: 'other', source: 'manual', status: '待整改' }]
store.selected.value = qc
store.saveChecklist({ sopTemplateId: 'TEST-TEMPLATE', checklistResults: [{ id: 'C1', category: '文档', item: '检查项', result: '不符合' }] })
assert.equal(qc.issueItems.find(item => item.uid === 'existing').response, '已整改')
assert.equal(qc.issueItems.filter(item => item.source === 'checklist').length, 1)
assert.ok(qc.issueItems.some(item => item.uid === 'other'))
console.log('Audit, monitoring and checklist operations preserve related records and histories')
