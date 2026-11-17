import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/DocumentFileManager.vue')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/document', component: {} }] })
  await router.push('/workspace/1/document?view=files&detail=document-batch-upload'); await router.isReady()
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), originalNo = project.projectNo
  try {
    await nextTick()
    assert.equal(s.batchCurrent, true)
    for (const name of ROLE_LIST) {
      role.value = name; await nextTick()
      assert.equal(s.fileEditAllowed, canEdit('document.files', name), `${name} file editing follows the matrix`)
      if (name !== '系统管理员') assert.equal(s.batchCurrent, false, `${name} cannot inherit another role's batch draft`)
    }
    role.value = '系统管理员'; await nextTick()
    assert.equal(s.batchCurrent, true, 'original role restores the batch draft')
    project.projectNo = 'TEMP-RENAMED'; await nextTick()
    assert.equal(s.batchCurrent, false, 'a changed project number cannot inherit the batch draft')
    project.projectNo = originalNo; await nextTick()
    assert.equal(s.batchCurrent, true, 'restoring the project number resumes the batch draft')
  } finally { project.projectNo = originalNo; role.value = '系统管理员'; app.unmount() }
  console.log('Document file edits follow the matrix and batch drafts retain their original role')
} finally { await server.close() }
