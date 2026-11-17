import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Overview } = await server.ssrLoadModule('/src/components/visit-management/views/VisitOverviewView.vue')
  const { default: Timeline } = await server.ssrLoadModule('/src/components/visit-management/views/VisitTimelineView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit, canView } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=overview'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const apps = [mount(Overview), mount(Timeline)], oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const states = apps.map(app => app._instance.setupState)
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      for (let i = 0; i < states.length; i++) assert.equal(states[i].canEditVisit, canView(i ? 'visit.timeline' : 'visit.overview', role) && canEdit('visit.schedule', role), `${role} ${i ? 'timeline' : 'overview'} permission`)
    }
    roles.setRole('系统管理员'); await nextTick()
    const row = states[0].riskVisits.find(x => x.status !== '已完成'); assert.ok(row)
    const before = JSON.stringify(states[0].projectVisits)
    roles.setRole('CRA'); await nextTick(); assert.equal(states[0].canEditVisit, false); assert.equal(states[1].canEditVisit, false)
    for (const state of states) state.doComplete(row)
    assert.equal(JSON.stringify(states[0].projectVisits), before, 'read-only role cannot register completion')
    roles.setRole('系统管理员'); await nextTick(); states[1].doComplete(row)
    assert.equal(states[0].projectVisits.find(item => item.id === row.id).status, '已完成', 'authorized role can register completion')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); apps.forEach(app => app.unmount()) }
  console.log('Visit overview and timeline respect visit registration permission')
} finally { await server.close() }
