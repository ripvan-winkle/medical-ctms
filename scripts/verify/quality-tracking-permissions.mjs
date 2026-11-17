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
  const { default: View } = await server.ssrLoadModule('/src/components/quality-management/views/QualityTrackView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
  await router.push('/workspace/1/quality?view=tracking'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.permitted('reply'), canEdit('quality.tracking', role), `${role} reply permission`)
      assert.equal(state.permitted('track'), canEdit('quality.tracking', role) && state.QC_ROLES.includes(role), `${role} review permission`)
    }
    roles.setRole('QC'); await nextTick(); assert.equal(state.permitted('track'), true, 'legacy QC retains review permission')
    roles.setRole('系统管理员'); await nextTick()
    const row = state.trackRows.find(r => r.source !== 'audit' && !['待审批', '已退回', '已关闭'].includes(r.status))
    assert.ok(row, 'fixture contains a replyable issue')
    const before = JSON.stringify(row.task)
    roles.setRole('科研处'); await nextTick()
    state.openReply(row); state.openTrack(row); state.resubmitIssue(row)
    assert.equal(state.replyVisible, false); assert.equal(state.trackVisible, false)
    assert.equal(JSON.stringify(row.task), before, 'read-only role cannot change issue')
    roles.setRole('系统管理员'); await nextTick(); state.openReply(row); assert.equal(state.replyVisible, true)
    assert.equal(state.validIssue('reply'), true, 'original context enables the reply editor')
    roles.setRole('科研处'); await nextTick(); state.handleReplySave({ response: '拒绝的回复', responder: '测试' })
    assert.equal(state.validIssue('reply'), false, 'role change pauses the open editor')
    assert.equal(JSON.stringify(row.task), before, 'permission change rejects pending save')
    roles.setRole('系统管理员'); await nextTick(); assert.equal(state.validIssue('reply'), true, 'restoring the original role re-enables the editor')
    state.handleReplySave({ response: '测试回复', responder: '测试' })
    assert.notEqual(JSON.stringify(row.task), before, 'authorized original context may submit')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  const { default: TrackDialog } = await server.ssrLoadModule('/src/components/quality-management/dialogs/QualityTrackDialog.vue')
  const saves = []
  const dialog = renderer.createApp(TrackDialog, { modelValue: true, available: false, onSave: value => saves.push(value) })
  dialog.config.warnHandler = () => {}; dialog.provide(Symbol.for('v-scx'), {}); dialog.use(router); dialog.mount({ children: [] })
  try {
    const state = dialog._instance.setupState
    state.form.response = '保留的整改草稿'
    state.submit()
    assert.equal(saves.length, 0, 'an unavailable dialog cannot emit a save')
    dialog._instance.props.available = true
    await nextTick()
    assert.equal(state.form.response, '保留的整改草稿')
    state.submit()
    assert.equal(saves.length, 1, 'the original draft can be submitted after restoration')
  } finally { dialog.unmount() }
  console.log('Quality tracking enforces role edit rights while retaining QC review rules')
} finally { await server.close() }
