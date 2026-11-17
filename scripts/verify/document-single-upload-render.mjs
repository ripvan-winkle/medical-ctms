import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/DocumentFileManager.vue')
  async function render(projectId, record, detail = 'document-upload') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/document', component: {} }] })
    await router.push({ path: `/workspace/${projectId}/document`, query: { view: 'files', detail, record } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElTree', { render: () => h('div') })
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1', 'kx-protocol')
  assert.match(valid, /document-upload-page/)
  assert.match(valid, /document-manager-shell" style="display:none/)
  assert.doesNotMatch(valid, /目录不存在、不唯一或项目、角色已变化/)
  assert.match(await render('1', 'missing'), /目录不存在、不唯一或项目、角色已变化/)
  assert.match(await render('2', 'kx-protocol'), /目录不存在、不唯一或项目、角色已变化/)
  assert.match(await render('1', 'kx-subj-S001-018'), /目录不存在、不唯一或项目、角色已变化/)
  const versions = await render('1', 'file-kx-protocol', 'document-versions')
  assert.match(versions, /document-version-page/)
  assert.match(versions, /document-manager-shell" style="display:none/)
  assert.doesNotMatch(versions, /文件不存在、不唯一或项目、角色已变化/)
  assert.match(await render('1', 'missing', 'document-versions'), /文件不存在、不唯一或项目、角色已变化/)
  assert.match(await render('2', 'file-kx-protocol', 'document-versions'), /文件不存在、不唯一或项目、角色已变化/)
  console.log('Document upload and version pages resolve records in the visible project tree')
} finally { await server.close() }
