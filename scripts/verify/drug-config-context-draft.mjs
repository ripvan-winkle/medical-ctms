import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const project = projectRows.find(row => String(row.id) === '1')
  const originalNo = project.projectNo
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const cases = [
    ['DrugPackagingSpecView', 'packaging', 'drug-packaging-edit', '&packDrug=DD-001', 'editing', 'name'],
    ['DrugBlindingView', 'blinding', 'drug-blinding-edit', '', 'editingPkg', 'name'],
    ['DrugProjectDrugsView', 'trialdrugs', 'project-drug-edit', '', 'form', 'usageNote']
  ]
  for (const [name, view, detail, extra, field, property] of cases) {
    const { default: Component } = await server.ssrLoadModule(`/src/components/drug-management/views/${name}.vue`)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
    await router.push(`/workspace/1/drug?view=${view}&detail=${detail}&record=new${extra}`); await router.isReady()
    const app = renderer.createApp(Component)
    app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
    try {
      const state = app._instance.setupState
      assert.ok(state[field], `${name} initializes its editor`)
      state[field][property] = '未保存草稿'
      project.projectNo = ''
      await nextTick()
      assert.equal(state[field][property], '未保存草稿', `${name} keeps draft while unavailable`)
      project.projectNo = originalNo
      await nextTick()
      assert.equal(state[field][property], '未保存草稿', `${name} does not reinitialize on restoration`)
      assert.equal(state.openedProject, originalNo)
      project.projectNo = 'TEMP-OTHER-NUMBER'
      await nextTick()
      assert.equal(state[field][property], '未保存草稿', `${name} keeps draft when project number changes`)
      assert.equal(state.openedProject, originalNo)
      assert.equal(state.editorCurrent, false, `${name} pauses the old project draft`)
      project.projectNo = originalNo
      await nextTick()
      const originalRole = state.role
      state.role = '业务管理员'; await nextTick()
      assert.equal(state.editorCurrent, false, `${name} keeps a draft bound to its original role`)
      state.role = originalRole; await nextTick()
      assert.equal(state.editorCurrent, true, `${name} restores the original context`)
      state.role = '国家局监察员'
      await nextTick()
      state.role = originalRole
      await nextTick()
      assert.equal(state[field][property], '未保存草稿', `${name} does not reinitialize after role restoration`)
    } finally { project.projectNo = originalNo; app.unmount() }
  }
  for (const [name, view, detail, store, id, draftField] of [
    ['DrugPackagingSpecView', 'packaging', 'drug-packaging-edit', 'packagingSpecs', 'PKG-2026-002', 'editing'],
    ['DrugBlindingView', 'blinding', 'drug-blinding-edit', 'blindingPackages', 'BP-2026-001', 'editingPkg'],
    ['DrugProjectDrugsView', 'trialdrugs', 'project-drug-edit', 'projectDrugRows', 'PD-001', 'form']
  ]) {
    const { default: Component } = await server.ssrLoadModule(`/src/components/drug-management/views/${name}.vue`)
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
    await router.push(`/workspace/1/drug?view=${view}&detail=${detail}&record=${id}`); await router.isReady()
    const app = renderer.createApp(Component)
    app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
    try {
      const s = app._instance.setupState, rows = s[store], original = rows.find(row => row.id === id), index = rows.indexOf(original)
      assert.equal(s.editorCurrent, true)
      s[draftField].draftMarker = '保留'
      const snapshot = JSON.stringify(original)
      original.testChange = '外部变化'; await nextTick()
      assert.equal(s.editorCurrent, false, `${name} pauses if source contents change`)
      delete original.testChange; await nextTick()
      assert.equal(s.editorCurrent, true)
      rows.push(JSON.parse(snapshot)); await nextTick()
      assert.equal(s.editorCurrent, false, `${name} pauses for duplicate identifiers`)
      rows.pop(); await nextTick()
      assert.equal(s.editorCurrent, true)
      rows.splice(index, 1, JSON.parse(snapshot)); await nextTick()
      assert.equal(s.editorCurrent, false, `${name} does not accept an identical replacement as the original`)
      rows.splice(index, 1, original); await nextTick()
      assert.equal(s.editorCurrent, true)
      assert.equal(s[draftField].draftMarker, '保留')
    } finally { app.unmount() }
  }
  console.log('Drug configuration drafts survive temporary project invalidation and restoration')
} finally { await server.close() }
