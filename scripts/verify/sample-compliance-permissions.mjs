import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/sample-management/views/SampleComplianceView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { role } = useRoleManagement()
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
  await router.push('/workspace/1/sample?view=compliance')
  await router.isReady()
  async function render(name, allowed = true) {
    role.value = name
    const app = createSSRApp(View, { allowed })
    app.config.warnHandler = () => {}
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.component('ElTable', { render: () => h('div') })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render('PI'), /当前角色仅可查看合规记录/)
  for (const name of ['系统管理员', 'CRC', 'PM']) assert.doesNotMatch(await render(name), /当前角色仅可查看合规记录/)
  assert.match(await render('系统管理员', false), /当前项目不存在、编号不唯一或无权查看合规清单/)
  console.log('Sample compliance distinguishes view and edit permissions for matrix and legacy roles')
} finally { await server.close() }
