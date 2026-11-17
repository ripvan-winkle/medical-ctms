import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/drug-management/views/DrugReportView.vue')
  const { drugInventoryRows } = await server.ssrLoadModule('/src/data/drugManagement.js')
  const batch = drugInventoryRows.find(row => row.projectNo === 'CTMS-2026-001')
  async function render(projectId, record) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/drug`, query: { view: 'report', detail: 'drug-report-upload', record } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1', String(batch.id))
  assert.match(valid, /drug-report-page/)
  assert.match(valid, /dr-list" style="display:none/)
  assert.doesNotMatch(valid, /批次不存在、不唯一或项目、角色已变化/)
  assert.match(await render('1', 'missing'), /批次不存在、不唯一或项目、角色已变化/)
  assert.match(await render('99999', String(batch.id)), /批次不存在、不唯一或项目、角色已变化/)
  console.log('Drug report upload resolves a scoped batch and retains the report list')
} finally { await server.close() }
