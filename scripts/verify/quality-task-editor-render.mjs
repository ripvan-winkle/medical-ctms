import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = '系统管理员'
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityTaskView.vue')
  async function render(view) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
    await router.push({ path: '/workspace/1/quality', query: { view, detail: 'quality-task-edit', record: 'new' } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render('tasks'), /quality-task-editor/)
  assert.doesNotMatch(await render('issues'), /quality-task-editor/)
  role.value = 'PI'
  assert.match(await render('tasks'), /当前项目或角色无权编辑质控任务/)
  role.value = 'CRA'
  assert.doesNotMatch(await render('tasks'), /当前项目或角色无权编辑质控任务/)
  console.log('Quality task editor checks submenu and create permission')
} finally { await server.close() }
