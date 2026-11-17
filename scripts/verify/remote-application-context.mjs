import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
  await router.push('/workspace/1/remote?view=applications&detail=remote-application-new'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  await nextTick()
  const state = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), original = project.projectNo
  try {
    assert.equal(state.applicationCurrent, true)
    state.applicationForm.reason = '保留申请草稿'
    project.projectNo = ''
    await nextTick()
    assert.equal(state.applicationCurrent, false)
    project.projectNo = original
    await nextTick()
    assert.equal(state.applicationCurrent, true)
    assert.equal(state.applicationForm.reason, '保留申请草稿')
    role.value = '科研处'
    await nextTick()
    assert.equal(state.applicationCurrent, false)
    role.value = '系统管理员'
    await nextTick()
    assert.equal(state.applicationCurrent, true)
    assert.equal(state.applicationForm.reason, '保留申请草稿')
  } finally { project.projectNo = original; app.unmount() }
  console.log('Remote application draft retains its original project and role context')
} finally { await server.close() }
