import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, reactive } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Dialog } = await server.ssrLoadModule('/src/components/quality-management/dialogs/QualityReplyDialog.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] }); await router.push('/'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const props = reactive({ modelValue: true, available: true, record: { taskNo: 'Q1' } }), saved = []
  const app = renderer.createApp({ render: () => h(Dialog, { ...props, onSave: payload => saved.push(payload) }) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  try {
    state.form.response = '初始回复'
    let finish
    const attempt = async mutate => {
      state.formRef = { validate: () => new Promise(resolve => { finish = resolve }) }
      const pending = state.submit()
      await mutate(); await nextTick(); finish(true); await pending
    }
    await attempt(async () => { props.available = false })
    assert.equal(saved.length, 0, 'permission loss during validation rejects the save')
    props.available = true; await nextTick()
    await attempt(async () => { state.form.response = '后续修改' })
    assert.equal(saved.length, 0, 'unvalidated edits cannot be submitted')
    await attempt(async () => { props.record = { taskNo: 'Q2' } })
    assert.equal(saved.length, 0, 'a changed record cannot receive the old reply')
    await attempt(async () => {})
    assert.deepEqual(saved.map(x => x.response), ['后续修改'], 'unchanged validated input submits')
  } finally { app.unmount() }
} finally { await server.close() }
console.log('Quality reply rechecks permission, record and draft after asynchronous validation')
