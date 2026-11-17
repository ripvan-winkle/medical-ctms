import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/PersonnelChangeView.vue')
  const { personnelChangeRows } = await server.ssrLoadModule('/src/data/personnelChange.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(); roles.setRole('CRC')
  const member = { id: 'test-permission', projectNo: 'CTMS-2026-001', no: 'TEST', name: '临时成员', role: 'CRC', status: '待机构审核', permissions: [] }
  personnelChangeRows.push(member)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
  await router.push('/workspace/1/startup?view=personnel-change&detail=startup-personnel-change&record=test-permission'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warning = state.ElMessage.warning; state.ElMessage.warning = () => {}
  try {
    assert.equal(state.detailAllowed, true, 'CRC may view the hidden personnel change entry')
    assert.equal(state.reviewAllowed, false, 'CRC cannot review personnel changes')
    const initiator = state.accountId
    assert.equal(state.canProcessPersonnelTask({ taskDefinitionKey: 'submitChange', assignee: initiator }, { startUserId: initiator }), true, 'CRC can submit their own application task')
    assert.equal(state.canProcessPersonnelTask({ taskDefinitionKey: 'submitChange', assignee: 'other' }, { startUserId: 'other' }), false, 'CRC cannot submit another initiator’s task')
    assert.equal(state.canProcessPersonnelTask({ taskDefinitionKey: 'orgReview', assignee: initiator }, { startUserId: initiator }), false, 'CRC cannot process the institutional review task')
    const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
    const instance = await api.startProcess({ processDefinitionKey: 'CTMS_PersonnelChange', businessKey: 'test-personnel-flow', variables: { initiator } })
    let tasks = (await api.listTasks({ processInstanceId: instance.id })).data
    assert.equal(tasks[0].taskDefinitionKey, 'submitChange')
    assert.equal(state.canProcessPersonnelTask(tasks[0], instance), true, 'new flow assigns submission to its initiator')
    await api.completeTask(tasks[0].id, { outcome: 'submit' })
    tasks = (await api.listTasks({ processInstanceId: instance.id })).data
    assert.equal(tasks[0].taskDefinitionKey, 'orgReview')
    assert.equal(state.canProcessPersonnelTask(tasks[0], instance), false, 'next review node is not available to CRC')
    assert.equal(state.activeRow.id, member.id)
    state.doReview(true)
    assert.equal(member.status, '待机构审核', 'read-only role cannot approve a change')
    await router.push('/workspace/1/startup?view=personnel-change&detail=startup-personnel-create'); await nextTick()
    assert.equal(state.createCurrent, true, 'CRC retains application creation')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.reviewAllowed, true, 'authorized role may review')
  } finally { state.ElMessage.warning = warning; app.unmount(); roles.setRole('系统管理员'); const i = personnelChangeRows.findIndex(x => x.id === member.id); if (i >= 0) personnelChangeRows.splice(i, 1) }
  console.log('Personnel change creation and review permissions are distinct')
} finally { await server.close() }
