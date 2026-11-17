import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: key => key === 'ctms_current_role' ? '系统管理员' : null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { startupProtocolDocuments } = await server.ssrLoadModule('/src/data/startupProtocolDocuments.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { default: ProtocolDesignView } = await server.ssrLoadModule('/src/components/recruitment-management/ProtocolDesignView.vue')
  startupProtocolDocuments.value.push({ id: 10001, projectNo: 'CTMS-2026-001', name: '验证方案', version: 'V1.0' })
  async function render(record, detail = 'startup-protocol-change', projectId = '1') {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
    await router.push(`/workspace/${projectId}/startup?view=protocol-design&detail=${detail}&record=${record}`)
    await router.isReady()
    const app = createSSRApp(ProtocolDesignView)
    app.config.warnHandler = () => {}
    for (const name of ['ElTable', 'ElTree']) app.component(name, { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  const existing = await render('10001')
  assert.match(existing, /protocol-change-page/, 'a uniquely scoped document opens the amendment page')
  assert.match(existing, /startup-page" style="display:none/, 'the source page remains mounted')
  const missing = await render('10002')
  assert.match(missing, /方案不存在、编号不唯一或当前角色无权访问/)
  const versions = await render('10001', 'startup-document-versions')
  assert.match(versions, /文档版本历史/)
  assert.match(versions, /验证方案/)
  assert.match(versions, /startup-page" style="display:none/)
  assert.match(await render('10002', 'startup-document-versions'), /文档不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render('10001', 'startup-document-versions', '2'), /文档不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render('unused', 'startup-design-versions'), /分组与随机化设计 · 版本历史/)
  startupProtocolDocuments.value.push({ id: '10001', projectNo: 'CTMS-2026-001', name: '重复编号', version: 'V1.0' })
  const duplicate = await render('10001')
  assert.match(duplicate, /方案不存在、编号不唯一或当前角色无权访问/)
  assert.doesNotMatch(duplicate, /protocol-change-page/)
  assert.match(await render('10001', 'startup-document-versions'), /文档不存在、编号不唯一或当前角色无权访问/)
  startupProtocolDocuments.value.pop()
  useRoleManagement().setRole('CRC')
  assert.match(await render('10001'), /方案不存在、编号不唯一或当前角色无权访问/)
  assert.doesNotMatch(await render('10001'), /protocol-change-page/)
  assert.match(await render('unused', 'startup-design-edit'), /当前项目无法确认或当前角色无权编辑/)
  assert.match(await render('10001', 'startup-document-versions'), /验证方案/, 'read-only role retains version viewing')
  useRoleManagement().setRole('财务人员')
  const forbidden = await render('10001')
  assert.match(forbidden, /方案不存在、编号不唯一或当前角色无权访问/)
  assert.doesNotMatch(forbidden, /protocol-change-page/)
  assert.match(await render('10001', 'startup-document-versions'), /文档不存在、编号不唯一或当前角色无权访问/)
  assert.match(await render('unused', 'startup-design-versions'), /当前项目无法确认或当前角色无权访问/)
  console.log('Protocol amendment routes require a unique project document and retain the source page')
} finally {
  await server.close()
}
