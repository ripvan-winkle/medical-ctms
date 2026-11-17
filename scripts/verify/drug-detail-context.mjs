import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, reactive } from 'vue'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Detail } = await server.ssrLoadModule('/src/components/drug-management/dialogs/DrugDetailDrawer.vue')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const drug = reactive({ id: 1, codes: [], reports: [], logs: [] })
  const app = renderer.createApp(Detail, { page: true, drug })
  app.config.warnHandler = () => {}
  app.provide(Symbol.for('v-scx'), {})
  app.mount({ children: [] })
  const state = app._instance.setupState
  const originalRole = state.role
  try {
    state.codeKeyword = 'KX01'; state.codeStatus = '在库'; state.previewReport = { fileName: 'test.pdf' }; state.previewVisible = true
    state.role = originalRole === '业务管理员' ? '系统管理员' : '业务管理员'
    assert.equal(state.codeKeyword, '')
    assert.equal(state.codeStatus, '')
    assert.equal(state.previewVisible, false)
    assert.equal(state.previewReport, null)
    state.codeKeyword = 'KX02'; state.previewReport = { fileName: 'old.pdf' }; state.previewVisible = true
    drug.id = 2
    assert.equal(state.codeKeyword, '')
    assert.equal(state.previewVisible, false)
    assert.equal(state.previewReport, null)
  } finally {
    state.role = originalRole
    app.unmount()
  }
  console.log('Drug detail clears search and report preview when role or batch changes')
} finally {
  await server.close()
}
