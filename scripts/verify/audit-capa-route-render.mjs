import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Workbench } = await server.ssrLoadModule('/src/components/quality-management/dialogs/AuditWorkbenchDrawer.vue')
  const finding = { uid: 'f1', item: '发现项', status: '待整改', capa: { submittedAt: 'today', verified: false } }
  async function render(mode, items, available = true, editable = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/audit', component: {} }] })
    await router.push({ path: '/audit', query: { detail: 'audit-workbench', record: 'AUD-1', mode, finding: 'f1' } })
    await router.isReady()
    const app = createSSRApp(Workbench, { modelValue: true, available, editable, task: { taskNo: 'AUD-1', status: '进行中', issueItems: items, auditItems: [] } })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const edit = await render('capa', [finding])
  assert.match(edit, /编辑 CAPA/)
  assert.match(edit, /audit-workbench" style="display:none/)
  assert.doesNotMatch(edit, /发现项不存在、不唯一/)
  assert.doesNotMatch(await render('capa-verify', [finding]), /发现项不存在、不唯一/)
  assert.match(await render('capa', [finding, { ...finding }]), /发现项不存在、不唯一/)
  assert.match(await render('capa', [finding], false), /发现项不存在、不唯一/)
  assert.match(await render('capa', [finding], true, false), /发现项不存在、不唯一/)
  assert.match(await render('capa', [{ ...finding, status: '已关闭' }]), /发现项不存在、不唯一/)
  assert.match(await render('capa-verify', [{ ...finding, capa: {} }]), /发现项不存在、不唯一/)
  console.log('Audit CAPA routes retain the workbench and reject unavailable or ineligible findings')
} finally { await server.close() }
