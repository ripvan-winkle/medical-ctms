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
  const { default: View } = await server.ssrLoadModule('/src/components/finance-management/FinanceDisplayTable.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { ROLE_LIST, canEdit } = await server.ssrLoadModule('/src/data/roleMenuMatrix.js')
  const { financeAuditStore } = await server.ssrLoadModule('/src/data/financeAudit.js')
  const { currentAccount } = await server.ssrLoadModule('/src/data/platformManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=expense-approval&detail=finance-approval&record=308'); await router.isReady()
  roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    const row = state.currentExpenses.find(item => String(item.id) === '308')
    assert.ok(row)
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.approvalEditAllowed('expense-approval'), canEdit('finance.expense-approval', role), `${role} edit permission`)
    }
    roles.setRole('科研处'); await nextTick()
    const auditBefore = financeAuditStore.rows.length
    state.approveExpense({ item: row, result: '通过', opinion: '测试' })
    assert.equal(row.status, '待审批', 'read-only role cannot approve')
    assert.equal(financeAuditStore.rows.length, auditBefore)
    roles.setRole('PM'); await nextTick()
    assert.equal(state.approvalEditAllowed('expense-approval'), true, 'legacy PM retains its existing finance permissions')
    roles.setRole('系统管理员'); await nextTick()
    state.approveExpense({ item: { ...row }, result: '通过', opinion: '测试' })
    assert.equal(row.status, '待审批', 'stale copies cannot approve')
    state.approveExpense({ item: row, result: '通过', opinion: '测试' })
    assert.equal(row.status, '审批通过', 'authorized current record can be approved')
    assert.equal(financeAuditStore.rows[0].operator, currentAccount)
    assert.equal(financeAuditStore.rows[0].role, '系统管理员')
    const contract = state.currentContracts.find(item => item.status === '待机构审批')
    assert.ok(contract)
    await router.push({ path: '/workspace/1/finance', query: { view: 'contract-approval', detail: 'finance-approval', record: String(contract.id) } }); await nextTick()
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.approvalEditAllowed('contract-approval'), canEdit('finance.contract-approval', role), `${role} contract permission`)
    }
    roles.setRole('机构办秘书'); await nextTick()
    state.approveContract({ item: contract, result: '通过', opinion: '测试' })
    assert.equal(contract.status, '待机构审批', 'read-only role cannot approve a contract')
    roles.setRole('系统管理员'); await nextTick()
    state.approveContract({ item: contract, result: '通过', opinion: '测试' })
    assert.equal(contract.status, '已生效', 'authorized current contract can be approved')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  console.log('Finance approvals separate matrix view and edit permissions and reject stale writes')
} finally { await server.close() }
