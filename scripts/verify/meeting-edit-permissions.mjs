import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Detail } = await server.ssrLoadModule('/src/components/meeting-management/MeetingDetailDrawer.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { role } = useRoleManagement()
  role.value = '系统管理员'
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/meeting', component: {} }] })
  await router.push('/workspace/1/meeting?view=list&detail=meeting&record=3'); await router.isReady()
  const editable = ref(true)
  const meeting = { id: 3, meetingNo: 'M1', projectNo: 'CTMS-2026-001', status: '已批准', actualDate: '', minutes: '原纪要', records: [] }
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  let detail
  const app = renderer.createApp({ render: () => h(Detail, { ref: value => { detail = value }, meeting, available: true, editable: editable.value }) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  try {
    await nextTick()
    const state = detail.$.setupState
    const context = state.actionContext(meeting)
    assert.equal(state.currentAction(context), true, 'an editor can start an action in its original context')
    editable.value = false; await nextTick()
    assert.equal(state.currentAction(context), false, 'losing edit permission invalidates a pending confirmation')
    state.minutesDraft = '不应保存'
    state.saveMinutes()
    state.onProcessed({ outcome: 'reject' })
    assert.equal(meeting.minutes, '原纪要')
    assert.equal(meeting.status, '已批准', 'late approval callbacks cannot write after permission is lost')
    editable.value = true; await nextTick()
    assert.equal(state.currentAction(context), true, 'the original context can resume when permission returns')
  } finally { app.unmount() }
  console.log('Meeting editing and late callbacks require the original editable context')
} finally { await server.close() }
