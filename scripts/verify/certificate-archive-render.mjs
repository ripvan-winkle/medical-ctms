import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/CertificateSection.vue')
  const rows = [{ approvalNo: 'A-1', projectNo: 'P-1', projectName: '测试项目', status: '已归档' }]
  async function render(record, data = rows, detail = 'certificate-archive', allowed = true, projects = [{ projectNo: 'P-1' }]) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
    await router.push({ path: '/project', query: { view: 'certificate', detail, record } })
    await router.isReady()
    const app = createSSRApp(View, { rows: data, documentsOf: () => [], projects, allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('A-1')
  assert.match(valid, /certificate-archive-page/)
  assert.match(valid, /测试项目/)
  assert.match(valid, /<section(?=[^>]*\bid="certificate")(?=[^>]*\bstyle="display:none)/)
  const unavailable = /批件或项目不存在、编号不唯一或当前角色无权访问/
  assert.match(await render('missing'), unavailable)
  assert.match(await render('A-1', [...rows, { ...rows[0] }]), unavailable)
  const pkg = await render('A-1', rows, 'certificate-package')
  assert.match(pkg, /立项批件 · 资料包/)
  assert.match(pkg, /<section(?=[^>]*\bid="certificate")(?=[^>]*\bstyle="display:none)/)
  for (const html of [await render('missing', rows, 'certificate-package'), await render('A-1', [...rows, { ...rows[0] }], 'certificate-package'), await render('A-1', rows, 'certificate-package', false), await render('A-1', rows, 'certificate-package', true, [])]) assert.match(html, unavailable)
  console.log('Certificate archive routes resolve a unique record and retain the list')
} finally { await server.close() }
