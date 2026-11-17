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
  const { default: View } = await server.ssrLoadModule('/src/components/visit-management/views/VisitActivityView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/visit', component: {} }] })
  await router.push('/workspace/1/visit?view=activity'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) { roles.setRole(role); await nextTick(); assert.equal(state.canEdit, canEdit('visit.activity', role), `${role} edit permission`) }
    roles.setRole('PM'); await nextTick(); assert.equal(state.canEdit, true, 'legacy PM edit permission')
    roles.setRole('系统管理员'); await nextTick()
    const item = state.currentActivities[0], before = JSON.stringify(state.activities); assert.ok(item)
    roles.setRole('PI'); await nextTick(); state.openEdit(item); state.openImport(); assert.equal(state.editVisible, false); assert.equal(router.currentRoute.value.query.detail, undefined)
    state.importRows = [{ group: 'G', visit: 'V', name: '越权', code: 'X', required: true }]; state.confirmImport(); assert.equal(JSON.stringify(state.activities), before)
    await router.push('/workspace/1/visit?view=activity&detail=visit-activity-import'); await nextTick(); assert.equal(state.importAllowed, false)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.importAllowed, true, 'authorized role can initialize direct import')
    state.importRows = [{ group: 'G', visit: 'V', name: '保留草稿', code: 'X', required: true }]
    roles.setRole('PM'); await nextTick(); assert.equal(state.importAllowed, false); state.confirmImport(); assert.equal(JSON.stringify(state.activities), before)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.importAllowed, true); assert.equal(state.importRows[0].name, '保留草稿')
    state.markImportBaseline(); await router.push('/workspace/1/visit?view=activity'); await nextTick()
    state.openEdit(item); await nextTick(); state.editForm.name = '编辑草稿'; assert.equal(state.editCurrent, true)
    roles.setRole('PI'); await nextTick(); state.saveEdit(); assert.equal(JSON.stringify(state.activities), before)
    roles.setRole('PM'); await nextTick(); state.openEdit(item); assert.equal(state.editForm.name, '编辑草稿')
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.editCurrent, true); state.saveEdit(); assert.equal(item.name, '编辑草稿')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  console.log('Visit activity imports and edits enforce matrix permissions and retain drafts')
} finally { await server.close() }
