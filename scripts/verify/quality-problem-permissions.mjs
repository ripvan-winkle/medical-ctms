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
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityProblemConfigView.vue')
  const { default: Editor } = await server.ssrLoadModule('/src/components/quality-management/dialogs/QualityProblemConfigDialog.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=problemConfig'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const app = mount(View), oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.canEdit, canEdit('quality.problemConfig', role), `${role} edit permission`) }
    roles.setRole('QC'); await nextTick(); assert.equal(state.canEdit, true, 'legacy QC permission')
    roles.setRole('科研处'); await nextTick()
    const before = JSON.stringify(state.problemCatalog)
    state.openConfig(); state.handleUpdate([], before, { role: '科研处', project: state.workspaceProjectNo })
    assert.equal(JSON.stringify(state.problemCatalog), before, 'read-only role cannot modify catalog')
    roles.setRole('系统管理员'); await nextTick()
    state.handleUpdate([], before, { role: '质控管理员', project: state.workspaceProjectNo })
    assert.equal(JSON.stringify(state.problemCatalog), before, 'different role cannot submit previous draft')

    const props = reactive({ modelValue: true, available: false, projectNo: 'P1', role: '科研处', catalog: [{ id: 1, code: 'A', category: '分类', title: '原问题', description: '描述', level: '一般' }] })
    let saved
    const editorApp = mount({ render: () => h(Editor, { ...props, onUpdateCatalog: (...args) => { saved = args } }) })
    try {
      const editor = editorApp._instance.subTree.component.setupState
      assert.equal(editor.current, false, 'direct link is unavailable for a read-only role')
      props.role = '系统管理员'; props.available = true; await nextTick()
      assert.equal(editor.current, true)
      editor.edit(editor.rows[0]); await nextTick(); editor.form.title = '草稿'
      props.role = '质控管理员'; await nextTick(); assert.equal(editor.current, false)
      editor.save(); assert.equal(saved, undefined)
      props.role = '系统管理员'; await nextTick(); assert.equal(editor.current, true); assert.equal(editor.form.title, '草稿')
      props.projectNo = 'P2'; await nextTick(); assert.equal(editor.current, false)
      props.projectNo = 'P1'; await nextTick(); assert.equal(editor.current, true); assert.equal(editor.form.title, '草稿')
      props.catalog[0].title = '外部修改'; await nextTick(); assert.equal(editor.current, false)
      props.catalog[0].title = '原问题'; await nextTick(); assert.equal(editor.current, true)
      editor.save(); assert.equal(saved[0][0].title, '草稿'); assert.deepEqual(saved[2], { project: 'P1', role: '系统管理员' })
    } finally { editorApp.unmount() }
    const updated = state.problemCatalog.map((row, index) => index ? { ...row } : { ...row, title: '授权修改' })
    state.handleUpdate(updated, before, { role: '系统管理员', project: state.workspaceProjectNo })
    assert.equal(state.problemCatalog[0].title, '授权修改', 'authorized save reaches the shared catalog')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  console.log('Problem catalog enforces matrix edit permissions and preserves draft context')
} finally { await server.close() }
