import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/RecruitmentManagementView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/recruitment', component: {} }] })
  await router.push('/workspace/1/recruitment?view=screening'); await router.isReady()
  const app = renderer.createApp(View, { scoped: true })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), original = project.projectNo
  try {
    assert.equal(state.validProject, true)
    assert.equal(state.projectNo, original)
    projectRows.push({ id: 99999, projectNo: original })
    await nextTick()
    assert.equal(state.validProject, false)
    assert.equal(state.scopeOpened, true, 'invalid scope retains the mounted view')
    projectRows.pop()
    await nextTick()
    assert.equal(state.validProject, true)
    project.projectNo = 'RENAMED-PROJECT'
    await nextTick()
    assert.equal(state.validProject, false, 'renumbered project cannot inherit an old view')
    assert.equal(state.projectNo, original)
    project.projectNo = original
    await nextTick()
    assert.equal(state.validProject, true)
    await router.push('/workspace/2/recruitment?view=screening')
    await nextTick()
    assert.equal(state.projectNo, 'CTMS-2026-002')
    assert.equal(state.validProject, true)
    assert.equal(state.scopeOpened, true)
  } finally { project.projectNo = original; app.unmount() }
  console.log('Project recruitment freezes an invalid scope and restores the original context')
} finally { await server.close() }
