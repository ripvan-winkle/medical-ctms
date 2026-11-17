import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick, reactive, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/AuditRecordView.vue')
  const { default: Workbench } = await server.ssrLoadModule('/src/components/quality-management/dialogs/AuditWorkbenchDrawer.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=auditRecord'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const app = mount(View), oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.canEdit, canEdit('quality.auditRecord', role), `${role} edit permission`) }
    roles.setRole('QC'); await nextTick(); assert.equal(state.canEdit, true, 'legacy QC permission')
    roles.setRole('系统管理员'); await nextTick()
    const task = state.auditTasks.find(row => row.issueItems?.length)
    assert.ok(task); const finding = task.issueItems[0], before = JSON.stringify(state.auditTasks)
    roles.setRole('科研处'); await nextTick()
    state.openCreate(); state.openEdit(task); state.doAdvance(task); state.doRemove(task)
    assert.equal(JSON.stringify(state.auditTasks), before, 'read-only role cannot change audit')
    assert.equal(router.currentRoute.value.query.detail, undefined)
    const props = reactive({ modelValue: true, available: true, editable: false, task })
    const drawerApp = mount({ render: () => h(Workbench, { ...props }) })
    try {
      const drawer = drawerApp._instance.subTree.component.setupState
      assert.equal(drawer.canMutate, false)
      drawer.doAdvance(); drawer.toFindings(); drawer.changeLevel(finding, 'Critical'); drawer.openCapa(finding); drawer.openVerify(finding)
      assert.equal(JSON.stringify(state.auditTasks), before, 'read-only workbench cannot mutate')
      assert.equal(router.currentRoute.value.query.mode, undefined)
    } finally { drawerApp.unmount() }
    roles.setRole('系统管理员'); await nextTick(); props.editable = true
    const editorApp = mount({ render: () => h(Workbench, { ...props }) })
    try {
      const drawer = editorApp._instance.subTree.component.setupState
      assert.equal(drawer.canMutate, true)
      await router.push({ query: { view: 'auditRecord', detail: 'audit-workbench', record: task.taskNo, mode: 'capa', finding: finding.uid } }); await nextTick()
      assert.equal(drawer.findingAllowed, true)
      drawer.capaForm.rootCause = '保留草稿'
      roles.setRole('质控管理员'); await nextTick(); assert.equal(drawer.findingAllowed, false)
      drawer.submitCapa(); assert.equal(JSON.stringify(state.auditTasks), before)
      roles.setRole('系统管理员'); await nextTick(); assert.equal(drawer.findingAllowed, true); assert.equal(drawer.capaForm.rootCause, '保留草稿')
    } finally { editorApp.unmount() }
    await router.push(`/workspace/1/quality?view=auditRecord&detail=audit-plan-edit&record=${encodeURIComponent(task.taskNo)}`); await nextTick()
    assert.equal(state.editorAvailable, true)
    roles.setRole('质控管理员'); await nextTick(); assert.equal(state.editorAvailable, false)
    state.savePlan({ projectNo: state.workspaceProjectNo, id: task.id }); assert.equal(JSON.stringify(state.auditTasks), before)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.editorAvailable, true)

  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  console.log('Audit permissions cover list actions, read-only workbench and retained CAPA drafts')
} finally { await server.close() }
