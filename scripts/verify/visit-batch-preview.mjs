import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/VisitScheduleView.vue')
  const { useVisitManagement } = await server.ssrLoadModule('/src/composables/useVisitManagement.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value; roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=schedule'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState, store = app.runWithContext(() => useVisitManagement())
  const oldWarning = state.ElMessage.warning, oldSuccess = state.ElMessage.success
  const messages = []; state.ElMessage.warning = msg => messages.push(msg); state.ElMessage.success = msg => messages.push(msg)
  const pending = state.projectVisits.filter(row => row.status !== '已完成')
  const first = pending.find(row => state.matchingVisitWindowRules(row, state.windowRules).length === 1)
  const second = pending.find(row => row.id !== first?.id && (row.visitGroup !== first?.visitGroup || row.visitName !== first?.visitName) && state.matchingVisitWindowRules(row, state.windowRules).length <= 1)
  assert(first && second, 'fixtures need distinct pending visits')
  const rule = state.matchingVisitWindowRules(first, state.windowRules)[0]
  const duplicate = { ...rule, id: 'preview-test-rule' }
  const project = projectRows.find(row => String(row.id) === '1'), originalProjectNo = project.projectNo
  store.schedules.value.push(duplicate)
  try {
    await nextTick()
    state.onSelectionChange([first, second]); await nextTick()
    state.openBatchReschedule()
    state.batchReason = '保留草稿'
    project.projectNo = ''; await nextTick()
    assert.equal(state.selected.length, 2, 'an open batch keeps its selected rows when project scope is temporarily unavailable')
    assert.equal(state.batchUnchanged(state.batchContext, state.selectedActionable), false)
    project.projectNo = originalProjectNo; await nextTick()
    assert.equal(state.batchReason, '保留草稿')
    assert.equal(state.batchUnchanged(state.batchContext, state.selectedActionable), true, 'restoring the project restores the original batch')
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.selected.length, 2, 'an open batch draft retains its selection while the role changes')
    assert.equal(state.batchUnchanged(state.batchContext, state.selectedActionable), false, 'another role cannot submit the retained batch')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.batchUnchanged(state.batchContext, state.selectedActionable), true, 'the original role can resume the batch')
    assert.equal(state.conflictingBatchRules.length, 1)
    assert.equal(state.conflictingBatchRules[0].id, first.id)
    state.batchDate = '2026-10-13'
    state.submitBatchReschedule()
    assert.match(messages.at(-1), /1 条未改期/, 'partial result reports skipped visits')
    assert.notEqual(store.projectVisits.value.find(row => row.id === first.id).plannedDate, '2026-10-13')
    assert.equal(store.projectVisits.value.find(row => row.id === second.id).plannedDate, '2026-10-13')
    state.onSelectionChange([first]); await nextTick()
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.selected.length, 0, 'a role switch outside the batch editor clears the selection')
    roles.setRole('系统管理员'); await nextTick()
    state.onSelectionChange([first]); await nextTick()
    state.openBatchReschedule()
    project.projectNo = ''; await nextTick()
    state.batchVisible = false
    assert.equal(state.selected.length, 0, 'closing in another project context clears the retained selection')
    project.projectNo = originalProjectNo; await nextTick()
  } finally {
    project.projectNo = originalProjectNo
    store.schedules.value.splice(store.schedules.value.indexOf(duplicate), 1)
    state.ElMessage.warning = oldWarning; state.ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount()
  }
  console.log('Visit batch preview identifies rule conflicts and reports skipped changes')
} finally { await server.close() }
