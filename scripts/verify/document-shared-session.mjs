import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/DocumentFileManager.vue')
  const { documentLibrary } = await server.ssrLoadModule('/src/data/documentManagement.js')
  const { inspectUploadTarget } = await server.ssrLoadModule('/src/utils/documentUploadRule.js')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/document', component: {} }] })
  await router.push('/workspace/1/document?view=files&detail=document-upload&record=kx-protocol'); await router.isReady()
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState
  const success = s.ElMessage.success, warning = s.ElMessage.warning; s.ElMessage.success = () => {}; s.ElMessage.warning = () => {}
  const target = inspectUploadTarget('kx-protocol', documentLibrary).node
  assert.equal(s.uploadTarget.node, target, 'the visible project folder uses the shared session tree')
  assert.equal(s.isScopeRoot(s.projectFolderNode), true, 'project root cannot be moved or removed')
  const originalCount = target.children.length
  s.addDocument({ name: '临床试验方案_KX301_V3.2.pdf', version: 'V1.0', versionDate: '2026-09-03' })
  assert.equal(target.children.length, originalCount, 'single upload cannot create a same-name document')
  s.addDocument({ name: 'session-test.pdf', version: 'V1.0' })
  assert.ok(target.children.some(file => file.name === 'session-test.pdf'), 'single upload updates shared session data')
  await nextTick(); await router.push('/workspace/2/document?view=files'); await nextTick()
  assert.notEqual(s.projectNo, 'CTMS-2026-001')
  await router.push('/workspace/1/document?view=files'); await nextTick()
  assert.ok(inspectUploadTarget('kx-protocol', s.library).node.children.some(file => file.name === 'session-test.pdf'), 'project switching preserves the upload')
  assert.equal(inspectUploadTarget('kx-subj-S001-018', s.library).locked, true, 'subject files remain read-only')
  const file = target.children.find(item => item.name === 'session-test.pdf')
  s.preview(file)
  assert.equal(s.previewVisible, true)
  const originalRole = s.role
  s.role = '国家局监察员'
  assert.equal(s.previewVisible, false, 'changing roles closes the previous preview even when both roles can view files')
  s.role = originalRole
  s.preview(file)
  assert.equal(s.previewVisible, true)
  const root = documentLibrary.find(node => node.id === 'project-root')
  const duplicate = { id: 'duplicate-project-test', nodeType: 'folder', projectNo: s.projectNo, children: [] }
  root.children.push(duplicate)
  assert.equal(s.projectFolderNode, null, 'ambiguous project folders cannot resolve to the first match')
  assert.equal(s.hasProjectFolder, false)
  assert.equal(s.batchAllowed, false)
  assert.equal(s.previewVisible, false, 'ambiguous project scope closes the preview')
  assert.equal(s.library.some(node => node.projectNo === s.projectNo), false, 'stale project content is removed immediately')
  root.children.splice(root.children.indexOf(duplicate), 1)
  assert.equal(s.projectFolderNode, root.children.find(node => node.projectNo === s.projectNo))
  assert.ok(inspectUploadTarget('kx-protocol', s.library).node.children.some(file => file.name === 'session-test.pdf'), 'restoring a unique folder restores session content')
  s.ElMessage.success = success; s.ElMessage.warning = warning; app.unmount()
  console.log('Document changes remain in the shared session across project switches')
} finally { await server.close() }
