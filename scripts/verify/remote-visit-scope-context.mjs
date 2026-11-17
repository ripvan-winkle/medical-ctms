import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Workbench } = await server.ssrLoadModule('/src/components/remote-monitoring/RemoteMonitoringWorkbench.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { remoteVisits } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(); roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
  await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record: remoteVisits[0].visitNo } }); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(Workbench, { activeRole: 'CRA' })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warn = state.ElMessage.warning; state.ElMessage.warning = () => {}
  const project = projectRows.find(row => String(row.id) === '1'), other = projectRows.find(row => String(row.id) !== '1'), original = other.projectNo
  const originalProjectNo = project.projectNo
  try {
    assert.equal(state.validScope, true); assert.equal(state.selectedVisit.visitNo, remoteVisits[0].visitNo)
    const retained = state.selectedVisit
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.canEdit, false, '科研处 has read-only access to remote visits')
    let readOnlySaved = true
    state.updateVisit({ ...retained }, result => { readOnlySaved = result })
    assert.equal(readOnlySaved, false, 'read-only role cannot save a visit')
    roles.setRole('系统管理员'); await nextTick()
    state.visits.push({ ...retained, id: 'duplicate-visit', projectNo: 'other-project' }); await nextTick()
    assert.equal(state.visitCurrent, false, 'duplicate visit numbers cannot resolve to the prior visit')
    state.visits.pop(); await nextTick()
    assert.equal(state.visitCurrent, true)
    other.projectNo = project.projectNo; await nextTick()
    assert.equal(state.validScope, false); assert.equal(state.selectedVisit, retained, 'scope loss retains the mounted visit and its draft')
    let saved = true
    state.updateVisit({ ...retained }, result => { saved = result })
    assert.equal(saved, false, 'ambiguous project cannot save visit changes')
    other.projectNo = original; await nextTick()
    assert.equal(state.validScope, true); assert.equal(state.selectedVisit.visitNo, retained.visitNo)
    project.projectNo = 'CTMS-TEST-UNIQUE'; await nextTick()
    assert.equal(state.visitCurrent, false, 'a different unique project number pauses the visit')
    assert.equal(state.selectedVisit.visitNo, retained.visitNo, 'the original visit draft remains mounted')
    project.projectNo = originalProjectNo; await nextTick()
    assert.equal(state.visitCurrent, true, 'the original visit resumes when its project returns')
    roles.setRole('科研处'); await nextTick()
    await router.push({ query: { detail: 'remote-visit-create' } }); await nextTick()
    assert.equal(state.createCurrent, false, 'read-only role cannot open a creation deep link')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.createCurrent, true)
    roles.setRole('CRA'); await nextTick()
    assert.equal(state.createCurrent, false, 'another role cannot inherit a visit creation draft')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.createCurrent, true, 'creation draft resumes for the original role')
  } finally { other.projectNo = original; project.projectNo = originalProjectNo; roles.setRole('系统管理员'); state.ElMessage.warning = warn; app.unmount() }
  console.log('Remote visit scope loss freezes the visit and rejects writes until restored')
} finally { await server.close() }
