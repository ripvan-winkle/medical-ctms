import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/StudyTeamView.vue')
  const { teamRows } = await server.ssrLoadModule('/src/data/studyTeam.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(); roles.setRole('CRC')
  const member = { id: 'test-permission', projectNo: 'CTMS-2026-001', account: 'not-a-user', name: '临时成员', role: 'CRC', authStatus: '待授权', activities: [] }
  teamRows.push(member)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
  await router.push('/workspace/1/startup?view=study-team&detail=startup-team-member&record=test-permission'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warning = state.ElMessage.warning; state.ElMessage.warning = () => {}
  try {
    assert.equal(state.detailAllowed, true, 'CRC may view team')
    assert.equal(state.writeAllowed, false, 'CRC cannot edit team')
    assert.equal(state.activeMember.id, member.id)
    state.approveAuth()
    assert.equal(member.authStatus, '待授权', 'read-only role cannot authorize a member')
    await router.push('/workspace/1/startup?view=study-team&detail=startup-team-create'); await nextTick()
    assert.equal(state.createCurrent, false, 'direct create is unavailable to read-only role')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.writeAllowed, true)
    assert.equal(state.createCurrent, true, 'authorized role can open the create page')
  } finally { state.ElMessage.warning = warning; app.unmount(); roles.setRole('系统管理员'); const i = teamRows.findIndex(x => x.id === member.id); if (i >= 0) teamRows.splice(i, 1) }
  console.log('Team read-only role cannot create or approve authorization; authorized role retains access')
} finally { await server.close() }
