import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { subjectRows } = await server.ssrLoadModule('/src/data/subjectManagement.js')
  subjectRows.push({ screenNo: 'TEST-DISPOSE-SUBJECT', projectNo: 'CTMS-2026-001', history: [] })
  const { sampleDisposalCandidates } = await server.ssrLoadModule('/src/data/sampleStore.js')
  sampleDisposalCandidates.value.push({ id: 'TEST-DISPOSE', subjectNo: 'TEST-DISPOSE-SUBJECT', type: '全血', reason: '到期', basis: '方案', suggestion: '销毁' })
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { role } = useRoleManagement()
  role.value = '系统管理员'
  const { default: SampleDisposalView } = await server.ssrLoadModule('/src/components/sample-management/views/SampleDisposalView.vue')
  async function render(id, allowed = true) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
    await router.push(`/workspace/1/sample?view=disposal&detail=sample-dispose&record=${id}`)
    await router.isReady()
    const app = createSSRApp(SampleDisposalView, { allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElAlert', { props: ['title'], render() { return h('p', this.title) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('TEST-DISPOSE')
  assert.match(valid, /sample-disposal-page/)
  assert.match(valid, /sd-view" style="display:none/)
  assert.doesNotMatch(valid, /样本不存在、状态已变化或当前项目与角色无法处置/)
  assert.match(await render('missing'), /样本不存在、状态已变化或当前项目与角色无法处置/)
  assert.match(await render('TEST-DISPOSE', false), /样本不存在、状态已变化或当前项目与角色无法处置/)
  role.value = 'CRC'
  assert.match(await render('TEST-DISPOSE'), /样本不存在、状态已变化或当前项目与角色无法处置/)
  role.value = 'PI'
  assert.doesNotMatch(await render('TEST-DISPOSE'), /样本不存在、状态已变化或当前项目与角色无法处置/)
  sampleDisposalCandidates.value.push({ ...sampleDisposalCandidates.value.at(-1) })
  assert.match(await render('TEST-DISPOSE'), /样本不存在、状态已变化或当前项目与角色无法处置/)
  console.log('Sample disposal route resolves unique project candidates and retains its list')
} finally { await server.close() }
