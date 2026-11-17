import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/finance-management/views/FinanceSubjectView.vue')
  const subjects = [{ id: 1, code: 'FEE-001', name: '检查费', enabled: true }]
  const props = reactive({ subjects, projectNo: 'P1', role: '财务', allowed: true, editable: true, canEdit: () => props.editable })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=subject'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  state.form.name = '验收草稿'; state.rows[0].enabled = false; state.markDirty()
  props.allowed = false; props.projectNo = ''; await nextTick()
  assert.equal(state.canEdit, false); assert.equal(state.form.name, '验收草稿'); assert.equal(state.rows[0].enabled, false)
  props.projectNo = 'P2'; props.allowed = true; await nextTick(); assert.equal(state.canEdit, false)
  props.projectNo = 'P1'; await nextTick(); assert.equal(state.canEdit, true); assert.equal(state.form.name, '验收草稿')
  props.role = '其他'; await nextTick(); assert.equal(state.canEdit, false)
  props.role = '财务'; await nextTick(); assert.equal(state.canEdit, true)
  props.subjects[0].name = '外部变更'; await nextTick(); assert.equal(state.canEdit, false); assert.equal(state.form.name, '验收草稿')
  app.unmount()
  props.projectNo = ''; props.allowed = false; props.subjects[0].name = '检查费'
  const app2 = renderer.createApp({ render: () => h(View, props) }); app2.config.warnHandler = () => {}; app2.provide(Symbol.for('v-scx'), {}); app2.use(router); app2.mount({ children: [] })
  const second = app2._instance.subTree.component.setupState
  assert.equal(second.canEdit, false)
  props.projectNo = 'P1'; props.allowed = true; await nextTick(); assert.equal(second.canEdit, true)
  app2.unmount()
  props.projectNo = 'P1'; props.allowed = true; props.role = '科研处'; props.editable = false
  const app3 = renderer.createApp({ render: () => h(View, props) }); app3.config.warnHandler = () => {}; app3.provide(Symbol.for('v-scx'), {}); app3.use(router); app3.mount({ children: [] })
  const third = app3._instance.subTree.component.setupState
  assert.equal(third.canEdit, false, 'read-only role can view without editing')
  props.role = '财务'; props.editable = true; await nextTick()
  assert.equal(third.canEdit, true, 'a clean read-only page can bind an authorized role')
  third.form.name = '角色草稿'
  props.role = '科研处'; props.editable = false; await nextTick()
  assert.equal(third.canEdit, false); assert.equal(third.form.name, '角色草稿')
  props.role = '财务'; props.editable = true; await nextTick()
  assert.equal(third.canEdit, true); assert.equal(third.form.name, '角色草稿')
  third.markDirty(); third.save()
  assert.equal(third.dirty, true, 'a rejected parent save keeps the draft dirty')
  assert.equal(third.form.name, '角色草稿')
  app3.unmount()
  console.log('Finance subject drafts survive scope changes and pause on role or source changes')
} finally { await server.close() }
