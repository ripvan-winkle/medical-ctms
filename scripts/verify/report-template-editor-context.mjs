import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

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
  const source = reportTemplates[0], originalName = source.name
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
  await router.push({ path: '/workspace/1/safety', query: { view: 'reportTemplate', detail: 'safety-template', record: source.id } }); await router.isReady()
  roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  try {
    const state = app._instance.setupState
    assert.equal(state.designerAvailable, true)
    const context = state.designerContext
    roles.setRole('业务管理员'); await nextTick()
    assert.equal(state.designerAllowed, true, 'both roles have template design access')
    assert.equal(state.designerAvailable, false, 'another authorized role cannot use the draft')
    assert.equal(state.designerContext, context, 'the mounted editor context survives role changes')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.designerAvailable, true)
    project.projectNo = ''; await nextTick()
    assert.equal(state.designerAvailable, false)
    assert.equal(state.designerContext, context, 'invalid project keeps the editor context')
    project.projectNo = originalNo; await nextTick()
    assert.equal(state.designerAvailable, true)
    source.name = 'changed elsewhere'; await nextTick()
    assert.equal(state.designerAvailable, false, 'a changed source cannot be overwritten')
    source.name = originalName; await nextTick()
    assert.equal(state.designerAvailable, true)
    reportTemplates.push({ ...source }); await nextTick()
    assert.equal(state.designerAvailable, false, 'duplicate template IDs are rejected')
    reportTemplates.pop(); await nextTick()
    assert.equal(state.designerAvailable, true)
  } finally { source.name = originalName; project.projectNo = originalNo; roles.setRole(originalRole); app.unmount() }
  console.log('Report template editor retains draft context and rejects changed role, project or source')
} finally { await server.close() }
