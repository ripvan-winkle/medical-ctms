import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityAuditChecklistView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const { auditChecklist } = await server.ssrLoadModule('/src/data/qualityManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=auditChecklist'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success, oldConfirm = ElMessageBox.confirm
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.canEdit, canEdit('quality.auditChecklist', role), `${role} edit permission`)
    }
    roles.setRole('系统管理员'); await nextTick()
    const row = { ...state.rows[0] }, before = JSON.stringify(auditChecklist)
    roles.setRole('科研处'); await nextTick()
    state.openAdd(); state.toggleEnabled(row, false); state.move(row, 1)
    assert.equal(state.dialogVisible, false)
    assert.equal(JSON.stringify(auditChecklist), before, 'read-only actions cannot change dictionary')
    roles.setRole('系统管理员'); await nextTick()
    state.openEdit(row); await nextTick()
    assert.equal(state.editorCurrent, true)
    roles.setRole('科研处'); await nextTick()
    state.handleSave({ ...row, item: '拒绝的修改' })
    assert.equal(state.dialogVisible, true, 'draft remains open in original context')
    assert.equal(JSON.stringify(auditChecklist), before)
    roles.setRole('质控管理员'); await nextTick()
    state.openAdd()
    assert.equal(state.editing.id, row.id, 'another editor cannot replace the retained draft')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.editorCurrent, true, 'draft becomes available again')
    const originalBasis = auditChecklist[0].items[0].basis
    auditChecklist[0].items[0].basis = '外部修改'; await nextTick()
    assert.equal(state.editorCurrent, false, 'changed dictionary pauses editor')
    auditChecklist[0].items[0].basis = originalBasis; await nextTick()
    assert.equal(state.editorCurrent, true)
    let confirm
    ElMessageBox.confirm = () => new Promise(resolve => { confirm = resolve })
    const pending = state.remove(row)
    roles.setRole('质控管理员'); await nextTick(); confirm(); await pending
    assert.equal(JSON.stringify(auditChecklist), before, 'role change cancels a pending delete')
    roles.setRole('系统管理员'); await nextTick()
    state.handleSave({ ...row, item: '测试修改' })
    assert.equal(state.rows.find(item => item.id === row.id).item, '测试修改')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; ElMessageBox.confirm = oldConfirm; roles.setRole(originalRole); app.unmount() }
  console.log('Audit checklist enforces edit permissions and protects drafts and pending actions')
} finally { await server.close() }
