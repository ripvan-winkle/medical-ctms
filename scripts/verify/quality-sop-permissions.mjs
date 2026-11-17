import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualitySopView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const { qualitySopTemplates } = await server.ssrLoadModule('/src/data/qualityManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=sop'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success, oldConfirm = ElMessageBox.confirm
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.canEdit, canEdit('quality.sop', role), `${role} edit permission`)
    }
    roles.setRole('QC'); await nextTick()
    assert.equal(state.canEdit, true, 'legacy QC retains its existing permission')
    roles.setRole('系统管理员'); await nextTick()
    const template = state.active, item = template.items[0], before = JSON.stringify(qualitySopTemplates)
    roles.setRole('科研处'); await nextTick()
    state.openAddTemplate(); state.openAddItem(); state.doCopyTemplate(template); state.doToggleTemplate(template); state.doRemoveItem(item); state.doMoveItem(item, 1)
    assert.equal(state.tplDialogVisible, false); assert.equal(state.itemDialogVisible, false)
    assert.equal(JSON.stringify(qualitySopTemplates), before, 'read-only actions cannot modify templates')
    roles.setRole('系统管理员'); await nextTick()
    state.openEditTemplate(template); await nextTick(); assert.equal(state.tplCurrent, true)
    roles.setRole('科研处'); await nextTick()
    state.saveTemplate({ ...template, name: '拒绝修改' }); assert.equal(JSON.stringify(qualitySopTemplates), before)
    roles.setRole('质控管理员'); await nextTick(); state.openAddItem()
    assert.equal(state.tplDialogVisible, true); assert.equal(state.itemDialogVisible, false)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.tplCurrent, true)
    state.tplDialogVisible = false; await nextTick()
    state.openEditItem(item); await nextTick(); assert.equal(state.itemCurrent, true)
    roles.setRole('科研处'); await nextTick(); state.saveItem({ ...item, item: '拒绝修改' })
    assert.equal(JSON.stringify(qualitySopTemplates), before)
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.itemCurrent, true)
    const original = template.note; template.note = '外部修改'; await nextTick(); assert.equal(state.itemCurrent, false)
    template.note = original; await nextTick(); assert.equal(state.itemCurrent, true)
    state.saveItem({ ...item, item: '测试修改' })
    assert.equal(template.items.find(x => x.id === item.id).item, '测试修改')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; ElMessageBox.confirm = oldConfirm; roles.setRole(originalRole); app.unmount() }
  console.log('SOP templates enforce matrix permissions and preserve editor context')
} finally { await server.close() }
