import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/drug-management/views/DrugBlindingView.vue')
  const { repackRules, addRepackRule, removeRepackRules } = await server.ssrLoadModule('/src/data/drugBlinding.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
  await router.push('/workspace/1/drug?view=blinding'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState, oldConfirm = state.ElMessageBox.confirm, oldWarning = state.ElMessage.warning, oldSuccess = state.ElMessage.success
  const initial = [...repackRules]
  state.ElMessage.warning = () => {}; state.ElMessage.success = () => {}
  try {
    const a = addRepackRule(), b = addRepackRule()
    assert.notEqual(a.id, b.id)
    assert.equal(removeRepackRules([a.id]), 1)
    const c = addRepackRule()
    assert.notEqual(c.id, b.id, 'new rule does not reuse an existing ID after deletion')
    const duplicate = { ...b }
    repackRules.push(duplicate)
    assert.equal(removeRepackRules([b.id]), 0, 'ambiguous IDs cannot delete either record')
    repackRules.pop()
    state.selectedRules = [b, c]
    state.ElMessageBox.confirm = () => Promise.reject(new Error('cancel'))
    await state.onBatchDelete()
    assert(repackRules.includes(b) && repackRules.includes(c), 'cancelling confirmation preserves both rules')
    let confirm
    state.ElMessageBox.confirm = () => new Promise(resolve => { confirm = resolve })
    const pending = state.onBatchDelete()
    b.used = true
    confirm(); await pending
    assert(repackRules.includes(b) && repackRules.includes(c), 'a changed record cancels the whole batch')
    b.used = false
    state.selectedRules = [b, c]
    const changingRole = state.onBatchDelete()
    roles.setRole('业务管理员'); await nextTick()
    confirm(); await changingRole
    assert(repackRules.includes(b) && repackRules.includes(c), 'role change cancels the whole batch')
    roles.setRole('系统管理员'); await nextTick()
    state.selectedRules = [b, c]
    state.ElMessageBox.confirm = () => Promise.resolve()
    await state.onBatchDelete()
    assert(!repackRules.includes(b) && !repackRules.includes(c), 'confirmed unchanged rules are deleted')
  } finally {
    repackRules.splice(0, repackRules.length, ...initial)
    state.ElMessageBox.confirm = oldConfirm; state.ElMessage.warning = oldWarning; state.ElMessage.success = oldSuccess
    roles.setRole(originalRole); app.unmount()
  }
  console.log('Repack deletion confirms a unique unchanged selection and IDs remain unique')
} finally { await server.close() }
