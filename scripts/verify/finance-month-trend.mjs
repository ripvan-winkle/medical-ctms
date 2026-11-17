import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/finance-management/views/FinanceStatisticsView.vue')
  const props = reactive({ contracts: [], subjects: [], incomes: [{ date: '2026-09-01', amount: 0 }], expenses: [{ date: '2026-09-03', amount: 0, status: '已支付' }] })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=statistics'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  try {
    const state = app._instance.subTree.component.setupState
    assert.equal(state.monthMax, 1, 'zero-valued data must not divide by zero')
    assert.equal(state.byMonth[0].income / state.monthMax * 100, 0)
    props.incomes[0].amount = 100; await nextTick()
    assert.equal(state.monthMax, 100)
    assert.equal(state.byMonth[0].income / state.monthMax * 100, 100)
    props.incomes = []; props.expenses = []; await nextTick()
    assert.equal(state.monthMax, 1)
    assert.equal(state.byMonth.length, 0)
  } finally { app.unmount() }
  console.log('Finance monthly trend handles zero, nonzero and empty data safely')
} finally { await server.close() }
