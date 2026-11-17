import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/views/DocumentPermissionView.vue')
  const { documentPermissions } = await server.ssrLoadModule('/src/data/documentPermissions.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/document', component: {} }] })
  await router.push('/workspace/1/document?view=permission&detail=document-permission-edit&record=kx-protocol'); await router.isReady()
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState, warn = ElMessage.warning
  const project = projectRows.find(row => String(row.id) === '1'), originalProjectNo = project.projectNo
  try {
    await nextTick(); assert.equal(s.formEditable, true)
    const before = JSON.stringify(documentPermissions['kx-protocol'])
    role.value = '质控管理员'; await nextTick()
    assert.equal(s.allowed, true); assert.equal(s.formEditable, false)
    ElMessage.warning = () => {}
    s.handleSave({ inherit: true })
    assert.equal(JSON.stringify(documentPermissions['kx-protocol']), before, 'read-only role cannot modify node permissions')
    role.value = '系统管理员'; await nextTick()
    assert.equal(s.formEditable, true, 'original role can resume the draft')
    project.projectNo = 'TEMP-RENAMED'; await nextTick()
    assert.equal(s.formEditable, false, 'a renamed project cannot inherit the draft')
    s.handleSave({ inherit: true })
    assert.equal(JSON.stringify(documentPermissions['kx-protocol']), before)
    project.projectNo = originalProjectNo; await nextTick()
    assert.equal(s.formEditable, true, 'restoring the original project resumes the draft')
    documentPermissions['kx-protocol'].data.roles.push('临时变更'); await nextTick()
    assert.equal(s.formEditable, false, 'changed permissions cannot be overwritten by a stale draft')
    documentPermissions['kx-protocol'].data.roles.pop(); await nextTick()
    assert.equal(s.formEditable, true)
  } finally { project.projectNo = originalProjectNo; ElMessage.warning = warn; role.value = '系统管理员'; app.unmount() }
  console.log('Document permission editing respects the matrix and original role context')
} finally { await server.close() }
