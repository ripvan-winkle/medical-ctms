import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const listeners = new Map()
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/views/ChecklistTemplatePanel.vue')
  const { getChecklistItems } = await server.ssrLoadModule('/src/data/projectTypeConfig.js')
  const renderer = createRenderer({
    createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }),
    setText: (node, text) => { node.text = text }, setElementText: (node, text) => { node.text = text },
    insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {}
  })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }, { path: '/other', component: {} }] })
  await router.push('/project?view=checklist')
  await router.isReady()
  const app = renderer.createApp(View, { canEdit: true, role: '系统管理员' })
  app.config.warnHandler = () => {}
  app.provide(Symbol.for('v-scx'), {})
  app.use(router)
  app.mount({ children: [] })
  const state = app._instance.setupState
  const originalType = state.type
  const nextType = state.projectTypeOptions.find(option => option.value !== originalType).value
  state.items[0].name = '未保存的资料名称'
  await nextTick()
  assert.equal(state.dirty, true)
  app._instance.props.canEdit = false
  app._instance.props.role = '机构主任'
  await nextTick()
  assert.equal(state.editable, false)
  assert.equal(state.items[0].name, '未保存的资料名称')
  app._instance.props.canEdit = true
  app._instance.props.role = '系统管理员'
  await nextTick()
  assert.equal(state.editable, true)
  assert.equal(state.items[0].name, '未保存的资料名称')
  const stored = getChecklistItems(state.type, state.subType)
  const originalName = stored[0].name
  state.openCopy()
  state.changeCopyType(nextType)
  assert.equal(state.copyFrom.subType, state.projectTypeOptions.find(option => option.value === nextType).subTypes[0], 'changing the source type selects its own subtype')
  state.copyFrom.subType = '不属于此类型的子类型'
  const warning = state.ElMessage.warning
  state.ElMessage.warning = () => {}
  try {
    await state.doCopy()
    assert.equal(stored[0].name, originalName, 'invalid source selection cannot replace the saved checklist')
    assert.equal(state.items[0].name, '未保存的资料名称', 'invalid source selection preserves the draft')
  } finally { state.ElMessage.warning = warning }
  state.changeCopyType(nextType)
  const originalConfirm = state.ElMessageBox.confirm
  let acceptCopy
  state.ElMessageBox.confirm = () => new Promise(resolve => { acceptCopy = resolve })
  state.ElMessage.warning = () => {}
  try {
    const pending = state.doCopy()
    state.copyFrom.subType = '不属于此类型的子类型'
    acceptCopy(true)
    await pending
    assert.equal(stored[0].name, originalName, 'source changes during confirmation cannot replace the saved checklist')
    assert.equal(state.items[0].name, '未保存的资料名称', 'source changes during confirmation preserve the draft')
  } finally { state.ElMessageBox.confirm = originalConfirm; state.ElMessage.warning = warning }
  stored[0].name = '外部修改'
  await nextTick()
  assert.equal(state.editable, false, 'source changes must pause a draft')
  stored[0].name = originalName
  await nextTick()
  assert.equal(state.editable, true)
  let prevented = false
  listeners.get('beforeunload')({ preventDefault() { prevented = true }, returnValue: undefined })
  assert.equal(prevented, true)
  const confirm = state.ElMessageBox.confirm
  state.ElMessageBox.confirm = async () => { throw new Error('cancel') }
  await state.changeType(nextType)
  assert.equal(state.type, originalType)
  assert.equal(state.items[0].name, '未保存的资料名称')
  await router.push('/other')
  assert.equal(router.currentRoute.value.path, '/project')
  state.ElMessageBox.confirm = confirm
  app.unmount()
  console.log('Checklist edits survive cancelled type change and navigation')
} finally { await server.close() }
