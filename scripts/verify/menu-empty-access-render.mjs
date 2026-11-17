import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  const original = roles.role.value
  const cases = [
    ['/src/views/DocumentManagementView.vue', '/workspace/1/document', '专业组长', 'files'],
    ['/src/views/DocumentManagementView.vue', '/workspace/1/document', '法务', 'audit'],
    ['/src/views/RecruitmentManagementView.vue', '/recruitment', '医学部', 'screening'],
    ['/src/views/SafetyManagementView.vue', '/workspace/1/safety', '医学部', 'overview'],
    ['/src/views/StartupManagementView.vue', '/workspace/1/startup', '伦理秘书', 'study-team'],
    ['/src/views/DrugManagementView.vue', '/workspace/1/drug', '机构办秘书', 'receive'],
    ['/src/views/SubjectManagementView.vue', '/workspace/1/subject', '机构办秘书', 'subjects'],
    ['/src/views/QualityManagementView.vue', '/workspace/1/quality', '机构办秘书', 'tasks'],
    ['/src/views/ClosingStudyView.vue', '/workspace/1/closing', '伦理秘书', 'audit'],
    ['/src/components/finance-management/FinanceDisplayTable.vue', '/workspace/1/finance', '机构办秘书', 'subject'],
    ['/src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue', '/workspace/1/remote', '机构办秘书', 'visits'],
    ['/src/views/ProjectManagementView.vue', '/project', '伦理秘书', 'intention']
  ]
  try {
    for (const [source, path, role, view] of cases) {
      const { default: View } = await server.ssrLoadModule(source)
      roles.setRole(role)
      const router = createRouter({ history: createMemoryHistory(), routes: [{ path, component: {} }] })
      await router.push({ path, query: { view } }); await router.isReady()
      const app = createSSRApp(View)
      app.config.warnHandler = () => {}
      app.component('ElTable', { render: () => h('div') })
      app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
      app.use(router)
      const html = await renderToString(app)
      assert.match(html, /当前角色无权访问此页面/, `${role} ${path}`)
      assert.doesNotMatch(html, /document-manager-root|saf-overview-view|screening-view/, `${role} must not mount default content`)
    }
  } finally { roles.setRole(original) }
  console.log('Empty legacy-role menus show an access state instead of default content')
} finally { await server.close() }
