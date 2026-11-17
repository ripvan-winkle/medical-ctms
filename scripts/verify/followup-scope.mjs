import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { useFollowUpManagement } = await import('../../src/composables/useFollowUpManagement.js')
const { followUpPlans } = await import('../../src/data/followUpPlan.js')
const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => parent.children.push(node), remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/followup', component: {} }] })
await router.push('/workspace/1/followup'); await router.isReady()
let store
const app = renderer.createApp(defineComponent({ setup() { store = useFollowUpManagement(); return () => h('div') } }))
app.use(router); app.mount({ children: [] })
assert(store.validScope.value)
const payload = { screenNo: 'S001-019', category: '安全性随访', plannedDate: '2026-10-10', owner: '赵某', subjectName: '伪造', projectNo: 'OTHER' }
assert.equal(store.addPlanned({ ...payload, plannedDate: '2026-02-30' }), null)
const row = store.addPlanned(payload)
assert(row); assert.equal(row.projectNo, 'CTMS-2026-001'); assert.notEqual(row.subjectName, '伪造'); assert.equal(row.source, '计划内随访')
const existing = store.projectTasks.value.find(task => task.id !== row.id && task.status === '待随访')
assert(existing)
assert.equal(store.complete({ ...existing, projectNo: 'OTHER' }), null)
assert.equal(store.complete({ ...existing }), null, 'a stale copy cannot complete a live task')
const duplicate = { ...existing }
store.tasks.value.push(duplicate)
assert.equal(store.complete(existing), null, 'duplicate task identity cannot select the first match')
store.tasks.value.pop()
assert.equal(store.complete(existing).status, '已完成')
assert.equal(store.complete(existing), null)
await router.push('/workspace/3/followup'); await nextTick()
assert.equal(store.complete(row), null)
assert.equal(store.addUnplanned(payload), null)
assert(followUpPlans.some(plan => plan.projectNo === 'CTMS-2026-001') && followUpPlans.some(plan => plan.projectNo === 'CTMS-2026-005'))
await router.push('/workspace/99999/followup'); await nextTick(); assert.equal(store.validScope.value, false); assert.equal(store.projectTasks.value.length, 0)
app.unmount()
console.log('Follow-up tasks reject stale projects, invalid dates and fabricated ownership')
