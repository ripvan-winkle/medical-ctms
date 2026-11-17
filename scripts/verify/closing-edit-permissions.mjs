import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/closing-study/views/ProjectStageView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { defaultRolePermissionKeys } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  for (const role of ROLE_LIST) {
    for (const page of ['closing.stage', 'project.project']) {
      assert.equal((defaultRolePermissionKeys[role] || []).includes(`${page}.edit`), canEdit(page, role), `${role}: ${page}`)
    }
  }
  const { role } = useRoleManagement()
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/closing', component: {} }] })
  await router.push('/workspace/1/closing?view=stage'); await router.isReady()
  async function render(name) {
    role.value = name
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    const slot = { render() { return h('div', this.$slots.default?.()) } }
    for (const tag of ['ElTabs', 'ElTabPane', 'ElTag', 'ElIcon', 'ElAlert', 'ElDescriptions', 'ElDescriptionsItem', 'ElTimeline', 'ElTimelineItem']) app.component(tag, slot)
    app.component('ElButton', { render() { return h('button', this.$slots.default?.()) } })
    app.component('ElTable', { render: () => h('div') })
    app.use(router)
    return renderToString(app)
  }
  for (const name of ['Sub-I', '国家局监察员', '安全审计员']) {
    const html = await render(name)
    const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map(match => match[1].replace(/<[^>]*>/g, ''))
    assert.equal(buttons.some(text => /提交结题申请|发起归档交付|确认达成|登记实际日期/.test(text)), false, `${name} must not receive editing actions`)
    assert.match(html, /导出结题清单|导出归档目录/, `${name} retains read-only export`)
  }
  for (const name of ['CRA', '系统管理员', '业务管理员']) {
    const html = await render(name)
    const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map(match => match[1].replace(/<[^>]*>/g, ''))
    assert(buttons.some(text => text.includes('提交结题申请')), `${name} retains closing editing`)
    assert(buttons.some(text => text.includes('发起归档交付')), `${name} retains archive editing`)
  }
  console.log('Closing actions follow matrix edit permissions and keep legacy role behavior')
} finally { await server.close() }
