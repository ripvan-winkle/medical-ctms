import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: key => key === 'ctms_current_account' ? 'user01' : null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { currentAccount } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { recruitmentAuditRows } = await server.ssrLoadModule('/src/data/recruitmentAudit.js')
  const { sampleDisposalCandidates, sampleStore } = await server.ssrLoadModule('/src/data/sampleStore.js')
  const { default: Compliance } = await server.ssrLoadModule('/src/components/sample-management/views/SampleComplianceView.vue')
  const { default: Export } = await server.ssrLoadModule('/src/components/sample-management/views/SampleExportView.vue')
  const { default: Disposal } = await server.ssrLoadModule('/src/components/sample-management/views/SampleDisposalView.vue')
  useRoleManagement().setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  function mount(component) { const app = renderer.createApp(component, { allowed: true }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const oldSuccess = ElMessage.success; ElMessage.success = () => {}
  try {
    await router.push('/workspace/1/sample?view=compliance'); await router.isReady()
    let app = mount(Compliance), state = app._instance.setupState
    state.updateStatus(state.complianceItems[0], '已完成')
    assert.equal(recruitmentAuditRows[0].operator, currentAccount, 'compliance audit uses the signed-in account')
    app.unmount()

    await router.push('/workspace/1/sample?view=export')
    app = mount(Export); state = app._instance.setupState
    const backup = { id: 'BAK-TEST', status: '待准备' }; state.backups.push(backup)
    state.markBackupReady(backup)
    assert.equal(recruitmentAuditRows[0].operator, currentAccount, 'backup audit uses the signed-in account')
    assert.equal(recruitmentAuditRows[0].target, 'BAK-TEST')
    app.unmount()

    sampleDisposalCandidates.value.push({ id: 'SP-TEST-AUDIT', subjectNo: 'S001-018', maskedName: '张**', type: '血浆', reason: '模拟测试', suggestion: '销毁', basis: '测试', expiry: '2026-10-01' })
    await router.push('/workspace/1/sample?view=disposal&detail=sample-dispose&record=SP-TEST-AUDIT')
    app = mount(Disposal); state = app._instance.setupState
    assert.equal(state.canDispose, true)
    state.form.witness = '见证甲'; state.form.witness2 = '见证乙'; state.submitDispose()
    assert.equal(recruitmentAuditRows[0].operator, currentAccount, 'disposal audit uses the signed-in account')
    assert.match(recruitmentAuditRows[0].detail, /见证甲、见证乙/)
    assert.equal(sampleStore.value.find(row => row.id === 'SP-TEST-AUDIT').custody[0].operator, currentAccount)
    app.unmount()
  } finally { ElMessage.success = oldSuccess }
  console.log('Sample compliance, backup and disposal retain current-account audit attribution')
} finally { await server.close() }
