import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick, reactive, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityPlanView.vue')
  const { default: Editor } = await server.ssrLoadModule('/src/components/quality-management/dialogs/QualityPlanDialog.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=plans'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const app = mount(View), oldWarning = ElMessage.warning, oldSuccess = ElMessage.success, oldConfirm = ElMessageBox.confirm
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.canEdit, canEdit('quality.plans', role), `${role} edit permission`) }
    roles.setRole('QC'); await nextTick(); assert.equal(state.canEdit, true, 'legacy QC permission')
    roles.setRole('系统管理员'); await nextTick()
    const before = JSON.stringify(state.projectPlans), tasksBefore = state.projectRecords.length, plan = state.rows[0]
    assert.ok(plan)
    roles.setRole('科研处'); await nextTick()
    state.openConfig(); state.savePlans([], before, { role: '科研处', project: state.workspaceProjectNo }); state.createTask(plan)
    assert.equal(JSON.stringify(state.projectPlans), before); assert.equal(state.projectRecords.length, tasksBefore)
    roles.setRole('系统管理员'); await nextTick()
    state.savePlans([], before, { role: '质控管理员', project: state.workspaceProjectNo })
    assert.equal(JSON.stringify(state.projectPlans), before, 'different role cannot save previous draft')
    state.createTask(plan, { role: '质控管理员', project: state.workspaceProjectNo })
    assert.equal(state.projectRecords.length, tasksBefore, 'different role cannot generate from previous context')
    const props = reactive({ modelValue: true, allowed: false, projectNo: 'P1', role: '科研处', plans: [{ id: 1, projectNo: 'P1', planNo: 'PLAN-1', scope: '知情同意', triggerRule: '入组', checker: '甲', owner: '乙' }], sopTemplates: [] })
    let saved
    const editorApp = mount({ render: () => h(Editor, { ...props, onUpdatePlans: (...args) => { saved = args } }) })
    try {
      const editor = editorApp._instance.subTree.component.setupState
      assert.equal(editor.current, false)
      props.role = '系统管理员'; props.allowed = true; await nextTick(); assert.equal(editor.current, true)
      editor.edit(editor.rows[0]); await nextTick(); editor.form.triggerRule = '草稿'
      props.role = '质控管理员'; await nextTick(); assert.equal(editor.current, false); editor.save(); assert.equal(saved, undefined)
      props.role = '系统管理员'; await nextTick(); assert.equal(editor.current, true); assert.equal(editor.form.triggerRule, '草稿')
      props.projectNo = 'P2'; await nextTick(); assert.equal(editor.current, false)
      props.projectNo = 'P1'; await nextTick(); assert.equal(editor.current, true)
      props.plans[0].triggerRule = '外部修改'; await nextTick(); assert.equal(editor.current, false)
      props.plans[0].triggerRule = '入组'; await nextTick(); assert.equal(editor.current, true)
      editor.save(); assert.equal(saved[0][0].triggerRule, '草稿'); assert.deepEqual(saved[2], { project: 'P1', role: '系统管理员' })
    } finally { editorApp.unmount() }
    const deleteProps = reactive({ modelValue: true, allowed: true, projectNo: 'P1', role: '系统管理员', plans: [{ id: 1, projectNo: 'P1', planNo: 'PLAN-1' }], sopTemplates: [] })
    let deleted
    const deleteApp = mount({ render: () => h(Editor, { ...deleteProps, onUpdatePlans: value => { deleted = value } }) })
    try {
      const editor = deleteApp._instance.subTree.component.setupState
      const row = editor.rows[0]
      ElMessageBox.confirm = () => Promise.reject(new Error('cancel'))
      await editor.remove(row)
      assert.equal(editor.rows.length, 1, 'cancelling deletion leaves the plan intact')
      let resolveConfirm
      ElMessageBox.confirm = () => new Promise(resolve => { resolveConfirm = resolve })
      const pending = editor.remove(row)
      await Promise.resolve(); await Promise.resolve()
      assert.equal(typeof resolveConfirm, 'function')
      deleteProps.role = '质控管理员'; await nextTick(); resolveConfirm(); await pending
      assert.equal(editor.rows.length, 1, 'role changes while confirming prevent deletion')
      assert.equal(deleted, undefined)
      deleteProps.role = '系统管理员'; await nextTick()
      editor.rows.push({ ...row })
      let asked = false
      ElMessageBox.confirm = () => { asked = true; return Promise.resolve() }
      await editor.remove(row)
      assert.equal(asked, false, 'ambiguous plan identifiers cannot be deleted')
      editor.rows.pop()
      await editor.remove(row)
      assert.deepEqual(deleted, [], 'confirmed deletion updates only the intended plan')
    } finally { deleteApp.unmount() }
    const unmountApp = mount({ render: () => h(Editor, { ...deleteProps, onUpdatePlans: value => { deleted = value } }) })
    const unmountedEditor = unmountApp._instance.subTree.component.setupState
    let resolveAfterUnmount
    ElMessageBox.confirm = () => new Promise(resolve => { resolveAfterUnmount = resolve })
    deleted = undefined
    const pendingUnmount = unmountedEditor.remove(unmountedEditor.rows[0])
    await Promise.resolve(); await Promise.resolve()
    unmountApp.unmount(); resolveAfterUnmount(); await pendingUnmount
    assert.equal(deleted, undefined, 'a confirmation resolved after leaving cannot delete')
    const update = state.projectPlans.map((row, index) => index ? { ...row } : { ...row, triggerRule: '授权修改' })
    state.savePlans(update, before, { role: '系统管理员', project: state.workspaceProjectNo })
    assert.equal(state.projectPlans[0].triggerRule, '授权修改')
    state.createTask(state.rows[0])
    assert.equal(state.projectRecords.length, tasksBefore + 1, 'authorized role can generate a task')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; ElMessageBox.confirm = oldConfirm; roles.setRole(originalRole); app.unmount() }
  console.log('Quality plans enforce matrix edit permissions and retain editor context')
} finally { await server.close() }
