import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/drug-management/views/DrugWarningView.vue')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
  await router.push('/workspace/1/drug?view=warning&detail=drug-isolate-dispose&record=1'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState
  assert.equal(s.disposeAllowed, true)
  const originalRole = s.role
  s.role = '国家局监察员'
  await nextTick()
  assert.equal(s.disposeAllowed, false, 'changed role invalidates the operation')
  s.role = originalRole
  const batch = s.disposeBatch
  const quantity = batch.isolatedQty
  batch.isolatedQty = quantity + 1
  await nextTick()
  assert.equal(s.disposeAllowed, false, 'changed batch invalidates the operation')
  const warning = s.ElMessage.warning; s.ElMessage.warning = () => {}
  s.onDispose({ type: '解除隔离', qty: 1, reason: '测试' })
  assert.equal(batch.isolatedQty, quantity + 1, 'stale form cannot mutate the batch')
  batch.isolatedQty = quantity
  s.ElMessage.warning = warning
  app.unmount()
  const { default: Dispose } = await server.ssrLoadModule('/src/components/drug-management/dialogs/DrugIsolateDisposeDialog.vue')
  const saves = []
  const dispose = renderer.createApp(Dispose, { modelValue: true, projectNo: 'CTMS-2026-001', drug: { isolatedQty: 0 }, onSave: value => saves.push(value) })
  dispose.config.warnHandler = () => {}; dispose.provide(Symbol.for('v-scx'), {}); dispose.use(router); dispose.mount({ children: [] })
  const form = dispose._instance.setupState
  assert.equal(form.max, 0, 'zero isolated quantity remains zero')
  const disposeWarning = form.ElMessage.warning; form.ElMessage.warning = () => {}
  form.save()
  assert.equal(saves.length, 0, 'zero isolated quantity cannot be submitted')
  form.ElMessage.warning = disposeWarning
  dispose.unmount()
  console.log('Drug warning disposal rejects changed role and batch context')
} finally { await server.close() }
