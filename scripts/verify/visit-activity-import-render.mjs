import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/VisitActivityView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  const originalRole = roles.role.value
  async function render(id) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
    await router.push(`/workspace/${id}/visit?view=activity&detail=visit-activity-import`)
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1')
  assert.match(valid, /va-import-page/)
  assert.match(valid, /visit-activity-list" style="display:none/)
  assert.doesNotMatch(valid, /当前项目或角色无权导入/)
  assert.match(await render('99999'), /当前项目或角色无权导入/)
  roles.setRole('无权限测试角色')
  assert.match(await render('1'), /当前项目或角色无权导入/)
  roles.setRole(originalRole)
  console.log('Visit activity import retains the list and rejects an invalid project')
} finally { await server.close() }
