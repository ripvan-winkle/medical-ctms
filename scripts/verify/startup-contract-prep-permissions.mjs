import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Contract } = await server.ssrLoadModule('/src/components/recruitment-management/ContractBudgetView.vue')
  const { default: Prep } = await server.ssrLoadModule('/src/components/recruitment-management/StartupPrepView.vue')
  const { startupContracts } = await server.ssrLoadModule('/src/data/startupContracts.js')
  const { startupChecklistState, startupLaunchState } = await server.ssrLoadModule('/src/data/startupApprovals.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(); roles.setRole('国家局监察员')
  const row = { id: 'test-contract', projectNo: 'CTMS-2026-001', contractNo: 'TEST-CTR', name: '临时合同' }
  startupContracts.value.push(row)
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
  await router.push('/workspace/1/startup?view=contract-budget&detail=startup-contract&record=test-contract'); await router.isReady()
  function mount(component) { const app = renderer.createApp(component); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const contract = mount(Contract), c = contract._instance.setupState
  const warning = c.ElMessage.warning; c.ElMessage.warning = () => {}
  try {
    assert.equal(c.allowed, true)
    assert.equal(c.writeAllowed, false)
    assert.equal(c.active.id, row.id)
    assert.equal(c.validateApprovalAction(), false)
    await router.push('/workspace/1/startup?view=contract-budget&detail=startup-contract-create'); await nextTick()
    assert.equal(c.createCurrent, false)
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(c.createCurrent, true)
    await router.push('/workspace/1/startup?view=contract-budget&detail=startup-contract&record=test-contract'); await nextTick()
    assert.equal(c.validateApprovalAction(), true)
    startupContracts.value.push({ ...row, id: 'test-other' }); await nextTick()
    assert.equal(c.contractIdentityValid, false, 'duplicate business key cannot start approval')
    assert.equal(c.validateApprovalAction(), false)
  } finally { c.ElMessage.warning = warning; contract.unmount(); startupContracts.value = startupContracts.value.filter(r => !['test-contract', 'test-other'].includes(r.id)) }
  roles.setRole('国家局监察员')
  await router.push('/workspace/1/startup?view=startup-prep')
  const prep = mount(Prep), p = prep._instance.setupState
  const oldWarning = p.ElMessage.warning; p.ElMessage.warning = () => {}
  const projectNo = 'CTMS-2026-001', beforeChecklist = JSON.stringify(startupChecklistState.get(projectNo)), beforeLaunch = startupLaunchState.get(projectNo)
  try {
    assert.equal(p.allowed, true)
    assert.equal(p.writeAllowed, false)
    p.updatePlan(); p.resolveCheckItem('contract')
    assert.equal(JSON.stringify(startupChecklistState.get(projectNo)), beforeChecklist)
    assert.equal(startupLaunchState.get(projectNo), beforeLaunch)
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(p.writeAllowed, true)
    assert.equal(p.allChecked, false, '001 still has unresolved startup items')
    assert.equal(p.engineActionable, false, '001 approval panel requires the interview gate')
    assert.equal(p.validateEngineAction(), false)
    await router.push('/workspace/3/startup?view=startup-prep'); await nextTick()
    assert.equal(p.allChecked, false, '003 has unresolved startup items')
    assert.equal(p.writeAllowed, true)
    assert.equal(p.engineActionable, true, 'non-001 approval panel keeps original permissions')
    assert.equal(p.validateEngineAction(), true)
    roles.setRole('国家局监察员'); await nextTick()
    assert.equal(p.engineActionable, false, 'read-only role cannot act in non-001')
    assert.equal(p.validateEngineAction(), false)
  } finally { p.ElMessage.warning = oldWarning; prep.unmount(); roles.setRole('系统管理员') }
  console.log('Contract and startup preparation respect read-only roles and reject duplicate contract business keys')
} finally { await server.close() }
