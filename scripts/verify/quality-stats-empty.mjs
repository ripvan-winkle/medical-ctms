import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityStatsView.vue')
  const { useQualityManagement } = await server.ssrLoadModule('/src/composables/useQualityManagement.js')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=stats'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const records = app.runWithContext(() => useQualityManagement()).records
  const original = records.value
  try {
    records.value = []; await nextTick()
    assert.equal(state.levelTotal, 0, 'an empty project has no classified tasks')
    assert.ok(state.levelStats.every(row => row.total === 0))
    assert.ok(state.trendStats.every(row => row.total === 0 && row.issues === 0))
    records.value = original; await nextTick()
    assert.equal(state.levelTotal, state.levelStats.reduce((sum, row) => sum + row.total, 0))
  } finally { records.value = original; app.unmount() }
  console.log('Quality statistics preserve a zero total for projects without classified tasks')
} finally { await server.close() }
