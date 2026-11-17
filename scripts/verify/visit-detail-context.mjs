import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/VisitManagementView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  const { useVisitManagement } = await server.ssrLoadModule('/src/composables/useVisitManagement.js')
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=schedule&detail=visit-record&record=1&mode=edit'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const visitStore = app.runWithContext(() => useVisitManagement()).visits
  const project = projectRows.find(row => String(row.id) === '1'), original = project.projectNo
  try {
    assert.equal(state.detailCurrent, true)
    project.projectNo = ''
    await nextTick()
    assert.equal(state.detailMounted, true, 'invalid scope retains the editor')
    assert.equal(state.detailCurrent, false)
    project.projectNo = original
    await nextTick()
    assert.equal(state.detailCurrent, true)
    role.value = 'CRA'
    await nextTick()
    assert.equal(state.detailMounted, true)
    assert.equal(state.detailCurrent, false, 'view-only role cannot submit the draft')
    role.value = '系统管理员'
    await nextTick()
    assert.equal(state.detailCurrent, true)
    const visit = visitStore.value.find(row => String(row.id) === '1' && row.projectNo === original)
    const oldRemark = visit.remark
    visitStore.value.push({ ...visit })
    await nextTick()
    assert.equal(state.detailCurrent, false, 'duplicate visit identifiers must be rejected')
    visitStore.value.pop()
    await nextTick()
    assert.equal(state.detailCurrent, true)
    visit.remark = '其他人修改'
    await nextTick()
    assert.equal(state.detailCurrent, false, 'changed source cannot be overwritten')
    visit.remark = oldRemark
    await nextTick()
    assert.equal(state.detailCurrent, true)
  } finally { project.projectNo = original; app.unmount() }
  console.log('Visit detail retains its editor and original project/role context')
} finally { await server.close() }
