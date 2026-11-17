import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/safety-management/views/ReportTemplateView.vue')
  const { reportTemplates } = await server.ssrLoadModule('/src/data/reportTemplates.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const source = reportTemplates.find(row => row.history.length >= 2)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
  await router.push({ path: '/workspace/1/safety', query: { view: 'reportTemplate', detail: 'safety-template-history', record: source.id } }); await router.isReady()
  roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning
  let warning = ''
  ElMessage.warning = message => { warning = message }
  try {
    const state = app._instance.setupState
    const [first, second] = source.history
    state.togglePick(first, true); state.togglePick(second, true); state.doCompare()
    assert.equal(state.diffVisible, true, 'current snapshots can be compared')
    roles.setRole('业务管理员')
    assert.equal(state.diffVisible, false, 'role change closes stale comparison synchronously')
    assert.equal(state.picked.length, 0)
    roles.setRole('系统管理员'); await nextTick()
    state.togglePick(first, true); state.togglePick(second, true); state.doCompare()
    assert.equal(state.diffVisible, true)
    const oldRemark = second.remark
    second.remark = 'modified elsewhere'
    assert.equal(state.diffVisible, false, 'changing a history entry closes stale comparison')
    assert.equal(state.picked.length, 0)
    second.remark = oldRemark
    const savedSnapshot = second.snapshot
    second.snapshot = null
    state.togglePick(first, true); state.togglePick(second, true); state.doCompare()
    assert.equal(state.diffVisible, false)
    assert.match(warning, /缺少内容快照/)
    second.snapshot = savedSnapshot
  } finally { ElMessage.warning = oldWarning; roles.setRole(originalRole); app.unmount() }
  console.log('Report template comparison closes on context changes and rejects missing snapshots')
} finally { await server.close() }
