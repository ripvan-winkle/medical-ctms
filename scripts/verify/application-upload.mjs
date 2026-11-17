import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/dialogs/ApplicationDialog.vue')
  const form = reactive({ projectType: '药物临床试验', projectSubType: '注册类药物临床试验', phase: 'III期', uploadedDocuments: {} })
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, { form }) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  state.handleFileChange({ key: 'protocol' }, { name: 'demo.pdf', size: 10, raw: { type: 'application/pdf' } })
  await nextTick()
  assert.equal(form.uploadedDocuments.protocol.name, 'demo.pdf')
  assert.ok(form.uploadedDocuments.protocol.updatedAt)
  state.removeFile({ key: 'protocol' })
  assert.equal(form.uploadedDocuments.protocol, undefined)
  app.unmount()
  console.log('Application upload selection and removal update the draft')
} finally { await server.close() }
