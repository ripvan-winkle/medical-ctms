import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/SafetyManagementView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/safety', component: {} }] })
  await router.push('/workspace/1/safety?view=sae&detail=safety-process&record=SAE-260910-002'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), originalNo = project.projectNo
  const index = state.records.findIndex(row => row.eventNo === 'SAE-260910-002')
  const original = state.records[index]
  try {
    await nextTick()
    assert.equal(state.processAvailable, true)
    assert.equal(state.processPreflight(), true)
    project.projectNo = ''
    await nextTick()
    assert.equal(state.processAvailable, false)
    assert.equal(state.processDisplayRecord, original, 'scope loss must retain the original record and mounted draft')
    assert.notEqual(state.processPreflight(), true)
    project.projectNo = originalNo
    await nextTick()
    assert.equal(state.processPreflight(), true)
    state.records[index] = { ...original }
    await nextTick()
    assert.equal(state.processAvailable, false, 'a replacement with identical fields must not inherit the draft')
    assert.notEqual(state.processPreflight(), true)
    state.records[index] = original
    await nextTick()
    assert.equal(state.processPreflight(), true)
    role.value = '国家局监察员'
    await nextTick()
    assert.equal(state.processAvailable, true)
    assert.equal(state.processEditable, false)
    role.value = '系统管理员'
    await nextTick()
    assert.equal(state.processPreflight(), true)
    original.eventType = 'DSUR'
    await nextTick()
    assert.equal(state.processStale, true)
    assert.equal(state.processEditable, false)
    assert.equal(state.processDisplayRecord.eventType, 'SAE', 'an updated event must not replace the form type or discard its draft')
    assert.notEqual(state.processPreflight(), true)
    original.eventType = 'SAE'
    await nextTick()
    assert.equal(state.processPreflight(), true)
  } finally { project.projectNo = originalNo; state.records[index] = original; role.value = '系统管理员'; app.unmount() }
  console.log('Safety workflow drafts remain bound to the original project, role and record')
} finally { await server.close() }
