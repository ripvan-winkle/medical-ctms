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
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=fund&financeContract=106'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    assert.equal(state.fundContract.id, 106)
    assert.ok(state.fundLedger.length > 0)
    assert.ok(state.fundLedger.every(item => String(item.raw.contractId) === '106'))
    assert.equal(state.fundSummary.contractAmount, 280000)
    const original = state.contracts.find(item => item.id === 106)
    state.contracts.push({ ...original }); await nextTick()
    assert.equal(state.fundScopeValid, false, 'duplicate contract IDs are not resolved')
    assert.equal(state.fundLedger.length, 0, 'ambiguous scope does not show project-wide rows')
    state.contracts.pop(); await nextTick()
    assert.equal(state.fundScopeValid, true)
    await router.push('/workspace/1/finance?view=fund&financeContract=99999'); await nextTick()
    assert.equal(state.fundScopeValid, false)
    assert.equal(state.fundLedger.length, 0)
    await router.push('/workspace/1/finance?view=fund&financeContract=106&financeContract=101'); await nextTick()
    assert.equal(state.fundScopeValid, false, 'repeated contract parameters are rejected')
    assert.equal(state.fundLedger.length, 0)
    await router.push('/workspace/1/finance?view=fund&financeContract=106&detail=finance-income-create'); await nextTick()
    assert.equal(state.entryCurrent, true)
    assert.equal(state.entryContext.scopeKey, '106')
    await router.push('/workspace/1/finance?view=fund&financeContract=101&detail=finance-income-create'); await nextTick()
    assert.equal(state.entryCurrent, false, 'changing contract freezes an existing draft')
    await router.push('/workspace/1/finance?view=fund&financeContract=106&detail=finance-income-create'); await nextTick()
    assert.equal(state.entryCurrent, true, 'restoring the original contract resumes the draft')
    const before = state.incomes.length
    state.saveIncome({ projectNo: state.workspaceProjectNo, contractId: 101, payer: '测试', amount: 1 })
    assert.equal(state.incomes.length, before, 'a scoped form cannot save to a different contract')
    state.saveIncome({ projectNo: state.workspaceProjectNo, contractId: 106, payer: '测试', amount: 1 })
    assert.equal(state.incomes.length, before + 1)
    await nextTick()
    const matchingExpense = state.currentExpenses.find(row => row.contractId === 106)
    const oldContractId = matchingExpense.contractId
    matchingExpense.contractId = String(oldContractId)
    await router.push('/workspace/1/finance?view=contract&detail=finance-contract&record=106'); await nextTick()
    assert.ok(state.detailExpenses.includes(matchingExpense), 'detail accepts equivalent numeric and string contract IDs')
    await state.openContractFund(state.detailContract); await nextTick()
    assert.equal(router.currentRoute.value.query.view, 'fund')
    assert.equal(router.currentRoute.value.query.financeContract, '106')
    assert.equal(router.currentRoute.value.query.detail, undefined, 'detail parameters do not shadow the fund page')
    assert.equal(router.currentRoute.value.query.record, undefined)
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole); app.unmount() }
  console.log('Contract fund routes isolate ledger, totals and entry context; invalid identities fail closed')
} finally { await server.close() }
