import assert from 'node:assert/strict'
import { subjectCurrentStatusEvent, subjectStatusReason } from '../../src/utils/subjectOverviewStats.js'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

const row = { status: '退出', history: [{ status: '退出', reason: '撤回同意', time: '2026-01-01' }, { status: '筛选中', reason: '签署知情同意', time: '2026-01-02' }] }
assert.equal(subjectStatusReason(row), '撤回同意')
assert.equal(subjectCurrentStatusEvent(row).time, '2026-01-01')
assert.equal(subjectStatusReason({ ...row, history: [...row.history, { status: '退出', reason: ' ' }] }), '')
assert.equal(subjectStatusReason({ status: '筛选失败', exitReason: '不符合条件' }), '不符合条件')
assert.equal(subjectStatusReason({ status: '退出', history: [{ status: '退出', reason: '模拟批量导入' }] }), '')

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/subject-management/views/SubjectExitView.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
  await router.push('/workspace/1/subject?view=exit'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  assert.ok(state.exitRows.some(s => s.status === '结束'))
  assert.equal(state.riskExitRows.length, state.exitRows.filter(s => s.status !== '结束').length)
  assert.equal(state.reasonStats.reduce((n, s) => n + s.count, 0), state.riskExitRows.length)
  const selected = state.exitRows.find(s => s.status === '筛选失败').lastReason
  assert.ok(state.reasonOptions.includes(selected))
  state.reasonFilter = selected; await nextTick()
  assert.ok(state.rows.length > 0 && state.rows.every(s => s.lastReason === selected))
  app.unmount()
  console.log('Exit reasons follow current status, exclude normal completion from distribution, and filter actual values')
} finally { await server.close() }
