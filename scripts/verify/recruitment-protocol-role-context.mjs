import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/views/RecruitmentProtocolView.vue')
  const roles = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  const { standaloneProtos } = await server.ssrLoadModule('/src/data/recruitmentProtocol.js')
  roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/recruitment', component: {} }] })
  await router.push('/recruitment?view=protocol&detail=recruitment-protocol-edit&record=new'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View, { standalone: true }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState, originalWarning = state.ElMessage.warning
  state.ElMessage.warning = () => {}
  try {
    await nextTick()
    state.protoForm.protocolNo = 'ROLE-TEST'; state.protoForm.title = '临时草稿'
    const count = standaloneProtos.value.length
    assert.equal(state.draftAvailable, true)
    roles.setRole('PI'); await nextTick()
    assert.equal(state.editorAvailable, true, 'both roles retain their existing access')
    assert.equal(state.draftAvailable, false, 'another role cannot use the opened draft')
    state.saveProto()
    assert.equal(standaloneProtos.value.length, count, 'a role change cannot save the old draft')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.draftAvailable, true)
    assert.equal(state.protoForm.title, '临时草稿', 'returning to the original role restores the draft')
  } finally { state.ElMessage.warning = originalWarning; app.unmount() }
} finally { await server.close() }
console.log('Hospital recruitment protocol drafts stay bound to their opening role')
