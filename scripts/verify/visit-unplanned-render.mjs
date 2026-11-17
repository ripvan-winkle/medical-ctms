import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/VisitScheduleView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  const original = roles.role.value
  async function render(id) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
    await router.push(`/workspace/${id}/visit?view=schedule&detail=visit-unplanned`); await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  try {
    const valid = await render('1')
    assert.match(valid, /unplanned-visit-page/)
    assert.match(valid, /management-table-wrap" style="display:none/)
    assert.match(await render('99999'), /当前项目不存在或无权新建计划外访视/)
    roles.setRole('CRA')
    assert.match(await render('1'), /当前项目不存在或无权新建计划外访视/)
    roles.setRole('CRC')
    assert.match(await render('1'), /unplanned-visit-page/)
    roles.setRole('无权限测试角色')
    assert.match(await render('1'), /当前项目不存在或无权新建计划外访视/)
  } finally { roles.setRole(original) }
  console.log('Unplanned visit page retains the list and rejects invalid project or role')
} finally { await server.close() }
