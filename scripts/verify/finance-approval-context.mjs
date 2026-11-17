import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Board } = await server.ssrLoadModule('/src/components/finance-management/FinanceApprovalBoard.vue')
  const row = reactive({ id: 307, projectNo: 'P1', expenseNo: 'OUT-307', amount: 100 })
  const props = reactive({ title: '支出审批', items: [row], allowed: true, projectNo: 'P1', role: '财务', noKey: 'expenseNo' })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=expense-approval&detail=finance-approval&record=307'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(Board, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  assert.equal(state.approvalCurrent, true)
  state.opinion = '待确认草稿'
  props.allowed = false; props.projectNo = ''; props.items = []; await nextTick()
  assert.equal(state.approvalCurrent, false)
  assert.equal(state.opinion, '待确认草稿')
  props.allowed = true; props.projectNo = 'P1'; props.items = [row]; await nextTick()
  assert.equal(state.approvalCurrent, true)
  assert.equal(state.opinion, '待确认草稿')
  props.role = '其他角色'; await nextTick(); assert.equal(state.approvalCurrent, false)
  props.role = '财务'; await nextTick(); assert.equal(state.approvalCurrent, true)
  row.amount = 101; await nextTick(); assert.equal(state.approvalCurrent, false)
  row.amount = 100; props.items.push({ ...row, id: '307' }); await nextTick(); assert.equal(state.approvalCurrent, false)
  props.items.pop(); await nextTick(); assert.equal(state.approvalCurrent, true)
  assert.equal(state.opinion, '待确认草稿')
  app.unmount()
  console.log('Finance approval draft survives scope loss; role, record changes and duplicate IDs pause approval')
} finally { await server.close() }
