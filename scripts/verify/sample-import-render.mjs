import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { role } = useRoleManagement()
  role.value = '系统管理员'
  const { default: SampleInventoryView } = await server.ssrLoadModule('/src/components/sample-management/views/SampleInventoryView.vue')
  async function render(projectId, allowed, detail = 'sample-import', view = 'inventory', extra = '') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
    await router.push(`/workspace/${projectId}/sample?view=${view}&detail=${detail}${extra}`)
    await router.isReady()
    const app = createSSRApp(SampleInventoryView, { allowed })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const valid = await render('1', true)
  assert.match(valid, /sample-import-page/)
  assert.match(valid, /si-view" style="display:none/, 'inventory remains mounted')
  assert.match(await render('99999', true), /当前项目无法确认或当前角色无权导入样本/)
  assert.match(await render('1', false), /当前项目无法确认或当前角色无权导入样本/)
  assert.match(await render('1', true, 'sample-new'), /sample-entry-page/)
  assert.match(await render('1', false, 'sample-new'), /当前项目无法确认或当前角色无权录入样本/)
  const operation = '&record=SP-2026-0008&mode=out'
  const validOperation = await render('1', true, 'sample-operation', 'inventory', operation)
  assert.match(validOperation, /流转操作.*出库.*SP-2026-0008/)
  assert.match(validOperation, /si-view" style="display:none/, 'operation keeps the inventory mounted')
  for (const [record, mode, label] of [
    ['SP-2026-0004', 'store', '入库'],
    ['SP-2026-0002', 'transfer', '转运'],
    ['SP-2026-0007', 'receive', '接收']
  ]) {
    assert.match(await render('1', true, 'sample-operation', 'inventory', `&record=${record}&mode=${mode}`), new RegExp(`流转操作.*${label}.*${record}`), `${mode} opens the matching sample operation`)
  }
  assert.match(await render('1', true, 'sample-operation', 'inventory', '&record=SP-2026-0008&mode=transfer'), /样本不存在、编号不唯一、操作不可用或当前角色无权操作/)
  assert.match(await render('99999', true, 'sample-operation', 'inventory', operation), /样本不存在、编号不唯一、操作不可用或当前角色无权操作/)
  assert.match(await render('1', false, 'sample-operation', 'inventory', operation), /样本不存在、编号不唯一、操作不可用或当前角色无权操作/)
  role.value = 'PI'
  assert.match(await render('1', true, 'sample-import'), /当前项目无法确认或当前角色无权导入样本/)
  assert.match(await render('1', true, 'sample-new'), /当前项目无法确认或当前角色无权录入样本/)
  assert.match(await render('1', true, 'sample-operation', 'inventory', operation), /样本不存在、编号不唯一、操作不可用或当前角色无权操作/)
  role.value = 'CRC'
  assert.match(await render('1', true, 'sample-new'), /sample-entry-page/)
  assert.doesNotMatch(await render('1', true, 'sample-import', 'disposal'), /sample-import-page/, 'inactive inventory must not react to another menu’s detail')
  console.log('Sample import and all custody operation routes enforce scope and retain the list')
} finally { await server.close() }
