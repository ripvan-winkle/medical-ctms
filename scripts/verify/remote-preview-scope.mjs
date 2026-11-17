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
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const { medicalRecords } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const { subjectRows } = await server.ssrLoadModule('/src/data/subjectManagement.js')
  const roles = useRoleManagement(); roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
  await router.push('/workspace/1/remote?view=medical'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warn = state.ElMessage.warning; state.ElMessage.warning = () => {}
  const project = projectRows.find(row => String(row.id) === '1'), other = projectRows.find(row => String(row.id) !== '1'), otherNo = other.projectNo
  try {
    const record = state.medicalRows[0]
    assert.ok(record); state.openMedicalRecord(record)
    assert.equal(state.previewVisible, true, 'authorized medical record opens')
    roles.setRole('科研处'); await nextTick()
    assert.equal(state.previewVisible, false, 'global role change closes the previous preview')
    roles.setRole('系统管理员'); await nextTick()
    state.openMedicalRecord(record); assert.equal(state.previewVisible, true)
    state.medicalKeyword = '不存在的病历'; await nextTick()
    assert.equal(state.previewVisible, false, 'record leaving the current result set closes the preview')
    state.medicalKeyword = ''; await nextTick()
    const duplicate = { ...record }; medicalRecords.push(duplicate)
    try { assert.equal(state.medicalRecordAllowed(record), false, 'duplicate medical record IDs cannot be viewed') }
    finally { medicalRecords.splice(medicalRecords.indexOf(duplicate), 1) }
    state.openMedicalRecord(record); assert.equal(state.previewVisible, true)
    other.projectNo = project.projectNo; await nextTick()
    assert.equal(state.previewVisible, false, 'ambiguous project closes medical preview')
    assert.equal(state.activeAuthorization, null, 'ambiguous project cannot retain authorization')
    assert.equal(state.applicationRows.length, 0); assert.equal(state.visibleLogs.length, 0)
    assert.ok(state.stats.every(item => item.value === 0), 'ambiguous project does not show cross-project metrics')
    const logCount = state.logs.length
    assert.equal(state.ensureRemoteAccess('脱敏病历'), false)
    state.appendLog({ action: '查看', objectType: '测试', target: '测试' })
    assert.equal(state.logs.length, logCount, 'ambiguous project cannot receive an attributed audit entry')
    other.projectNo = otherNo; await nextTick()
    const validCount = state.stats[0].value
    state.applications.push({ ...state.applications[0], id: 'other-test', projectNo: 'OTHER-PROJECT' }); await nextTick()
    assert.equal(state.stats[0].value, validCount, 'valid authorization count is project-scoped')
    state.applications.pop(); await nextTick()
    await router.push('/workspace/1/remote?view=subject'); await nextTick()
    const file = state.subjectFileRows[0]
    assert.ok(file && state.fileViewAllowed(file, '试验参与者文件'))
    state.openFilePreview(file, '试验参与者文件'); assert.equal(state.filePreviewVisible, true)
    assert.equal(state.filePreviewSubject, state.selectedSubject, 'preview identifies the participant selected when opened')
    assert.equal(state.filePreviewProject, state.workspaceProjectNo, 'preview identifies the project selected when opened')
    const nextSubject = state.accessibleSubjects.find(item => item.subject !== state.selectedSubject)?.subject
    assert.ok(nextSubject); state.chooseSubject(nextSubject); await nextTick()
    assert.equal(state.filePreviewVisible, false, 'changing participant closes the previous participant’s preview')
    state.chooseSubject(record.subject); await nextTick()
    const historyFile = state.subjectFileRows[0]
    assert.ok(historyFile); state.openHistory(historyFile)
    assert.equal(state.historyVisible, true)
    state.chooseSubject(nextSubject); await nextTick()
    assert.equal(state.historyVisible, false, 'changing participant closes the previous file history')
    state.chooseSubject(record.subject); await nextTick()
    const currentFile = state.subjectFileRows[0], folder = state.selectedSubjectFolder
    state.openFilePreview(currentFile, '试验参与者文件'); assert.equal(state.filePreviewVisible, true)
    const index = folder.children.indexOf(currentFile)
    folder.children.splice(index, 1); await nextTick()
    try { assert.equal(state.filePreviewVisible, false, 'removing the file closes its stale preview') }
    finally { folder.children.splice(index, 0, currentFile) }
    state.openFilePreview(currentFile, '试验参与者文件'); assert.equal(state.filePreviewVisible, true)
    const duplicateFile = { ...currentFile }; folder.children.push(duplicateFile); await nextTick()
    try { assert.equal(state.filePreviewVisible, false, 'duplicate file identity closes the preview') }
    finally { folder.children.pop() }
    const subjectRow = subjectRows.find(row => row.screenNo === state.selectedSubject)
    const duplicateSubject = { ...subjectRow, projectNo: 'OTHER-PROJECT' }; subjectRows.push(duplicateSubject)
    try { assert.equal(state.fileViewAllowed(currentFile, '试验参与者文件'), false, 'ambiguous participant cannot open a file') }
    finally { subjectRows.splice(subjectRows.indexOf(duplicateSubject), 1) }
    roles.setRole('科研处'); state.activeRole = 'CRC'; await nextTick()
    assert.equal(state.fileViewAllowed(currentFile, '试验参与者文件'), true, 'read-only role retains authorized file preview')
    assert.equal(state.canEditSubject, false)
  } finally { other.projectNo = otherNo; state.ElMessage.warning = warn; roles.setRole('系统管理员'); app.unmount() }
  console.log('Remote previews require unique scoped objects and close when their access context changes')
} finally { await server.close() }
