import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/followup-management/FollowUpPlanView.vue')
  const { followUpPlans } = await server.ssrLoadModule('/src/data/followUpPlan.js')
  async function render(projectId, record, allowed = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/followup', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/followup`, query: { view: 'plan', detail: 'followup-plan-edit', record } })
    await router.isReady()
    const app = createSSRApp(View, { allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1', 'FUP-001')
  assert.match(valid, /followup-plan-editor/)
  assert.match(valid, /fup-view" style="display:none/)
  assert.doesNotMatch(valid, /计划不存在或当前无权访问/)
  assert.doesNotMatch(await render('1', 'new'), /计划不存在或当前无权访问/)
  assert.match(await render('1', 'missing'), /计划不存在或当前无权访问/)
  assert.match(await render('1', 'FUP-001', false), /计划不存在或当前无权访问/)
  assert.match(await render('2', 'FUP-001'), /计划不存在或当前无权访问/)
  followUpPlans.push({ ...followUpPlans[0] })
  try { assert.match(await render('1', 'FUP-001'), /计划不存在或当前无权访问/) } finally { followUpPlans.pop() }
  console.log('Follow-up plan editor rejects missing, duplicate and inaccessible records')
} finally { await server.close() }
