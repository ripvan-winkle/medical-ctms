import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/sample-management/dialogs/SampleManualEntryDialog.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
  await router.push('/workspace/1/sample'); await router.isReady()
  let result
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, { projectNo: 'CTMS-2026-001', available: true, subjectOptions: ['S001-018'], onSubmit: value => { result = value } }) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  await nextTick()
  const state = app._instance.subTree.component.setupState
  assert.equal(state.form.collectedBy, '')
  state.form.subjectNo = 'S001-018'
  state.submit()
  assert.equal(result.record.maskedName, '—')
  assert.equal(result.record.collectedBy, '')
  assert.equal(result.record.custody[0].operator, '未填写')
  assert.doesNotMatch(result.record.custody[0].note, /CRC/)
  app.unmount()
  console.log('Manual sample entry does not invent a name or collector')
} finally { await server.close() }
