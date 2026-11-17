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
  const { default: View } = await server.ssrLoadModule('/src/components/safety-management/views/SafetyEventView.vue')
  async function render(view) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
    await router.push({ path: '/workspace/1/safety', query: { view, detail: 'safety-event-edit', record: 'new' } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render('events'), /safety-form-page/)
  assert.doesNotMatch(await render('sae'), /safety-form-page/)
  role.value = '国家局监察员'
  assert.match(await render('events'), /事件不存在、项目无法确认或无权编辑/)
  role.value = 'CRC'
  assert.doesNotMatch(await render('events'), /事件不存在、项目无法确认或无权编辑/)
  console.log('Safety event editor checks submenu and editing permission')
} finally { await server.close() }
