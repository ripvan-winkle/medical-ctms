import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: DrugBatchView } = await server.ssrLoadModule('/src/views/DrugBatchDispatchView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  async function render(batch, role = '系统管理员') {
    useRoleManagement().setRole(role)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/drug-batch', component: {} }] })
    await router.push({ path: '/drug-batch', query: { view: 'dispatch', detail: 'drug-batch-dispatch', batch } })
    await router.isReady()
    const app = createSSRApp(DrugBatchView)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render(['1', '2'])
  assert.match(valid, /batch-dispatch-page/)
  assert.match(valid, /drug-batch-panel" style="display:none/)
  assert.doesNotMatch(valid, /批次不存在或不唯一/)
  assert.match(await render(['1', '1']), /批次不存在或不唯一/)
  assert.match(await render('999999'), /批次不存在或不唯一/)
  const readonly = await render('1', 'CRC')
  assert.match(readonly, /当前角色无权批量发药/)
  assert.doesNotMatch(await render('1', '药品管理员'), /当前角色无权批量发药/)
  console.log('Hospital batch dispatch route retains the list and rejects missing or duplicate batch IDs')
} finally { await server.close() }
