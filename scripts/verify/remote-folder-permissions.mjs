import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/remote-monitoring/RemoteMonitoringAccessPlatform.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { subjectRows } = await server.ssrLoadModule('/src/data/subjectManagement.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const roles = useRoleManagement(); roles.setRole('CRA')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
  await router.push('/workspace/1/remote?view=investigator'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warn = state.ElMessage.warning, success = state.ElMessage.success, prompt = state.ElMessageBox.prompt, confirm = state.ElMessageBox.confirm
  state.ElMessage.warning = () => {}; state.ElMessage.success = () => {}
  try {
    state.activeRole = 'CRC'; await nextTick()
    assert.equal(state.canEditInvestigator, true, 'CRA with edit permission and CRC simulation may maintain ISF')
    const node = state.selectedInvestigatorFolder
    assert.ok(node)
    const originalName = node.name
    const nodeBefore = JSON.stringify(node.children)
    const before = JSON.stringify(state.investigatorFolders)
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.canEditInvestigator, false, 'global read-only role cannot inherit simulated CRC edit rights')
    await state.addFolder(); assert.equal(JSON.stringify(state.investigatorFolders), before)
    const firstFile = nodes => { for (const item of nodes || []) { if (item.nodeType === 'file') return item; const found = firstFile(item.children); if (found) return found } return null }
    const file = firstFile(node.children), target = state.investigatorFolders[1]
    assert.ok(file && target)
    assert.equal(state.moveFile(file, '研究者文件', target), false, 'read-only role cannot move a file')
    assert.equal(JSON.stringify(state.investigatorFolders), before)
    roles.setRole('CRA'); await nextTick()
    let resolvePrompt
    state.ElMessageBox.prompt = () => new Promise(resolve => { resolvePrompt = resolve })
    const renaming = state.renameFolder(node)
    roles.setRole('科研处'); await nextTick(); resolvePrompt({ value: '不应保存的名称' }); await renaming
    assert.equal(JSON.stringify(state.investigatorFolders), before, 'role change while prompt is open cancels rename')
    roles.setRole('CRA'); await nextTick()
    let resolveConfirm
    state.ElMessageBox.confirm = () => new Promise(resolve => { resolveConfirm = resolve })
    const deleting = state.deleteFolder(node)
    state.activeRole = 'CRA'; await nextTick(); resolveConfirm(); await deleting
    assert.equal(JSON.stringify(state.investigatorFolders), before, 'simulated role change while confirming cancels deletion')
    state.activeRole = 'CRC'; await nextTick()
    const project = projectRows.find(row => String(row.id) === '1'), other = projectRows.find(row => String(row.id) !== '1'), otherNo = other.projectNo
    const adding = state.addFolder()
    try {
      other.projectNo = project.projectNo; await nextTick(); resolvePrompt({ value: '不应创建的目录' }); await adding
      assert.equal(JSON.stringify(node.children), nodeBefore, 'ambiguous project cancels the pending creation')
    } finally { other.projectNo = otherNo; await nextTick() }
    const context = state.folderContext(node)
    node.name += '（外部变化）'
    assert.equal(state.folderContextValid(context), false, 'changed tree invalidates an open operation')
    node.name = originalName
    const duplicateFolder = { ...node }
    state.investigatorFolders.push(duplicateFolder)
    try { assert.equal(state.folderContext(node), null, 'duplicate folder IDs cannot be mutated') }
    finally { state.investigatorFolders.pop() }
    const root = state.isfRoot, originalChildren = root.children
    root.children = undefined; await nextTick()
    state.ElMessageBox.prompt = async () => ({ value: '测试根目录' })
    try {
      await state.addFolder()
      assert.equal(root.children?.[0]?.name, '测试根目录', 'creation in an empty ISF updates the real root')
    } finally { root.children = originalChildren; await nextTick() }
    assert.equal(state.moveFile(file, '研究者文件', target), true, 'authorized role can still move a file')
    assert.ok(target.children.includes(file))
    await router.push('/workspace/1/remote?view=subject'); await nextTick()
    assert.equal(state.canEditSubject, true, 'authorized role may maintain the selected subject folder')
    const subjectBefore = JSON.stringify(state.subjectFolders), originalSubject = state.selectedSubject
    const secondSubject = state.accessibleSubjects.find(item => item.subject !== originalSubject)?.subject
    assert.ok(secondSubject)
    const subjectDeleting = state.deleteFolder(state.selectedSubjectFolder)
    state.chooseSubject(secondSubject); await nextTick(); resolveConfirm(); await subjectDeleting
    assert.equal(JSON.stringify(state.subjectFolders), subjectBefore, 'switching participant cancels a pending delete')
    state.chooseSubject(originalSubject); await nextTick()
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.canEditSubject, false)
    roles.setRole('CRA'); await nextTick()
    const subject = subjectRows.find(row => row.projectNo === 'CTMS-2026-001' && row.screenNo === state.selectedSubject)
    const duplicate = { ...subject, projectNo: 'other-project' }
    subjectRows.push(duplicate); await nextTick()
    try { assert.equal(state.folderWriteAllowed('subject'), false, 'ambiguous participant identity cannot be edited') }
    finally { subjectRows.splice(subjectRows.indexOf(duplicate), 1); await nextTick() }
  } finally {
    state.ElMessage.warning = warn; state.ElMessage.success = success; state.ElMessageBox.prompt = prompt; state.ElMessageBox.confirm = confirm
    roles.setRole('系统管理员'); app.unmount()
  }
  console.log('Remote folder edits require global and simulated permissions and reject stale confirmation contexts')
} finally { await server.close() }
