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
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/WorkflowSection.vue')
  const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
  const { sharedNodeConfigs, sharedDefinitions, findDefinition, listVersions, matchProcessDefinition } = await server.ssrLoadModule('/src/data/flowableStore.js')
  const key = 'CTMS_TestPublishApproval'
  const oldNodes = [{ id: 'oldTask', name: '原流程', type: 'userTask' }]
  const pendingNodes = [{ id: 'newTask', name: '待审批流程', type: 'userTask' }]
  const original = (await api.deploy({ key, name: '测试流程', nodes: oldNodes })).deployedProcessDefinitions[0]
  original.projectType = '测试类型'
  const pending = (await api.deploy({ key, name: '测试流程', nodes: pendingNodes, pendingApproval: true })).deployedProcessDefinitions[0]
  pending.projectType = '测试类型'; pending.subTypes = ['测试子类型']; pending.sopVersion = 'SOP-2'
  assert.equal(original.latest, true); assert.equal(pending.latest, false)
  assert.equal(findDefinition(key).id, original.id)
  assert.equal(matchProcessDefinition('测试类型').id, original.id)
  assert.deepEqual(listVersions(key).map(x => x.id), [original.id])
  assert.equal(sharedNodeConfigs[key][0].id, 'oldTask', 'pending nodes do not replace active nodes')
  await assert.rejects(api.startProcess({ processDefinitionId: pending.id }), /尚未发布/)
  const instance = await api.startProcess({ processDefinitionKey: key })
  assert.equal(instance.processDefinitionId, original.id)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=workflow'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  ElMessage.warning = () => {}; ElMessage.success = () => {}
  try {
    const state = app._instance.setupState
    state.activeId = pending.id; await nextTick()
    state.approveForm.comment = '验证通过'; state.approveForm.decision = 'approve'; state.submitApprove()
    assert.equal(pending.approvalStatus, '已发布'); assert.equal(pending.latest, true); assert.equal(original.latest, false)
    assert.equal(sharedNodeConfigs[key][0].id, 'newTask'); assert.equal(findDefinition(key).id, pending.id)
    assert.equal((await api.startProcess({ processDefinitionKey: key })).processDefinitionId, pending.id)
    const rejected = (await api.deploy({ key, name: '测试流程', nodes: oldNodes, pendingApproval: true })).deployedProcessDefinitions[0]
    state.activeId = rejected.id; await nextTick(); state.approveForm.decision = 'reject'; state.approveForm.comment = '退回'; state.submitApprove()
    assert.equal(rejected.approvalStatus, '已退回'); assert.equal(findDefinition(key).id, pending.id)
    assert.equal(sharedNodeConfigs[key][0].id, 'newTask'); assert.equal(listVersions(key).some(x => x.id === rejected.id), false)
    state.activeId = pending.id; await nextTick(); state.openPublish(); state.publishForm.comment = '新的发布申请'
    await state.deployNewVersion()
    const newPending = sharedDefinitions.find(x => x.id === state.activeId)
    assert.equal(newPending.approvalStatus, '待审批'); assert.equal(newPending.latest, false)
    assert.equal(newPending.projectType, '测试类型'); assert.deepEqual([...newPending.subTypes], ['测试子类型']); assert.equal(newPending.sopVersion, 'SOP-2')
    assert.equal(findDefinition(key).id, pending.id, 'submitting through the page preserves the active version')
    const later = (await api.deploy({ key, name: '更新版本', nodes: pendingNodes })).deployedProcessDefinitions[0]
    state.approveForm.decision = 'approve'; state.approveForm.comment = '过期审批'; state.submitApprove()
    assert.equal(newPending.approvalStatus, '待审批'); assert.equal(findDefinition(key).id, later.id, 'older approval cannot replace a newer published version')
  } finally { ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; app.unmount() }
  console.log('Workflow pending and rejected versions cannot replace published definitions or nodes')
} finally { await server.close() }
