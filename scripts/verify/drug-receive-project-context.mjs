import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/drug-management/dialogs/DrugReceiveDialog.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/drug-batch', component: {} }] })
  await router.push('/drug-batch?view=receive&detail=drug-receive-create'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View, { modelValue: true, allowed: true }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  try {
    state.form.projectNo = 'CTMS-2026-001'; state.onProjectChange(state.form.projectNo); await nextTick()
    assert(state.craUsers.some(user => user.value.includes('user03')), 'project 1 includes its CRA')
    state.form.deliverer = state.craUsers.find(user => user.value.includes('user03')).value
    state.form.projectNo = 'CTMS-2026-003'; state.onProjectChange(state.form.projectNo); await nextTick()
    assert.equal(state.form.deliverer, '', 'changing project clears the previously selected deliverer')
    assert(!state.craUsers.some(user => user.value.includes('user03')), 'project 3 does not include a project 1 CRA without the role there')
    assert(state.craUsers.some(user => user.value.includes('user01')), 'project 3 includes its own CRA')
    assert.equal(state.form.projectName, '新型抗凝药房颤研究')
  } finally { app.unmount() }
} finally { await server.close() }
console.log('Hospital delivery options follow the selected project and clear stale deliverers')
