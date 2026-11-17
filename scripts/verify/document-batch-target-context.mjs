import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/dialogs/BatchUploadDialog.vue')
  const { documentLibrary } = await server.ssrLoadModule('/src/data/documentManagement.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project'); await router.isReady()
  const submitted = []
  const app = renderer.createApp(View, { modelValue: true, available: true, projectNo: 'CTMS-2026-001', fallbackFolderId: 'kx-protocol', onSubmit: value => submitted.push(value) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState
  const project = documentLibrary.find(n => n.id === 'project-root').children.find(n => n.projectNo === 'CTMS-2026-001')
  const index = project.children.findIndex(n => n.id === 'kx-protocol'), original = project.children[index], originalName = original.name
  try {
    s.onPick({ name: 'CTMS-2026-001_01 试验方案与研究资料_测试.pdf' }); await nextTick()
    assert.equal(s.readyRows.length, 1)
    const duplicateProject = { ...projectRows.find(p => p.projectNo === 'CTMS-2026-001'), id: 'duplicate-project-test' }
    projectRows.push(duplicateProject); await nextTick()
    assert.equal(s.readyRows.length, 0, 'a duplicate target project number pauses upload')
    projectRows.splice(projectRows.findIndex(p => p.id === duplicateProject.id), 1); await nextTick()
    assert.equal(s.readyRows.length, 1)
    original.name = '目标变更'; await nextTick()
    assert.equal(s.readyRows.length, 0, 'renamed target is not ready')
    s.confirm(); assert.equal(submitted.length, 0)
    original.name = originalName; await nextTick()
    assert.equal(s.readyRows.length, 1)
    project.children[index] = { ...original }; await nextTick()
    assert.equal(s.readyRows.length, 0, 'same-ID replacement requires explicit reconfirmation')
    s.bindTarget(s.files[0]); await nextTick()
    assert.equal(s.readyRows.length, 1)
    s.confirm(); assert.equal(submitted.length, 1)
    assert.equal(submitted[0].files[0].targetBinding.node, project.children[index])
    project.children[index] = original
    project.children.push({ id: 'duplicate-folder-test', name: originalName, nodeType: 'folder', children: [] })
    s.onPick({ name: 'CTMS-2026-001_01 试验方案与研究资料_歧义.pdf' }); await nextTick()
    const ambiguous = s.files.find(f => f.fileName.endsWith('歧义.pdf'))
    assert.equal(ambiguous.targetFolderId, '', 'an ambiguous name cannot silently fall back to the current folder')
    assert.match(ambiguous.reason, /不唯一/)
    project.children.splice(project.children.findIndex(n => n.id === 'duplicate-folder-test'), 1)
    s.onPick({ name: 'CTMS-2026-001_01 试验方案与研究资料_临床试验方案_KX301_V3.2.pdf' })
    s.onPick({ name: 'CTMS-2026-001_01 试验方案与研究资料_共同.pdf' })
    s.onPick({ name: 'CT-101 晚期实体瘤 I 期_01 试验方案与研究资料_共同.pdf' }); await nextTick()
    assert.ok(!s.readyRows.some(f => f.storedName === '临床试验方案_KX301_V3.2.pdf'), 'an existing same-name document cannot be uploaded again')
    assert.equal(s.readyRows.filter(f => f.storedName === '共同.pdf').length, 0, 'two pending items cannot create duplicate names')
  } finally { original.name = originalName; project.children[index] = original; const duplicateIndex = project.children.findIndex(n => n.id === 'duplicate-folder-test'); if (duplicateIndex >= 0) project.children.splice(duplicateIndex, 1); app.unmount() }
  console.log('Batch upload binds each file to its confirmed destination object and path')
} finally { await server.close() }
