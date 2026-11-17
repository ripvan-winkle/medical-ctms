import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/DrugManagementView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  async function render(path) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
    await router.push(path); await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.component('ElTable', { render: () => h('div') })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('/workspace/1/drug?view=inventory&detail=drug&record=1')
  assert.match(valid, /KX260501/)
  const repeated = await render('/workspace/1/drug?view=inventory&detail=drug&record=1&record=1')
  assert.doesNotMatch(repeated, /KX260501/)
  assert.match(repeated, /药品批次不存在、编号不唯一或当前页面不可访问/)
  assert.match(await render('/workspace/99999/drug?view=inventory'), /项目编号已变更或无法唯一确认/)
  const project = projectRows.find(row => String(row.id) === '1')
  const duplicate = { ...project, id: 'scope-test-duplicate' }
  projectRows.push(duplicate)
  try {
    const ambiguous = await render('/workspace/1/drug?view=inventory&detail=drug&record=1')
    assert.match(ambiguous, /项目编号已变更或无法唯一确认/)
    assert.doesNotMatch(ambiguous, /KX260501/)
  } finally {
    projectRows.splice(projectRows.indexOf(duplicate), 1)
  }
  console.log('Drug project view rejects missing or ambiguous projects and repeated record parameters')
} finally {
  await server.close()
}
