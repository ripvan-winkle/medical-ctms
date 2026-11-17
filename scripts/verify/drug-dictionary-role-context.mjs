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
  const { default: Component } = await server.ssrLoadModule('/src/views/DrugDictionaryView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  const originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/platform/drug-dictionary', component: {} }] })
  await router.push('/platform/drug-dictionary?detail=dictionary-edit&record=new'); await router.isReady()
  roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(Component)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  try {
    const state = app._instance.setupState
    assert.equal(state.editorAvailable, true)
    state.form.base.genericName = '未保存草稿'
    roles.setRole('药品管理员'); await nextTick()
    assert.equal(state.allowed, true, 'both roles have dictionary access')
    assert.equal(state.editorAvailable, false, 'another authorized role cannot use the existing draft')
    assert.equal(state.form.base.genericName, '未保存草稿')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.editorAvailable, true, 'original role resumes editing')
    assert.equal(state.form.base.genericName, '未保存草稿', 'the draft survives the role switch')
    const master = Object.values(state.masterMap).find(item => item.specs.length && item.specs.every(spec => !state.specInUse(spec.id)))
    assert.ok(master, 'a fixture without downstream use is available')
    const before = state.masterSnapshot(master.masterId)
    const oldConfirm = ElMessageBox.confirm, oldWarning = ElMessage.warning
    let resolveConfirmation
    ElMessageBox.confirm = () => new Promise(resolve => { resolveConfirmation = resolve })
    ElMessage.warning = () => {}
    try {
      const pending = state.deleteMaster(master)
      roles.setRole('药品管理员'); await nextTick()
      resolveConfirmation(); await pending
      assert.equal(state.masterSnapshot(master.masterId), before, 'a confirmation from the prior role cannot delete the record')
    } finally { ElMessageBox.confirm = oldConfirm; ElMessage.warning = oldWarning }
  } finally { roles.setRole(originalRole); app.unmount() }
  console.log('Drug dictionary draft stays bound to the originating role')
} finally { await server.close() }
