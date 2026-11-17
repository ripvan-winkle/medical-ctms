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
  const { default: View } = await server.ssrLoadModule('/src/components/sample-management/views/SampleInventoryView.vue')
  const { currentAccount, userRows } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { recruitmentAuditRows } = await server.ssrLoadModule('/src/data/recruitmentAudit.js')
  const roles = useRoleManagement(); roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/sample', component: {} }] })
  await router.push('/workspace/1/sample?view=inventory&detail=sample-operation&record=SP-2026-0007&mode=receive'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View, { allowed: true }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldSuccess = ElMessage.success; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    assert.equal(state.opAllowed, true)
    assert.equal(state.opForm.operator, userRows.find(user => user.account === currentAccount)?.name || currentAccount)
    state.opForm.operator = '验收操作人'
    state.submitOp()
    const audit = recruitmentAuditRows[0]
    assert.equal(audit.operator, currentAccount, 'audit records the signed-in account')
    assert.equal(audit.role, '系统管理员')
    assert.match(audit.target, /SP-2026-0007/)
    assert.match(audit.detail, /操作人 验收操作人/, 'physical operator remains distinct from account')
  } finally { ElMessage.success = oldSuccess; app.unmount() }
  console.log('Sample operation records the current account and the supplied custody operator separately')
} finally { await server.close() }
