import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { remoteVisits } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const { default: VisitDetail } = await server.ssrLoadModule('/src/components/remote-monitoring/dialogs/RemoteVisitDetailDrawer.vue')
  const visit = structuredClone(remoteVisits[0])
  async function render(scope, visitData = visit) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
    await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record: visit.visitNo, mode: 'finding-new', ...(scope === undefined ? {} : { scope }) } })
    await router.isReady()
    const app = createSSRApp(VisitDetail, { visit: visitData, activeRole: 'CRA' })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render(visit.scopes[0].category)
  assert.match(valid, /finding-page/)
  assert.doesNotMatch(valid, /访视、项目、角色或监查范围已变化/)
  assert.doesNotMatch(await render(undefined), /访视、项目、角色或监查范围已变化/)
  assert.match(await render('不存在'), /访视、项目、角色或监查范围已变化/)
  const duplicate = structuredClone(visit)
  duplicate.scopes.push({ ...duplicate.scopes[0] })
  assert.match(await render(visit.scopes[0].category, duplicate), /访视、项目、角色或监查范围已变化/)
  assert.match(await render(['a', 'b']), /访视、项目、角色或监查范围已变化/)
  async function renderDetail(finding, visitData = visit) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
    await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record: visit.visitNo, tab: 'findings', mode: 'finding-detail', finding } }); await router.isReady()
    const app = createSSRApp(VisitDetail, { visit: visitData, activeRole: 'CRA' })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const first = visit.findings[0]
  const detail = await renderDetail(first.no)
  assert.match(detail, /发现项 F-001/)
  assert.ok(detail.includes(first.description) && detail.includes(first.action), 'finding and action text are visible')
  assert.match(await renderDetail('missing'), /发现项不存在/)
  const duplicateFinding = structuredClone(visit)
  duplicateFinding.findings.push({ ...duplicateFinding.findings[0] })
  assert.match(await renderDetail(first.no, duplicateFinding), /编号不唯一/)
  assert.match(await renderDetail(['F-001', 'F-002']), /发现项不存在/)
  console.log('Remote Finding page accepts a unique scope or no scope and rejects ambiguous routes')
} finally { await server.close() }
