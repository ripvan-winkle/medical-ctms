import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Workbench } = await server.ssrLoadModule('/src/components/remote-monitoring/RemoteMonitoringWorkbench.vue')
  const { remoteVisits } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const visit = remoteVisits[0]
  async function render(record = visit.visitNo) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
    await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record, tab: 'findings', mode: 'finding-detail', finding: visit.findings[0].no } }); await router.isReady()
    const app = createSSRApp(Workbench, { activeRole: 'CRA' })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render(), /发现项 F-001/)
  assert.match(await render('not-a-visit'), /远程访视不存在/)
  assert.match(await render([visit.visitNo, 'other']), /远程访视不存在/)
  const project = projectRows.find(row => String(row.id) === '1')
  const other = projectRows.find(row => String(row.id) !== '1'), original = other.projectNo
  try {
    other.projectNo = project.projectNo
    const html = await render()
    assert.match(html, /项目不唯一/)
    assert.doesNotMatch(html, /发现项 F-001/)
  } finally { other.projectNo = original }
  console.log('Remote visit finding routes require a unique project and a unique visit')
} finally { await server.close() }
