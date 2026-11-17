import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/DrugBatchDispatchView.vue')
  const { versions } = await server.ssrLoadModule('/src/composables/useVisitManagement.js')
  const { drugInventoryRows } = await server.ssrLoadModule('/src/data/drugManagement.js')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/drug-batch', component: {} }] })
  await router.push('/drug-batch?view=dispatch&detail=drug-batch-dispatch&batch=1'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const version = versions.value.find(row => row.projectNo === 'CTMS-2026-001' && row.status === '当前版本')
  const original = version.version
  const batch = drugInventoryRows.find(row => String(row.id) === '1')
  const snapshot = JSON.stringify(batch)
  const warning = state.ElMessage.warning
  state.ElMessage.warning = () => {}
  try {
    assert.equal(state.batchAllowed, true)
    state.form.qty = 3
    version.version = 'TEST-NEW-VERSION'
    await nextTick()
    assert.equal(state.batchAllowed, false, 'a changed version suspends the editor')
    assert.equal(state.form.qty, 3, 'draft is retained')
    state.confirmBatch()
    assert.equal(JSON.stringify(batch), snapshot, 'a stale version cannot change inventory')
    version.version = original
    await nextTick()
    assert.equal(state.batchAllowed, true)
    assert.equal(state.form.qty, 3)
    const unrelated = versions.value.find(row => row.projectNo !== 'CTMS-2026-001' && row.status === '当前版本')
    const oldOther = unrelated.version
    unrelated.version = 'TEST-UNRELATED'
    await nextTick()
    assert.equal(state.batchAllowed, true, 'unrelated project versions do not suspend the editor')
    unrelated.version = oldOther
  } finally {
    version.version = original
    state.ElMessage.warning = warning
    app.unmount()
  }
  console.log('Hospital batch draft rejects changed visit versions and resumes on restoration')
} finally { await server.close() }
