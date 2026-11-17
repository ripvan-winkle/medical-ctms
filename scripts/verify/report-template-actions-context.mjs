import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/safety-management/views/ReportTemplateView.vue')
  const { reportTemplates } = await server.ssrLoadModule('/src/data/reportTemplates.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const project = projectRows.find(row => String(row.id) === '1'), originalNo = project.projectNo
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
  await router.push('/workspace/1/safety?view=reportTemplate'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldConfirm = ElMessageBox.confirm, oldWarning = ElMessage.warning
  let resolveConfirm
  ElMessageBox.confirm = () => new Promise(resolve => { resolveConfirm = resolve })
  ElMessage.warning = () => {}
  try {
    const state = app._instance.setupState
    const published = reportTemplates.find(row => row.status === '已发布')
    const draft = reportTemplates.find(row => row.status === '草稿' && !row.generatedCount)
    let pending = state.handleDisable(published)
    roles.setRole('业务管理员'); await nextTick(); resolveConfirm(); await pending
    assert.equal(published.status, '已发布', 'role change cancels the old disable confirmation')
    roles.setRole('系统管理员'); await nextTick()
    pending = state.handleRemove(draft)
    project.projectNo = ''; await nextTick(); resolveConfirm(); await pending
    assert.ok(reportTemplates.includes(draft), 'invalid project cancels the old delete confirmation')
    project.projectNo = originalNo; await nextTick()
    const candidate = { ...JSON.parse(JSON.stringify(published)), id: 'RPT-TEST-PUBLISH', status: '草稿', generatedCount: 0 }
    reportTemplates.push(candidate)
    const row = reportTemplates.find(item => item.id === candidate.id)
    pending = state.handlePublish(row)
    const concurrent = { ...JSON.parse(JSON.stringify(published)), id: 'RPT-TEST-CONCURRENT' }
    reportTemplates.push(concurrent); await nextTick(); resolveConfirm(); await pending
    assert.equal(row.status, '草稿', 'changing a related template cancels publishing')
    assert.equal(published.status, '已发布')
    reportTemplates.splice(reportTemplates.findIndex(item => item.id === concurrent.id), 1)
    reportTemplates.splice(reportTemplates.findIndex(item => item.id === candidate.id), 1)
    const before = reportTemplates.length
    reportTemplates.push({ ...draft })
    state.handleCopy(draft)
    assert.equal(reportTemplates.length, before + 1, 'duplicate IDs cannot be copied')
    reportTemplates.pop()
    assert.ok(state.listActionContext(draft), 'valid current template remains actionable')
  } finally { ElMessageBox.confirm = oldConfirm; ElMessage.warning = oldWarning; project.projectNo = originalNo; roles.setRole(originalRole); app.unmount() }
  console.log('Report template actions reject stale role, project, duplicate IDs and related publication changes')
} finally { await server.close() }
