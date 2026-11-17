import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityTaskView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = 'CRA'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=tasks&detail=quality-task-edit&record=new')
  await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), original = project.projectNo
  try {
    assert.equal(state.editorMounted, true)
    assert.equal(state.editorAvailable, true)
    project.projectNo = ''
    await nextTick()
    assert.equal(state.editorMounted, true, 'invalid scope must keep the editor mounted')
    assert.equal(state.editorAvailable, false)
    project.projectNo = original
    await nextTick()
    assert.equal(state.editorAvailable, true)
    role.value = '系统管理员'
    await nextTick()
    assert.equal(state.editorMounted, true, 'role switch must keep the editor mounted')
    assert.equal(state.editorAvailable, false, 'another editing role must not inherit the draft')
    role.value = 'CRA'
    await nextTick()
    assert.equal(state.editorAvailable, true)
  } finally { project.projectNo = original; app.unmount() }
  console.log('Quality task draft retains its original project and role context')
} finally { await server.close() }
