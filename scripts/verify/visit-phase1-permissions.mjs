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
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/Phase1VisitView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=phase1'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success, oldConfirm = ElMessageBox.confirm
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.canEdit, canEdit('visit.phase1', role), `${role} edit permission`) }
    roles.setRole('PM'); await nextTick(); assert.equal(state.canEdit, true, 'legacy PM edit permission')
    roles.setRole('系统管理员'); await nextTick()
    assert.ok(state.currentVersion); const before = state.snapshot()
    roles.setRole('PI'); await nextTick(); state.openAddGroup(); assert.equal(state.editVisible, false)
    state.editForm = { name: '越权新增' }; state.submitEdit(); assert.equal(state.snapshot(), before)
    roles.setRole('系统管理员'); await nextTick(); state.openAddGroup(); await nextTick()
    state.editForm.name = '保留草稿'; assert.equal(state.editorCurrent, true)
    roles.setRole('PI'); await nextTick(); assert.equal(state.editorCurrent, false); state.submitEdit(); assert.equal(state.snapshot(), before)
    roles.setRole('PM'); await nextTick(); state.openAddGroup(); assert.equal(state.editForm.name, '保留草稿', 'another editor cannot replace the draft')
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.editorCurrent, true); assert.equal(state.editForm.name, '保留草稿')
    const originalGroup = state.groupRows[0], originalRemark = originalGroup.remark
    originalGroup.remark = '测试期间的外部变更'
    await nextTick()
    assert.equal(state.editorCurrent, false, 'configuration change pauses the editor')
    state.submitEdit()
    assert.equal(state.editForm.name, '保留草稿', 'configuration change retains the draft')
    originalGroup.remark = originalRemark
    await nextTick()
    assert.equal(state.editorCurrent, true, 'restoring configuration resumes the original draft')
    state.submitEdit(); assert.ok(state.groupRows.some(group => group.name === '保留草稿'), 'authorized save works')
    const node = state.configTree.children.find(group => group.label === '保留草稿'), afterSave = state.snapshot()
    let confirm
    ElMessageBox.confirm = () => new Promise(resolve => { confirm = resolve })
    const pending = state.removeGroup(node); roles.setRole('PM'); await nextTick(); confirm(); await pending
    assert.equal(state.snapshot(), afterSave, 'role change cancels pending deletion')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; ElMessageBox.confirm = oldConfirm; roles.setRole(originalRole); app.unmount() }
  console.log('Phase I visit configuration enforces matrix edit permissions and protects drafts')
} finally { await server.close() }
