import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/DocumentsSection.vue')
  const row = { key: 'doc-1', name: '研究资料', category: '方案', version: 'V1.0', fileName: 'sample.pdf' }
  async function render(record, fileTarget = 'P-1', rows = [row], allowed = true, detail = 'project-document-versions', canEdit = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
    await router.push({ path: '/project', query: { view: 'documents', detail, record, fileTarget } })
    await router.isReady()
    const app = createSSRApp(View, { rows, projectNo: 'P-1', projects: [{ projectNo: 'P-1' }], allowed, canEdit })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElButton', { render() { return h('button', this.$slots.default?.()) } })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('doc-1')
  assert.match(valid, /document-version-page/)
  assert.match(valid, /研究资料/)
  assert.match(valid, /<section(?=[^>]*\bid="documents")(?=[^>]*\bstyle="display:none)/)
  for (const html of [await render('missing'), await render('doc-1', 'P-2'), await render('doc-1', 'P-1', [row, { ...row }]), await render('doc-1', 'P-1', [row], false)]) assert.match(html, /项目或资料不存在、编号不唯一或当前角色无权访问/)
  const details = await render('doc-1', 'P-1', [row], true, 'project-document')
  assert.match(details, /资料详情 · 研究资料/)
  assert.match(details, /登记文件/)
  const readonlyDetails = await render('doc-1', 'P-1', [row], true, 'project-document', false)
  assert.match(readonlyDetails, /版本历史/)
  assert.doesNotMatch(readonlyDetails, />\s*(登记文件|批量上传|同步至 TMF)\s*<\/button>/)
  assert.match(details, /<section(?=[^>]*\bid="documents")(?=[^>]*\bstyle="display:none)/)
  for (const html of [await render('missing', 'P-1', [row], true, 'project-document'), await render('doc-1', 'P-2', [row], true, 'project-document'), await render('doc-1', 'P-1', [row, { ...row }], true, 'project-document'), await render('doc-1', 'P-1', [row], false, 'project-document')]) assert.match(html, /项目或资料不存在、编号不唯一或当前角色无权访问/)
  console.log('Project document history resolves within one project and retains its list')
} finally { await server.close() }
