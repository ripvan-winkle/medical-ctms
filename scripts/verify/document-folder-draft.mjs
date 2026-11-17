import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const listeners = new Map()
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/dialogs/NewFolderDialog.vue')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }, { path: '/other', component: {} }] })
  await router.push('/project'); await router.isReady()
  const saved = []
  const app = renderer.createApp(View, { modelValue: false, available: true, onSave: value => saved.push(value) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  app._instance.props.modelValue = true
  await nextTick()
  const state = app._instance.setupState
  state.form.name = '草稿目录'
  await nextTick()
  let prevented = false
  listeners.get('beforeunload')({ preventDefault() { prevented = true }, returnValue: undefined })
  assert.equal(prevented, true)
  app._instance.props.available = false
  state.save()
  assert.equal(saved.length, 0, 'changed target cannot receive a save')
  assert.equal(state.form.name, '草稿目录')
  app._instance.props.available = true
  state.save()
  assert.equal(saved[0].name, '草稿目录')
  app.unmount()
  console.log('Folder draft survives access changes and cannot save while unavailable')
} finally { await server.close() }
