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
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/VisitConfigView.vue')
  const { default: Import } = await server.ssrLoadModule('/src/components/visit-management/dialogs/VisitPlanImportDialog.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=config'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const app = mount(View), oldWarning = ElMessage.warning, oldSuccess = ElMessage.success, oldConfirm = ElMessageBox.confirm
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.versionAllowed, canEdit('visit.config', role), `${role} edit permission`) }
    roles.setRole('PM'); await nextTick(); assert.equal(state.versionAllowed, true, 'legacy PM edit permission')
    roles.setRole('系统管理员'); await nextTick()
    const scope = state.visitConfigScope(state.pid(), state.ver()), before = state.configSnapshot(scope), node = state.configTree.children[0]
    assert.ok(node)
    roles.setRole('PI'); await nextTick()
    state.openAddGroup(); state.openVersion(); state.openImport(); await state.removeGroup(node)
    assert.equal(state.editVisible, false); assert.equal(router.currentRoute.value.query.detail, undefined); assert.equal(state.configSnapshot(scope), before)
    roles.setRole('系统管理员'); await nextTick(); state.openAddGroup(); await nextTick(); state.editForm.name = '测试草稿'; assert.equal(state.editorCurrent, true)
    roles.setRole('PI'); await nextTick(); state.submitEdit(); assert.equal(state.configSnapshot(scope), before); assert.equal(state.editorCurrent, false)
    roles.setRole('PM'); await nextTick(); state.openAddGroup(); assert.equal(state.editForm.name, '测试草稿')
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.editorCurrent, true); state.submitEdit()
    assert.ok(state.configTree.children.some(x => x.label === '测试草稿'))
    const savedNode = state.configTree.children.find(x => x.label === '测试草稿'), afterSave = state.configSnapshot(scope)
    let confirm
    ElMessageBox.confirm = () => new Promise(resolve => { confirm = resolve })
    const pending = state.removeGroup(savedNode); roles.setRole('PM'); await nextTick(); confirm(); await pending
    assert.equal(state.configSnapshot(scope), afterSave, 'role switch cancels deletion')
    roles.setRole('系统管理员'); await nextTick()
    await router.push('/workspace/1/visit?view=config&detail=visit-version'); await nextTick(); assert.equal(state.versionCurrent, true)
    roles.setRole('PM'); await nextTick(); assert.equal(state.versionCurrent, false)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.versionCurrent, true)
    const importApp = mount(Import)
    try {
      const importer = importApp._instance.setupState
      assert.equal(importer.canImport, true)
      roles.setRole('PM'); await nextTick(); assert.equal(importer.canImport, false, 'another editor cannot use existing import session')
      roles.setRole('系统管理员'); await nextTick(); assert.equal(importer.canImport, true)
    } finally { importApp.unmount() }
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; ElMessageBox.confirm = oldConfirm; roles.setRole(originalRole); app.unmount() }
  console.log('Visit configuration enforces edit permissions and preserves role-bound drafts')
} finally { await server.close() }
