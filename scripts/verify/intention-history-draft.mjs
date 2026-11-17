import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const listeners = new Map()
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/IntentionDisplayTable.vue')
  const renderer = createRenderer({
    createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }),
    setText: (node, text) => { node.text = text }, setElementText: (node, text) => { node.text = text },
    insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {}
  })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }, { path: '/other', component: {} }] })
  await router.push('/project?view=intention&detail=intention-review&record=I-1&mode=evaluate')
  await router.isReady()
  const row = { id: 'I-1', status: '待机构评估', materials: [{ key: 'm-1', name: '方案' }] }
  const app = renderer.createApp(View, { rows: [row], allowed: true, canEdit: true })
  app.config.warnHandler = () => {}
  app.provide(Symbol.for('v-scx'), {})
  app.use(router)
  app.mount({ children: [] })
  const state = app._instance.setupState
  state.evalForm.opinion = '尚未提交的评估意见'
  await nextTick()
  state.openMaterialVersions(state.activeRow.materials[0])
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(router.currentRoute.value.query.mode, 'material-history')
  assert.equal(state.evalForm.opinion, '尚未提交的评估意见')
  app._instance.props.canEdit = false
  await nextTick()
  assert.equal(state.evalEditable, false)
  assert.equal(state.validMaterialVersion(state.materialVersionRow), false, 'read-only roles cannot alter versions')
  assert.equal(state.evalForm.opinion, '尚未提交的评估意见')
  app._instance.props.canEdit = true
  await nextTick()
  assert.equal(state.evalEditable, true)
  assert.equal(state.evalDirty, true)
  let prevented = false
  listeners.get('beforeunload')({ preventDefault() { prevented = true }, returnValue: undefined })
  assert.equal(prevented, true)
  state.closeMaterialVersions()
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(router.currentRoute.value.query.mode, 'evaluate')
  assert.equal(state.evalForm.opinion, '尚未提交的评估意见')
  app._instance.props.allowed = false
  await nextTick()
  assert.equal(state.evalDirty, true, 'permission loss must not disable draft protection')
  app._instance.props.allowed = true
  await nextTick()
  assert.equal(state.evalForm.opinion, '尚未提交的评估意见', 'restoring permission must not reset the draft')
  app._instance.props.rows = [{ ...row }]
  await nextTick()
  const originalWarning = state.ElMessage.warning
  let warning = ''
  state.ElMessage.warning = message => { warning = message }
  await state.submitEvaluate()
  state.ElMessage.warning = originalWarning
  assert.match(warning, /评审记录已变化/)
  const originalConfirm = state.ElMessageBox.confirm
  state.ElMessageBox.confirm = async () => { throw new Error('cancel') }
  await router.push('/other')
  state.ElMessageBox.confirm = originalConfirm
  assert.equal(router.currentRoute.value.path, '/project', 'cancelled leave retains the evaluation')
  assert.equal(state.evalForm.opinion, '尚未提交的评估意见')
  app.unmount()
  console.log('Evaluation draft survives material history navigation and cancelled leave')
} finally { await server.close() }
