import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/WorkbenchView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/:section', component: {} }, { path: '/project', component: {} }] })
  await router.push('/workspace/1/workbench'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  try {
    const state = app._instance.setupState
    assert.equal(state.validProject, true)
    await router.push('/workspace/99999/workbench'); await nextTick(); assert.equal(state.validProject, false)
    state.go('subject#subjects'); await nextTick(); assert.equal(router.currentRoute.value.path, '/workspace/99999/workbench', 'invalid project cannot navigate to project modules')
    await router.push('/workspace/1/workbench'); await nextTick(); assert.equal(state.validProject, true)
    const original = projectRows.find(project => String(project.id) === '1')
    const duplicate = { ...original, id: 'workbench-test-duplicate' }
    projectRows.push(duplicate); await nextTick(); assert.equal(state.validProject, false, 'duplicate project numbers are unavailable')
    projectRows.pop(); await nextTick(); assert.equal(state.validProject, true, 'restoring unique project restores workbench')
    projectRows.push({ ...original }); await nextTick(); assert.equal(state.validProject, false, 'duplicate project ids are unavailable')
    projectRows.pop(); await nextTick(); assert.equal(state.validProject, true)
  } finally { app.unmount() }
  console.log('Workbench refuses missing or ambiguous project scope and restores valid context')
} finally { await server.close() }
