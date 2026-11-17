import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/document-management/DocumentFileManager.vue')
  const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/document', component: {} }] })
  await router.push('/workspace/1/document?view=files'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState
  const source = { id: 'test-file', name: '测试文件', nodeType: 'file' }
  const parent = { id: 'test-parent', name: '源目录', nodeType: 'folder', children: [source] }
  const target = { id: 'test-target', name: '目标目录', nodeType: 'folder', children: [] }
  s.library = [{ id: 'test-root', name: '项目', nodeType: 'folder', projectNo: s.projectNo, children: [parent, target] }, { id: 'other-root', name: '其他项目', nodeType: 'folder', projectNo: 'OTHER', children: [{ id: 'other-target', name: '其他目录', nodeType: 'folder', children: [] }] }]
  s.currentFolderId = 'test-parent'
  await nextTick()
  s.keyword = '源目录筛选'
  s.openFolder(s.library[0].children[1])
  assert.equal(s.keyword, '', 'another folder starts with its own filter')
  s.keyword = '目标目录筛选'
  s.openFolder(s.library[0].children[0])
  assert.equal(s.keyword, '源目录筛选', 'returning to a folder restores its filter')
  const folderRole = s.role
  s.role = '国家局监察员'
  assert.equal(s.keyword, '', 'another role starts with its own filter')
  s.role = folderRole
  assert.equal(s.keyword, '源目录筛选', 'returning to a role restores its filter')
  const warn = s.ElMessage.warning, success = s.ElMessage.success; s.ElMessage.warning = () => {}; s.ElMessage.success = () => {}
  s.openMove(s.library[0].children[0].children[0])
  assert.equal(s.moveVisible, true)
  assert.equal(s.moveTree[0].children.find(n => n.id === 'test-parent').disabled, true, 'current parent is not a valid target')
  assert.equal(s.moveTree[0].children.find(n => n.id === 'test-target').disabled, false, 'a unique folder in the same project is selectable')
  assert.equal(s.moveTree[1].disabled, true, 'another project is not selectable')
  assert.equal(s.moveTree[1].children[0].disabled, true, 'folders in another project are not selectable')
  s.library[0].children[1].name = '目标变更'
  s.confirmMove('test-target')
  assert.equal(s.library[0].children[0].children.length, 1, 'changed target cannot receive a stale move')
  s.library[0].children[1].name = '目标目录'
  const targetBeforeReplacement = s.library[0].children[1]
  s.library[0].children[1] = { ...targetBeforeReplacement }
  s.confirmMove('test-target')
  assert.equal(s.library[0].children[0].children.length, 1, 'a replacement target with the same ID cannot receive the file')
  s.library[0].children[1] = targetBeforeReplacement
  s.movingNode.name = '外部更新'
  s.confirmMove('test-target')
  assert.equal(s.library[0].children[0].children.length, 1, 'changed source must not move')
  s.openMove(s.library[0].children[0].children[0])
  const initialRole = s.role
  s.role = '国家局监察员'
  s.confirmMove('test-target')
  assert.equal(s.library[0].children[0].children.length, 1, 'changed role must not move')
  s.role = initialRole
  s.confirmMove('test-parent')
  assert.equal(s.library[0].children[0].children.length, 1, 'same-parent target is invalid')
  s.confirmMove('test-target')
  assert.equal(s.library[0].children[0].children.length, 0)
  assert.equal(s.library[0].children[1].children[0].name, '外部更新')
  s.currentFolderId = 'test-target'
  const moved = s.library[0].children[1].children[0]
  const confirm = s.ElMessageBox.confirm, prompt = s.ElMessageBox.prompt
  let release
  s.ElMessageBox.confirm = () => new Promise(resolve => { release = resolve })
  const deleting = s.removeNode(moved)
  moved.name = '确认期间变更'
  release()
  await deleting
  assert.equal(s.library[0].children[1].children.length, 1, 'changed file cannot be deleted after confirmation')
  s.ElMessageBox.prompt = () => new Promise(resolve => { release = resolve })
  const renaming = s.renameNode(moved)
  s.role = '国家局监察员'
  release({ value: '新名称' })
  await renaming
  assert.equal(moved.name, '确认期间变更', 'role change prevents a stale rename')
  s.role = initialRole
  s.role = '系统管理员'
  s.ElMessageBox.confirm = () => new Promise(resolve => { release = resolve })
  const archiving = s.archive(moved)
  moved.status = '确认期间更新'
  release()
  await archiving
  assert.notEqual(moved.archived, true, 'changed file cannot be archived after confirmation')
  s.ElMessageBox.confirm = async () => true
  await s.archive(moved)
  assert.equal(moved.archived, true)
  s.ElMessageBox.confirm = () => new Promise(resolve => { release = resolve })
  const unarchiving = s.unarchive(moved)
  s.role = '国家局监察员'
  release()
  await unarchiving
  assert.equal(moved.archived, true, 'role change prevents unarchive')
  s.role = '系统管理员'
  s.ElMessageBox.confirm = async () => true
  await s.unarchive(moved)
  assert.equal(moved.archived, false)
  s.ElMessageBox.confirm = async () => true
  await s.removeNode(moved)
  assert.equal(s.library[0].children[1].children.length, 0)
  s.role = initialRole
  s.ElMessageBox.confirm = confirm; s.ElMessageBox.prompt = prompt
  s.ElMessage.warning = warn
  s.ElMessage.success = success
  app.unmount()
  console.log('Document move rechecks source and target before changing the tree')
} finally { await server.close() }
