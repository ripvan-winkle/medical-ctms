import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/ProtocolDesignView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { groupDesignOf } = await server.ssrLoadModule('/src/data/groupDesign.js')
  const roles = useRoleManagement(); roles.setRole('CRC')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
  await router.push('/workspace/1/startup?view=protocol-design&detail=startup-design-edit'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warning = state.Msg.warning; state.Msg.warning = () => {}
  try {
    assert.equal(state.designAllowed, true)
    assert.equal(state.writeAllowed, false)
    assert.equal(state.designEditorMounted, false, 'read-only direct link does not mount editor')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.designCurrent, true)
    state.designForm.designType = '临时草稿'
    const source = JSON.stringify(groupDesignOf('CTMS-2026-001'))
    roles.setRole('CRC'); await nextTick()
    assert.equal(state.designCurrent, false)
    state.saveDesign()
    assert.equal(JSON.stringify(groupDesignOf('CTMS-2026-001')), source, 'read-only role cannot save')
    assert.equal(state.designForm.designType, '临时草稿')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.designCurrent, true)
    assert.equal(state.designForm.designType, '临时草稿')
  } finally { state.Msg.warning = warning; app.unmount(); roles.setRole('系统管理员') }
  router.addRoute({ path: '/workspace/:projectId/document', component: {} })
  await router.push('/workspace/1/startup?view=protocol-design&projectNo=CTMS-2026-001')
  const navigationApp = renderer.createApp(View)
  navigationApp.config.warnHandler = () => {}; navigationApp.provide(Symbol.for('v-scx'), {}); navigationApp.use(router); navigationApp.mount({ children: [] })
  try {
    const navigation = navigationApp._instance.setupState
    await navigation.jumpImpact({ jump: { kind: 'startup', view: 'ethics-review' } })
    assert.equal(router.currentRoute.value.path, '/workspace/1/startup')
    assert.equal(router.currentRoute.value.query.view, 'ethics-review')
    assert.equal(router.currentRoute.value.query.projectNo, 'CTMS-2026-001')
    await router.push('/workspace/1/startup?view=protocol-design&projectNo=CTMS-2026-001')
    await navigation.jumpImpact({ jump: { kind: 'module', view: 'document' } })
    assert.equal(router.currentRoute.value.path, '/workspace/1/document')
    assert.equal(router.currentRoute.value.query.projectNo, 'CTMS-2026-001')
    assert.equal(router.currentRoute.value.query.view, undefined)
  } finally { navigationApp.unmount() }
  console.log('Protocol design respects role, preserves drafts and routes impacts by project ID')
} finally { await server.close() }
