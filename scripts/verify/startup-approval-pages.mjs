import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const store = await server.ssrLoadModule('/src/data/startupApprovals.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  const cases = [
    ['InstitutionReviewView', 'institution-review', 'startup-institution-approval', 'institutionReviewRows', '机构', { reviewer: '测试机构' }],
    ['EthicsReviewView', 'ethics-review', 'startup-ethics-approval', 'ethicsReviewRows', '伦理', { committee: '测试委员会', type: '年度跟踪审查' }],
    ['HgracApprovalView', 'hgrac-approval', 'startup-hgrac-approval', 'hgracRows', '遗传办', { subject: '测试机构' }]
  ]
  async function render(View, view, detail, record) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
    await router.push({ path: '/workspace/1/startup', query: { view, detail, record } })
    await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.component('ElAlert', { props: ['title'], render() { return h('div', this.title) } })
    app.use(router)
    return renderToString(app)
  }
  for (const [component, view, detail, storeKey, label, fields] of cases) {
    const { default: View } = await server.ssrLoadModule(`/src/components/recruitment-management/${component}.vue`)
    const rows = store[storeKey]
    const row = { id: 'test-approval', projectNo: 'CTMS-2026-001', docName: '测试审查', ...fields }
    const inherited = { id: 'test-inherited', projectNo: row.projectNo, approvalNo: 'EC-ORIGINAL', approvalDate: '2026-01-01', validTo: '2028-01-01' }
    rows.value.push(row)
    if (label === '伦理') rows.value.push(inherited)
    try {
      roles.setRole('系统管理员')
      const valid = await render(View, view, detail, row.id)
      assert.match(valid, /approval-doc-page/)
      assert.ok(valid.includes(`批件登记 · ${label}`))
      assert.match(valid, /startup-page" style="display:none/)
      if (label === '伦理') assert.match(valid, /EC-ORIGINAL/)
      roles.setRole('国家局监察员')
      const readonly = await render(View, view, detail, row.id)
      assert.doesNotMatch(readonly, /approval-doc-page/, `${label} read-only role cannot open registration`)
      assert.match(readonly, /当前角色无权操作/)
      const create = await render(View, view, detail.replace('-approval', '-create'), '')
      assert.match(create, /无权/, `${label} read-only role cannot create`)
      roles.setRole('系统管理员')
      assert.match(await render(View, view, detail, 'missing'), /记录不存在、编号不唯一或当前角色无权操作/)
      rows.value.push({ ...row })
      assert.match(await render(View, view, detail, row.id), /记录不存在、编号不唯一或当前角色无权操作/)
    } finally { rows.value = rows.value.filter(r => !['test-approval', 'test-inherited'].includes(r.id)) }
  }
  console.log('Approval pages require unique scoped records, retain the list and preserve ethics validity inheritance')
} finally { await server.close() }
