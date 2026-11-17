import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/common/ApprovalDocDialog.vue')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] }); await router.push('/'); await router.isReady()
  function issuer(record) {
    const app = renderer.createApp(View, { modelValue: true, page: true, scope: '遗传办', issuerKey: 'issuer', record })
    app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
    const value = app._instance.setupState.form.issuer; app.unmount(); return value
  }
  assert.equal(issuer({ subject: '申报主体' }), '', 'applicant is not the issuing authority')
  assert.equal(issuer({ subject: '申报主体', issuer: '已登记的发证机构' }), '已登记的发证机构', 'editing preserves the recorded issuer')
  console.log('Human genetics approval does not infer the issuer from the applicant')
} finally { await server.close() }
