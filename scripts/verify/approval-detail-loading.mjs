import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/dialogs/ApprovalDrawer.vue')
  const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
  const originals = [api.listHistoricProcessInstances, api.listHistoricTasks, api.getProcessInstanceDiagram]
  const pending = new Map()
  api.listHistoricProcessInstances = async () => ({ data: [{ id: 'instance-a' }, { id: 'instance-b' }] })
  api.listHistoricTasks = ({ processInstanceId }) => new Promise((resolve, reject) => pending.set(processInstanceId, { resolve, reject }))
  api.getProcessInstanceDiagram = async id => ({ nodes: [{ id }] })
  const task = id => ({ id, processDefinitionId: 'definition:1:1', processInstanceId: `instance-${id}`, taskDefinitionKey: 'start' })
  const props = reactive({ page: true, modelValue: true, task: task('a') })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=approval&detail=approval-task&record=a'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  try {
    assert.equal(state.detailLoading, true)
    props.task = task('b'); await nextTick()
    pending.get('instance-a').resolve({ data: [{ id: 'old' }] }); await Promise.resolve(); await nextTick()
    assert.equal(state.diagram, null, 'old result cannot populate the new task')
    pending.get('instance-b').resolve({ data: [{ id: 'new' }] }); await Promise.resolve(); await nextTick(); await Promise.resolve(); await nextTick()
    assert.equal(state.detailLoading, false)
    assert.equal(state.diagram.nodes[0].id, 'instance-b')
    assert.equal(state.history[0].id, 'new')
    const retry = state.loadDetail(); pending.get('instance-b').reject(new Error('offline')); await retry
    assert.match(state.detailError, /失败/)
    const again = state.loadDetail(); pending.get('instance-b').resolve({ data: [] }); await again
    assert.equal(state.detailError, '')
    assert.equal(state.detailLoading, false)
  } finally {
    ;[api.listHistoricProcessInstances, api.listHistoricTasks, api.getProcessInstanceDiagram] = originals
    app.unmount()
  }
  console.log('Approval details discard stale responses and expose retryable loading errors')
} finally { await server.close() }
