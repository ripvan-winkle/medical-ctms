import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/subject-management/dialogs/SubjectDetailDrawer.vue')
  const { subjectRows } = await server.ssrLoadModule('/src/data/subjectManagement.js')
  const subject = subjectRows.find(row => row.screenNo === 'S001-018')
  async function render(mode, fileTarget) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
    await router.push({ path: '/workspace/1/subject', query: { detail: 'subject', record: subject.screenNo, tab: 'files', mode, fileTarget } })
    await router.isReady()
    const app = createSSRApp(View, { page: true, subject })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const create = await render('subject-file-new', 'SF-S001-018-1')
  assert.match(create, /subject-file-form/)
  assert.match(create, /上传试验参与者文件/)
  assert.doesNotMatch(create, /文件或目录不存在、不唯一/)
  assert.match(await render('subject-file-version', 'SF-F-001'), /上传新版本/)
  assert.match(await render('subject-file-version', 'SF-S001-018-1'), /文件或目录不存在、不唯一/)
  assert.match(await render('subject-file-new', 'missing'), /文件或目录不存在、不唯一/)
  assert.match(await render('subject-file-new', 'SF-S001-019-1'), /文件或目录不存在、不唯一/)
  assert.match(await render('subject-file-history', 'SF-F-001'), /sd-history-page/)
  assert.match(await render('subject-file-history', 'SF-S001-018-1'), /文件不存在、编号不唯一或不属于当前参与者/)
  assert.match(await render('subject-file-history', 'missing'), /文件不存在、编号不唯一或不属于当前参与者/)
  console.log('Subject file pages resolve folders and files only within the current subject')
} finally { await server.close() }
