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
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    for (const [mode, menu, handler, collection] of [['contract', 'contract', 'saveContract', 'contracts'], ['income', 'fund', 'saveIncome', 'incomes'], ['expense', 'fund', 'saveExpense', 'expenses']]) {
      const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
      await router.push(`/workspace/1/finance?view=${menu}&detail=finance-${mode}-create`); await router.isReady(); roles.setRole('科研处')
      const app = renderer.createApp(View)
      app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
      try {
        const state = app._instance.setupState
        assert.equal(state.entryContext, null, `${mode} direct link cannot initialize for a read-only role`)
        roles.setRole('系统管理员'); await nextTick()
        assert.equal(state.entryCurrent, true, `${mode} editor opens for administrator`)
        const context = state.entryContext
        const payload = { projectNo: state.workspaceProjectNo, contractNo: 'TEST-ENTRY-' + mode, contractType: '主合同', contractId: state.currentContracts[0].id, subjectCode: state.subjects.find(s => s.enabled).code }
        for (const role of ROLE_LIST) {
          roles.setRole(role); await nextTick()
          assert.equal(state.financeEditAllowed(menu), canEdit(`finance.${menu}`, role), `${role} ${menu} permission`)
        }
        roles.setRole('科研处'); await nextTick()
        assert.equal(state.entryCurrent, false)
        assert.equal(state.entryContext, context, 'original context remains mounted after permission loss')
        const before = state[collection].length
        const auditBefore = financeAuditStore.rows.length
        state[handler](payload)
        assert.equal(state[collection].length, before, 'read-only role cannot write')
        assert.equal(financeAuditStore.rows.length, auditBefore, 'rejected writes do not create success audit entries')
        roles.setRole('PM'); await nextTick()
        assert.equal(state.financeEditAllowed(menu), true, 'legacy PM retains existing edit permission')
        assert.equal(state.entryCurrent, false, 'another authorized role cannot submit this draft')
        roles.setRole('系统管理员'); await nextTick()
        assert.equal(state.entryCurrent, true, 'original role can resume')
        state[handler](payload)
        assert.equal(state[collection].length, before + 1, 'authorized current context can save')
        assert.equal(financeAuditStore.rows.length, auditBefore + 1)
        assert.equal(financeAuditStore.rows[0].projectNo, state.workspaceProjectNo)
        assert.equal(financeAuditStore.rows[0].operator, currentAccount)
        assert.equal(financeAuditStore.rows[0].role, '系统管理员')
      } finally { app.unmount() }
    }
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; roles.setRole(originalRole) }
  console.log('Finance entry permissions distinguish matrix view/edit and preserve role-bound drafts')
} finally { await server.close() }
