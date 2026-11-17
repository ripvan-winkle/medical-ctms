import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/WorkflowSection.vue')
  const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=workflow'); await router.isReady()
  const props = reactive({ canEdit: true, role: '系统管理员' })
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  const oldWarning = ElMessage.warning; ElMessage.warning = () => {}
  const oldDiagram = api.getProcessDefinitionDiagram
  try {
    assert.equal(state.canModify, true)
    let finish
    api.getProcessDefinitionDiagram = () => new Promise(resolve => { finish = resolve })
    const pending = state.openDiagram()
    const originalId = state.activeId
    state.activeId = state.definitions.find(item => item.id !== originalId).id
    finish({ nodes: [{ id: 'stale' }] })
    await pending
    assert.equal(state.diagramVisible, false, 'a response for the previous definition stays closed')
    state.activeId = originalId
    api.getProcessDefinitionDiagram = async () => ({ nodes: [{ id: 'current' }] })
    await state.openDiagram()
    assert.equal(state.diagramVisible, true)
    assert.equal(state.diagram.nodes[0].id, 'current')
    props.role = '机构办秘书'
    await nextTick()
    assert.equal(state.diagramVisible, false, 'role changes close the open preview')
    props.role = '系统管理员'
    await nextTick()
    const delayed = state.openDiagram()
    await delayed
    const originalNode = state.activeNodes[0].name
    state.activeNodes[0].name = '临时更新节点'
    assert.equal(state.diagramVisible, false, 'node changes close the open preview')
    state.activeNodes[0].name = originalNode
    await nextTick()
    const originalName = state.activeNodes[0].name
    state.draftNodes[0].name = '未保存模拟节点'
    await nextTick(); assert.equal(state.workflowDirty, true)
    props.canEdit = false; props.role = '机构办秘书'; await nextTick()
    assert.equal(state.canModify, false)
    state.onDesignerSave()
    assert.equal(state.activeNodes[0].name, originalName)
    assert.equal(state.draftNodes[0].name, '未保存模拟节点')
    props.canEdit = true; props.role = '系统管理员'; await nextTick()
    assert.equal(state.canModify, true)
    assert.equal(state.draftNodes[0].name, '未保存模拟节点')
  } finally { api.getProcessDefinitionDiagram = oldDiagram; ElMessage.warning = oldWarning; app.unmount() }
  console.log('Workflow permission changes pause and preserve node drafts')
} finally { await server.close() }
