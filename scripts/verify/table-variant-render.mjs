import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: FollowUpTaskList } = await server.ssrLoadModule('/src/components/followup-management/FollowUpTaskList.vue')
  const { default: DrugFlowView } = await server.ssrLoadModule('/src/components/drug-management/views/DrugFlowView.vue')
  const { default: PlatformOptionList } = await server.ssrLoadModule('/src/components/platform-management/PlatformOptionList.vue')
  const { default: RecruitmentCriteriaMaintainView } = await server.ssrLoadModule('/src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue')
  async function render(component, props, path) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path, component: {} }] })
    await router.push(path.replace(':projectId', '1'))
    await router.isReady()
    const app = createSSRApp(component, props)
    app.config.warnHandler = () => {}
    app.component('ElTable', { inheritAttrs: false, render() { return h('div', this.$attrs) } })
    app.use(router)
    return renderToString(app)
  }
  assert.match(await render(FollowUpTaskList, { type: '计划内' }, '/workspace/:projectId/followup'), /data-ctms-table-variant="计划内"/)
  assert.match(await render(FollowUpTaskList, { type: '计划外' }, '/workspace/:projectId/followup'), /data-ctms-table-variant="计划外"/)
  assert.match(await render(DrugFlowView, { flowKey: 'recover' }, '/workspace/:projectId/drug'), /data-ctms-table-variant="recover"/)
  const delivery = await render(DrugFlowView, { flowKey: 'receive' }, '/workspace/:projectId/drug')
  assert.match(delivery, /data-ctms-table-variant="DL-20261028-001"/)
  assert.match(delivery, /递送单 SH-20261028-001 药品明细，使用方向键滚动/)
  assert.match(await render(PlatformOptionList, { menuKey: 'role' }, '/platform'), /data-ctms-table-variant="role"/)
  assert.match(await render(PlatformOptionList, { menuKey: 'user' }, '/platform'), /data-ctms-table-variant="user"/)
  const criteria = await render(RecruitmentCriteriaMaintainView, {}, '/workspace/:projectId/recruitment')
  assert.match(criteria, /data-ctms-table-variant="inc"/)
  assert.match(criteria, /data-ctms-table-variant="exc"/)
  console.log('Shared and repeated tables render stable variants for distinct views and records')
} finally { await server.close() }
