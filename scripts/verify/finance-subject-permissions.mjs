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
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/finance', component: {} }] })
  await router.push('/workspace/1/finance?view=subject'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning; ElMessage.warning = () => {}
  try {
    const state = app._instance.setupState
    for (const role of ROLE_LIST) {
      roles.setRole(role); await nextTick()
      assert.equal(state.financeEditAllowed('subject'), canEdit('finance.subject', role), `${role} subject permission`)
    }
    const before = JSON.stringify(state.subjects)
    const auditBefore = financeAuditStore.rows.length
    roles.setRole('科研处'); await nextTick()
    state.updateSubjects([], { role: '科研处', projectNo: state.workspaceProjectNo, snapshot: before })
    assert.equal(JSON.stringify(state.subjects), before, 'read-only role cannot replace subjects')
    roles.setRole('PM'); await nextTick()
    assert.equal(state.financeEditAllowed('subject'), true, 'legacy PM retains edit permission')
    roles.setRole('系统管理员'); await nextTick()
    state.updateSubjects([{ id: 999, code: 'TEST', name: '测试', enabled: true }], { role: '系统管理员', projectNo: state.workspaceProjectNo, snapshot: 'outdated' })
    assert.equal(JSON.stringify(state.subjects), before, 'stale source cannot be overwritten')
    assert.equal(financeAuditStore.rows.length, auditBefore, 'rejected saves do not create audit entries')
    state.updateSubjects([{ id: 999, code: 'TEST', name: '测试', enabled: true }], { role: '系统管理员', projectNo: state.workspaceProjectNo, snapshot: before })
    assert.equal(state.subjects[0].code, 'TEST', 'authorized role can save')
    assert.equal(financeAuditStore.rows.length, auditBefore + 1)
    assert.equal(financeAuditStore.rows[0].action, '经费科目维护')
    assert.equal(financeAuditStore.rows[0].before, before)
  } finally { ElMessage.warning = oldWarning; roles.setRole(originalRole); app.unmount() }
  console.log('Finance subjects distinguish matrix view/edit and reject read-only writes')
} finally { await server.close() }
