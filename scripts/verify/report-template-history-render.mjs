import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: key => key === 'ctms_current_role' ? '系统管理员' : null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { reportTemplates } = await server.ssrLoadModule('/src/data/reportTemplates.js')
  const { default: View } = await server.ssrLoadModule('/src/components/safety-management/views/ReportTemplateView.vue')
  async function render(record, projectId = '1') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/safety`, query: { view: 'reportTemplate', detail: 'safety-template-history', record } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const row = reportTemplates[0]
  const valid = await render(row.id)
  assert.match(valid, /rt-history-page/)
  assert.ok(valid.includes(row.name))
  assert.match(valid, /rt-view" style="display:none/)
  assert.match(await render('missing'), /模板不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render(row.id, '99999'), /模板不存在、编号不唯一或当前角色无权访问/)
  reportTemplates.push({ ...row })
  assert.match(await render(row.id), /模板不存在、编号不唯一或当前角色无权访问/)
  reportTemplates.pop()
  console.log('Report template history requires a unique template and valid project')
} finally { await server.close() }
