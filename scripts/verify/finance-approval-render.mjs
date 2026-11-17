import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Board } = await server.ssrLoadModule('/src/components/finance-management/FinanceApprovalBoard.vue')
  const row = { id: 307, projectNo: 'P1', expenseNo: 'OUT-307', amount: 100 }
  async function render({ items = [row], allowed = true, record = '307', projectNo = 'P1' } = {}) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
    await router.push({ path: '/workspace/1/finance', query: { view: 'expense-approval', detail: 'finance-approval', record } }); await router.isReady()
    const app = createSSRApp(Board, { title: '支出审批', items, allowed, projectNo, role: '财务', noKey: 'expenseNo' })
    app.config.warnHandler = () => {}; app.component('ElTable', { render: () => h('div') }); app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } }); app.use(router)
    return renderToString(app)
  }
  assert.match(await render(), /OUT-307/)
  for (const options of [{ allowed: false }, { projectNo: 'P2' }, { record: 'missing' }, { record: ['307', '307'] }, { items: [row, { ...row, id: '307' }] }, { items: [row, { ...row, id: 308 }] }]) {
    assert.match(await render(options), /审批记录不存在、编号不唯一、项目不匹配或当前无权访问/)
  }
  console.log('Finance approval routes reject invalid, duplicate, cross-project and unauthorized records')
} finally { await server.close() }
