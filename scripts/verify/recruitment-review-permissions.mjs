import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/views/RecruitmentReviewQueueView.vue')
  const { candidates } = await server.ssrLoadModule('/src/composables/useRecruitmentCandidates.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  const candidate = { candidateNo: 'REC-PERM-TEST', patientId: 'P-TEST', status: '待审核', projectNo: '', maskedName: '测**' }
  candidates.value.push(candidate)
  role.value = '系统管理员'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/recruitment', component: {} }] })
  await router.push('/recruitment?view=review'); await router.isReady()
  const app = renderer.createApp(View, { projectNo: '', scoped: false, scopeValid: true })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const originalPrompt = ElMessageBox.prompt, originalWarning = ElMessage.warning
  try {
    await nextTick()
    let row = state.queue.find(x => x.candidateNo === candidate.candidateNo)
    assert.equal(state.canEdit, true)
    state.actApprove(row); await nextTick()
    assert.equal(state.approvalAvailable, true)
    role.value = '科研处'; await nextTick()
    assert.equal(state.canEdit, false)
    assert.equal(state.approvalAvailable, false, 'role change freezes an open approval')
    state.confirmApprove({ projectNo: 'CTMS-2026-001', opinion: '测试' })
    state.actReject(row)
    assert.equal(candidate.status, '待审核', 'read-only role cannot approve or reject')
    role.value = '系统管理员'; await nextTick()
    assert.equal(state.approvalAvailable, true, 'original role restores the draft')
    row.raw.maskedName = '变**'; await nextTick()
    assert.equal(state.approvalAvailable, false, 'an updated candidate freezes the approval')
    row.raw.maskedName = '测**'; await nextTick()
    assert.equal(state.approvalAvailable, true, 'restoring the original candidate restores the draft')
    let resolvePrompt
    ElMessageBox.prompt = () => new Promise(resolve => { resolvePrompt = resolve })
    ElMessage.warning = () => {}
    const rejecting = state.actReject(row)
    role.value = '科研处'; await nextTick()
    resolvePrompt({ value: '需要补充资料' }); await rejecting
    assert.equal(candidate.status, '待审核', 'role loss while the confirmation is open prevents rejection')
  } finally {
    ElMessageBox.prompt = originalPrompt; ElMessage.warning = originalWarning
    candidates.value.splice(candidates.value.findIndex(x => x.candidateNo === candidate.candidateNo), 1)
    role.value = '系统管理员'; app.unmount()
  }
  console.log('Recruitment review respects edit permissions and preserves the original approval context')
} finally { await server.close() }
