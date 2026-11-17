import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const cases = [
    ['/src/components/followup-management/FollowUpTaskList.vue', 'planned', '随访任务', '全部任务'],
    ['/src/components/followup-management/FollowUpPlanView.vue', 'plan', '随访计划', '新增计划']
  ]
  for (const [source, view, label, content] of cases) {
    const { default: Component } = await server.ssrLoadModule(source)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/followup', component: {} }] })
    await router.push({ path: '/workspace/1/followup', query: { view } }); await router.isReady()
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
    assert.match(denied, new RegExp(`无权访问${label}`))
    assert(!denied.includes(content), `${label} does not present inaccessible controls or zero metrics`)
    const allowed = await render(true)
    assert(allowed.includes(content), `${label} retains its normal content when accessible`)
  }
  console.log('Follow-up inaccessible states hide empty metrics and inactive actions')
} finally { await server.close() }
