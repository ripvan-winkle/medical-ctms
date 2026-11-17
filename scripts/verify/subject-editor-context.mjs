import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/subject-management/views/SubjectListView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  role.value = 'CRC'
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
  await router.push('/workspace/1/subject?view=subjects&detail=subject-edit&record=S001-018'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const project = projectRows.find(row => String(row.id) === '1'), original = project.projectNo
  try {
    assert.equal(state.editorMounted, true)
    assert.equal(state.available, true)
    role.value = 'CRA'
    await nextTick()
    assert.equal(state.editorMounted, true, 'role change must preserve the draft editor')
    assert.equal(state.available, false, 'view-only role must not submit edits')
    role.value = 'CRC'
    await nextTick()
    assert.equal(state.available, true, 'original editing role can resume its draft')
    project.projectNo = ''
    await nextTick()
    assert.equal(state.editorMounted, true, 'project removal must not unmount the draft editor')
    assert.equal(state.available, false)
    project.projectNo = 'TEMP-CHANGED'
    await nextTick()
    assert.equal(state.editorMounted, true, 'renumbering must not unmount the draft editor')
    assert.equal(state.available, false)
    assert.equal(state.openedProject, original)
    project.projectNo = original
    await nextTick()
    assert.equal(state.available, true)
    await router.push('/workspace/1/subject?view=subjects&detail=subject-edit&record=S001-018&record=S001-018')
    await nextTick()
    assert.equal(state.recordKey, '', 'repeated identifiers cannot be coerced into one record')
    assert.equal(state.editorMounted, false)
  } finally { project.projectNo = original; app.unmount() }
  console.log('Participant editor retains its original context and rejects ambiguous record parameters')
} finally { await server.close() }
