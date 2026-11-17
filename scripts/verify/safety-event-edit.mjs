import assert from 'node:assert/strict'
import { createApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { scopedSafetyEvent, safetyProcessEvent, safetyEventDraftError } from '../../src/utils/safetyEventScope.js'
const row = { projectNo: 'A', eventNo: 'E1', eventType: 'SAE' }
const ctx = { allowed: true, projectNo: 'A', openedProject: 'A', source: row, snapshot: JSON.stringify(row), creating: false, draft: { projectNo: 'A', eventType: 'SAE', eventName: '事件', reporter: '研究者', occurredAt: '2026-01-01' } }
assert.equal(scopedSafetyEvent([row], 'A', 'E1'), row)
assert.equal(safetyProcessEvent([row], 'A', 'E1', 'sae', true), row)
assert.equal(safetyProcessEvent([row], 'A', 'E1', 'susar', true), null)
assert.equal(safetyProcessEvent([row], 'A', 'E1', 'sae', false), null)
assert.equal(safetyProcessEvent([row, { ...row, projectNo: 'B' }], 'A', 'E1', 'events', true), null)
assert.equal(scopedSafetyEvent([row, { ...row }], 'A', 'E1'), null)
assert.equal(safetyEventDraftError(ctx), '')
assert.match(safetyEventDraftError({ ...ctx, projectNo: 'B' }), /项目/)
row.eventType = 'SUSAR'; assert.match(safetyEventDraftError(ctx), /变化/)
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
ElMessage.success = () => {}; ElMessage.warning = () => {}
const { useSafetyManagement } = await import('../../src/composables/useSafetyManagement.js')
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project/:projectId', component: {} }] })
await router.push('/project/1'); await router.isReady()
const app = createApp({}); app.use(router)
const state = app.runWithContext(() => useSafetyManagement())
state.editing.value = null
state.saveRecord({ projectNo: 'CTMS-2026-001', eventType: 'DSUR', eventName: '年度安全报告', occurredAt: '2026-01-01 10:00', reporter: '申办方', subjectNo: '', subjectName: '', severity: '重度', relationship: '待评估' })
const created = state.records.value[0]
assert.equal(created.eventType, 'DSUR')
assert.equal(created.subjectNo, '-'); assert.equal(created.subjectName, '-')
assert.equal(created.severity, '-'); assert.equal(created.relationship, '-')
state.selected.value = created
await state.processAction({ type: 'dsurSign' })
assert.equal(created.status, 'DSUR待上报', 'cannot sign before report')
await state.processAction({ type: 'dsurReport' })
assert.equal(created.status, 'DSUR待签收')
await state.processAction({ type: 'dsurSign' })
assert.equal(created.status, 'DSUR已签收')
state.removeDraft(created)
assert.ok(state.records.value.includes(created), 'reported DSUR cannot be deleted as draft')
console.log('Safety event drafts and DSUR transitions respect project and state')
