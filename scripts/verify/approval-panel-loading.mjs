import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { ElMessage } from 'element-plus'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Panel } = await server.ssrLoadModule('/src/components/common/EngineApprovalPanel.vue')
  const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
  const names = ['listProcessInstances', 'listTasks', 'listHistoricTasks', 'getProcessInstanceDiagram', 'startProcess', 'completeTask']
  const originals = names.map(name => api[name])
  const pending = new Map()
  api.listProcessInstances = ({ businessKey }) => new Promise((resolve, reject) => pending.set(businessKey, { resolve, reject }))
  api.listTasks = async ({ processInstanceId }) => ({ data: [{ id: `task-${processInstanceId}`, status: '待处理' }] })
  api.listHistoricTasks = async () => ({ data: [] })
  api.getProcessInstanceDiagram = async id => ({ nodes: [{ id }] })
  const props = reactive({ businessKey: 'A', processDefinitionKey: 'test' })
  const events = []
  const oldWarning = ElMessage.warning, oldSuccess = ElMessage.success
  let warning = ''
  ElMessage.warning = text => { warning = text }; ElMessage.success = () => {}
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(Panel, { ...props, onProcessed: event => events.push(event) }) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.mount({ children: [] })
  const state = app._instance.subTree.component.setupState
  try {
    assert.equal(state.loading, true)
    props.businessKey = 'B'; await nextTick()
    pending.get('B').resolve({ data: [{ id: 'B-instance' }] })
    for (let i = 0; i < 5; i++) { await Promise.resolve(); await nextTick() }
    assert.equal(state.instance.id, 'B-instance')
    pending.get('A').resolve({ data: [{ id: 'A-instance' }] })
    for (let i = 0; i < 5; i++) { await Promise.resolve(); await nextTick() }
    assert.equal(state.instance.id, 'B-instance', 'late A cannot overwrite B')
    assert.equal(state.tasks[0].id, 'task-B-instance')
    const failure = state.load(); pending.get('B').reject(new Error('offline')); await failure
    assert.match(state.loadError, /失败/)
    const retry = state.load(); pending.get('B').resolve({ data: [{ id: 'B-instance' }] }); await retry
    assert.equal(state.loadError, '')
    assert.equal(state.loading, false)
    let finishStart
    api.startProcess = () => new Promise(resolve => { finishStart = resolve })
    const started = state.startFlow()
    props.businessKey = 'C'; await nextTick()
    finishStart({})
    await started
    assert.equal(events.length, 0, 'a completed start cannot update the new business')
    assert.match(warning, /原业务的操作已完成/)
    pending.get('C').resolve({ data: [{ id: 'C-instance' }] })
    for (let i = 0; i < 5; i++) { await Promise.resolve(); await nextTick() }
    let finishProcess
    api.completeTask = () => new Promise(resolve => { finishProcess = resolve })
    state.opinion = '保留当前意见'
    const processed = state.process('approve')
    props.businessKey = 'D'; await nextTick()
    finishProcess({})
    await processed
    assert.equal(events.length, 0, 'a completed task cannot update the new business')
    assert.equal(state.opinion, '保留当前意见')
    api.listProcessInstances = async () => ({ data: [{ id: 'D-instance' }] })
    api.startProcess = async () => ({})
    await state.startFlow()
    assert.equal(events.length, 1, 'unchanged business receives its completion event')
    assert.equal(events[0].instance.id, 'D-instance')
    api.listProcessInstances = async () => { throw new Error('offline') }
    await state.startFlow()
    assert.equal(events.length, 2, 'successful start is still reported when refresh fails')
    assert.equal(events[1].instance, null, 'failed refresh cannot report stale instance data')
    assert.match(state.loadError, /失败/)
  } finally { names.forEach((name, i) => { api[name] = originals[i] }); ElMessage.warning = oldWarning; ElMessage.success = oldSuccess; app.unmount() }
  console.log('Shared approval panel rejects stale responses and retries load failures')
} finally { await server.close() }
