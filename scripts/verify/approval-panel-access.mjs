import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer } from 'vue'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Panel } = await server.ssrLoadModule('/src/components/common/EngineApprovalPanel.vue')
  const { default: api } = await server.ssrLoadModule('/src/api/flowableApi.js')
  let starts = 0, completions = 0
  const originalStart = api.startProcess, originalComplete = api.completeTask
  api.startProcess = async () => { starts++ }
  api.completeTask = async () => { completions++ }
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(Panel, { processDefinitionKey: 'test', businessKey: '', actionable: false })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.mount({ children: [] })
  try {
    const state = app._instance.setupState
    state.tasks = [{ id: 'test-task', status: '待处理' }]
    await state.startFlow()
    await state.process('approve')
    assert.equal(starts, 0, 'read-only panel cannot start a process')
    assert.equal(completions, 0, 'read-only panel cannot complete a task')
    app._instance.props.actionable = true
    app._instance.props.allowProcess = false
    await state.process('approve')
    assert.equal(completions, 0, 'initiator without processing permission cannot complete a task')
    app._instance.props.allowProcess = true
    app._instance.props.canProcessTask = () => false
    await state.process('approve')
    assert.equal(completions, 0, 'task-specific permission is enforced by the action')
    app._instance.props.canProcessTask = () => true
    assert.equal(state.canHandleTask, true, 'permitted task is available to its handler')
  } finally { app.unmount(); api.startProcess = originalStart; api.completeTask = originalComplete }
  console.log('Read-only approval panel rejects start and completion actions')
} finally { await server.close() }
