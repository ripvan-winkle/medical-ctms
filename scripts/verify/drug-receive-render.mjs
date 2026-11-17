import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: key => key === 'ctms_current_role' ? '系统管理员' : null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { default: DrugFlowView } = await server.ssrLoadModule('/src/components/drug-management/views/DrugFlowView.vue')
  const { default: DrugInventoryView } = await server.ssrLoadModule('/src/components/drug-management/views/DrugInventoryView.vue')
  const { default: DrugWarningView } = await server.ssrLoadModule('/src/components/drug-management/views/DrugWarningView.vue')
  async function render(path) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }, { path: '/drug-batch', component: {} }] })
    await router.push(`${path}?view=receive&detail=drug-receive-create`)
    await router.isReady()
    const app = createSSRApp(DrugFlowView, { flowKey: 'receive' })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  for (const path of ['/workspace/1/drug', '/drug-batch']) {
    const html = await render(path)
    assert.match(html, /药品递送单（入库登记）/)
    assert.match(html, /drug-flow-view" style="display:none/, 'the list stays mounted while editing')
  }
  assert.match(await render('/workspace/99999/drug'), /当前项目无法确认或当前角色无权登记递送单/)
  async function renderIssue(component, view, record, kind = 'issue') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
    await router.push(`/workspace/1/drug?view=${view}&detail=drug-${kind}&record=${record}`)
    await router.isReady()
    const app = createSSRApp(component, ['dispense', 'recover', 'return', 'isolate'].includes(view) ? { flowKey: view } : {})
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  for (const [component, view] of [[DrugFlowView, 'dispense'], [DrugInventoryView, 'inventory']]) {
    const html = await renderIssue(component, view, '1')
    assert.match(html, /drug-issue-page/, `${view} renders the issue form`)
    assert.match(html, /style="display:none/, `${view} retains a hidden list`)
    assert.match(await renderIssue(component, view, '999999'), /批次不存在、编号不唯一或不属于当前项目/)
  }
  assert.doesNotMatch(await renderIssue(DrugInventoryView, 'dispense', '1'), /drug-issue-page/, 'inactive inventory must not respond to the dispensing menu')
  for (const kind of ['recover', 'return', 'isolate']) {
    for (const [component, view] of [[DrugFlowView, kind], [DrugInventoryView, 'inventory']]) {
      assert.match(await renderIssue(component, view, '1', kind), /drug-operation-page/, `${view} ${kind} opens`)
      assert.match(await renderIssue(component, view, '999999', kind), /批次不存在、编号不唯一或不属于当前项目/)
    }
  }
  assert.match(await renderIssue(DrugWarningView, 'warning', '1', 'isolate'), /drug-operation-page/)
  assert.match(await renderIssue(DrugWarningView, 'warning', '999999', 'isolate'), /批次不存在、编号不唯一或不属于当前项目/)
  for (const [component, view] of [[DrugFlowView, 'isolate'], [DrugWarningView, 'warning']]) {
    assert.match(await renderIssue(component, view, '1', 'isolate-dispose'), /隔离药品处置/)
    assert.match(await renderIssue(component, view, '999999', 'isolate-dispose'), /批次不存在、编号不唯一或不属于当前项目/)
  }
  useRoleManagement().setRole('国家局监察员')
  assert.match(await renderIssue(DrugFlowView, 'dispense', '1'), /当前角色无权操作/)
  assert.match(await renderIssue(DrugFlowView, 'recover', '1', 'recover'), /当前角色无权操作/)
  for (const kind of ['issue', 'recover', 'return', 'isolate']) {
    assert.match(await renderIssue(DrugInventoryView, 'inventory', '1', kind), /当前角色无权操作/, `read-only inventory cannot open ${kind}`)
  }
  for (const kind of ['isolate', 'isolate-dispose']) {
    assert.match(await renderIssue(DrugWarningView, 'warning', '1', kind), /当前角色无权操作/, `read-only warning cannot open ${kind}`)
  }
  useRoleManagement().setRole('CRA')
  assert.match(await render('/drug-batch'), /当前项目无法确认或当前角色无权登记递送单/, 'CRA cannot bypass the receive permission matrix')
  useRoleManagement().setRole('系统管理员')
  assert.match(await renderIssue(DrugFlowView, 'dispense', '1'), /drug-issue-page/)
  console.log('Drug delivery entry renders in project and hospital contexts and rejects invalid projects')
} finally {
  await server.close()
}
