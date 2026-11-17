import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { remoteVisits, accessApplications } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const { default: VisitDetail } = await server.ssrLoadModule('/src/components/remote-monitoring/dialogs/RemoteVisitDetailDrawer.vue')
  const visit = JSON.parse(JSON.stringify(remoteVisits[0]))
  async function render(category, visitData = visit, editable = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
    await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record: visit.visitNo, mode: 'secure-review', scope: category } })
    await router.isReady()
    const app = createSSRApp(VisitDetail, { visit: visitData, activeRole: 'CRA', applications: accessApplications, editable })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const category = visit.scopes[0].category
  const existing = await render(category)
  assert.match(existing, /secure-review-page/)
  assert.match(existing, /远程安全阅览/)
  const readOnly = await render(category, visit, false)
  assert.match(readOnly, /远程安全阅览/)
  assert.doesNotMatch(readOnly, /完成当前 Scope/, 'read-only users cannot mark the scope complete')
  const missing = await render('不存在的范围')
  assert.match(missing, /监查范围不存在或不唯一/)
  const duplicate = structuredClone(visit)
  duplicate.scopes.push({ ...duplicate.scopes[0] })
  assert.match(await render(category, duplicate), /监查范围不存在或不唯一/)
  console.log('Remote secure review routes require a unique visit scope')
} finally {
  await server.close()
}
