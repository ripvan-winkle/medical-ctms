import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/SubjectManagementView.vue')
  async function render(projectId, view, record) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/subject`, query: { view, detail: 'subject', record } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render('1', 'exit', 'S001-024'), /subject-detail-page/)
  assert.match(await render('1', 'subjects', 'S001-018'), /subject-detail-page/)
  assert.match(await render('2', 'subjects', 'S001-018'), /试验参与者不存在或当前页面不可访问/)
  assert.match(await render('1', 'subjects', ['S001-018', 'S001-024']), /试验参与者不存在或当前页面不可访问/)
  console.log('Subject detail resolves unique scoped records, including the copied exit list')
} finally { await server.close() }
