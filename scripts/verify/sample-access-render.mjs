import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const cases = [
    ['SampleInventoryView', 'inventory', '无权查看样本', '导出台账'],
    ['SampleChainView', 'chain', '无权查看流转记录', '流转追溯'],
    ['SampleDisposalView', 'disposal', '无权查看样本处置', '待处置样本'],
    ['SampleAuditView', 'audit', '无权查看审计记录', '审计记录总数']
  ]
  for (const [name, view, warning, content] of cases) {
    const { default: Component } = await server.ssrLoadModule(`/src/components/sample-management/views/${name}.vue`)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
    await router.push({ path: '/workspace/1/sample', query: { view } }); await router.isReady()
    const render = async allowed => {
      const app = createSSRApp(Component, { allowed })
      app.config.warnHandler = () => {}
      app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
      app.component('ElTable', { render: () => h('div') })
      app.component('ElButton', { render() { return h('button', this.$slots.default?.()) } })
      app.use(router)
      return renderToString(app)
    }
    const denied = await render(false)
    assert(denied.includes(warning), `${name} explains the unavailable scope`)
    assert(!denied.includes(content), `${name} hides inaccessible controls and zero metrics`)
    assert((await render(true)).includes(content), `${name} retains content when accessible`)
  }
  console.log('Sample unavailable views hide empty metrics and inactive actions')
} finally { await server.close() }
