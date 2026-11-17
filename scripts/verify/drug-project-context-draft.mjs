import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/DrugManagementView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] })
  await router.push('/workspace/1/drug?view=inventory'); await router.isReady()
  const app = renderer.createApp(View)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  assert.equal(state.validProject, true)
  const project = projectRows.find(row => String(row.id) === '1')
  const projectNo = project.projectNo
  const duplicate = { ...project, id: 'draft-test-duplicate' }
  projectRows.push(duplicate)
  try {
    await nextTick()
    assert.equal(state.validProject, false)
    assert.equal(state.hasOpenedProject, true, 'an invalidated workspace remains mounted')
    projectRows.splice(projectRows.indexOf(duplicate), 1)
    await nextTick()
    assert.equal(state.validProject, true, 'restoring a unique project reopens the workspace')
    project.projectNo = ''
    await nextTick()
    assert.equal(state.validProject, false)
    assert.equal(state.retainedProjectNo, projectNo, 'a cleared project number does not erase the editor scope')
    project.projectNo = projectNo
    await nextTick()
    assert.equal(state.validProject, true)
    const index = projectRows.indexOf(project)
    projectRows.splice(index, 1)
    await nextTick()
    assert.equal(state.validProject, false)
    assert.equal(state.retainedProjectNo, projectNo, 'a removed project does not erase the editor scope')
    projectRows.splice(index, 0, project)
    await nextTick()
    assert.equal(state.validProject, true)
    await router.push('/workspace/1/drug?view=inventory&detail=drug-issue&record=1')
    project.projectNo = 'TEMP-OTHER-NUMBER'
    await nextTick()
    assert.equal(state.validProject, false, 'a different valid number cannot silently replace an open editor context')
    assert.equal(state.retainedProjectNo, projectNo)
    project.projectNo = projectNo
    await nextTick()
    assert.equal(state.validProject, true)
  } finally {
    project.projectNo = projectNo
    if (!projectRows.includes(project)) projectRows.push(project)
    const index = projectRows.indexOf(duplicate)
    if (index !== -1) projectRows.splice(index, 1)
    app.unmount()
  }
  const { default: Inventory } = await server.ssrLoadModule('/src/components/drug-management/views/DrugInventoryView.vue')
  const { drugInventoryRows } = await server.ssrLoadModule('/src/data/drugManagement.js')
  const inventory = renderer.createApp(Inventory, { projectValid: false, retainedProjectNo: projectNo })
  inventory.config.warnHandler = () => {}; inventory.provide(Symbol.for('v-scx'), {}); inventory.use(router); inventory.mount({ children: [] })
  const inventoryState = inventory._instance.setupState
  const batch = drugInventoryRows[0]
  const snapshot = JSON.stringify(batch)
  assert.equal(inventoryState.editorProjectNo, projectNo)
  const warning = inventoryState.ElMessage.warning
  inventoryState.ElMessage.warning = () => {}
  try {
    inventoryState.applyOp('isolate', { batchId: batch.id, qty: 1, reason: '测试' })
    assert.equal(JSON.stringify(batch), snapshot, 'invalid project context cannot mutate stock')
  } finally {
    inventoryState.ElMessage.warning = warning
    inventory.unmount()
  }
  const { default: Issue } = await server.ssrLoadModule('/src/components/drug-management/dialogs/DrugIssueDialog.vue')
  const saves = []
  const issue = renderer.createApp(Issue, { modelValue: true, drug: batch, projectNo, available: false, onSave: payload => saves.push(payload) })
  issue.config.warnHandler = () => {}; issue.provide(Symbol.for('v-scx'), {}); issue.use(router); issue.mount({ children: [] })
  const issueState = issue._instance.setupState
  issueState.form.prescriptionNo = 'draft stays'
  const issueWarning = issueState.ElMessage.warning
  issueState.ElMessage.warning = () => {}
  try {
    assert.equal(issueState.contextAllowed, false)
    issueState.save()
    assert.equal(saves.length, 0, 'unavailable editor cannot emit a save')
    assert.equal(issueState.form.prescriptionNo, 'draft stays')
  } finally {
    issueState.ElMessage.warning = issueWarning
    issue.unmount()
  }
  const hospitalIssue = renderer.createApp(Issue, { modelValue: true, drug: batch, projectNo: null })
  hospitalIssue.config.warnHandler = () => {}; hospitalIssue.provide(Symbol.for('v-scx'), {}); hospitalIssue.use(router); hospitalIssue.mount({ children: [] })
  const hospitalState = hospitalIssue._instance.setupState
  const otherBatch = { ...batch, id: 'draft-other-batch', projectNo: 'CTMS-2026-003' }
  const sameProjectBatch = { ...batch, id: 'draft-same-project-batch' }
  drugInventoryRows.push(otherBatch)
  drugInventoryRows.push(sameProjectBatch)
  try {
    await nextTick()
    assert(hospitalState.visitOptions.some(option => option.value === 'C2D1'), 'hospital issue uses the selected batch project visits')
    hospitalState.form.screenNo = 'S001-018'
    hospitalState.form.visit = 'C2D1'
    hospitalState.form.remark = '保留备注'
    hospitalState.pickedKey = sameProjectBatch.id
    await nextTick()
    assert.equal(hospitalState.form.screenNo, 'S001-018', 'changing batches within a project preserves the participant')
    assert.equal(hospitalState.form.visit, 'C2D1', 'changing batches within a project preserves the visit')
    hospitalState.pickedKey = otherBatch.id
    await nextTick()
    assert.equal(hospitalState.form.screenNo, '', 'changing project clears the previous participant')
    assert.equal(hospitalState.form.visit, '', 'changing project clears the previous visit even when names overlap')
    assert.equal(hospitalState.form.remark, '保留备注', 'other draft fields remain available')
    assert(hospitalState.drugOptions.find(option => option.value === otherBatch.id).label.includes(otherBatch.projectNo), 'batch options identify the project')
    assert(hospitalState.visitOptions.some(option => option.value === '计划外访视-出血评估'), 'switching batch updates visit options to its project')
    assert(!hospitalState.visitOptions.some(option => option.value === 'C2D1'), 'visits from the previous project are excluded')
  } finally {
    drugInventoryRows.splice(drugInventoryRows.indexOf(otherBatch), 1)
    drugInventoryRows.splice(drugInventoryRows.indexOf(sameProjectBatch), 1)
    hospitalIssue.unmount()
  }
  await router.push('/workspace/1/drug?view=dispense&detail=drug-issue&record=1')
  const { default: Flow } = await server.ssrLoadModule('/src/components/drug-management/views/DrugFlowView.vue')
  const { default: Warning } = await server.ssrLoadModule('/src/components/drug-management/views/DrugWarningView.vue')
  const mount = (component, props) => {
    const instance = renderer.createApp(component, props)
    instance.config.warnHandler = () => {}; instance.provide(Symbol.for('v-scx'), {}); instance.use(router); instance.mount({ children: [] })
    return instance
  }
  const { drugReturnRows } = await server.ssrLoadModule('/src/data/drugManagement.js')
  const testReturn = { id: 'test-return-search', projectNo, batch: 'TEST-BATCH', referenceNo: 'TEST-RETURN-1', reason: '测试原因', qty: 1 }
  drugReturnRows.unshift(testReturn)
  const returnView = mount(Flow, { flowKey: 'return', projectNo, projectValid: true })
  try {
    const state = returnView._instance.setupState
    state.keyword = 'TEST-RETURN-1'
    await nextTick()
    assert.equal(state.filtered.length, 1, 'return records can be found by reference number')
    assert.equal(state.filtered[0].id, testReturn.id)
    state.keyword = '测试原因'
    await nextTick()
    assert.equal(state.filtered[0].id, testReturn.id, 'return records can be found by reason')
  } finally {
    returnView.unmount()
    drugReturnRows.splice(drugReturnRows.indexOf(testReturn), 1)
  }
  const alternateBatch = { ...batch, id: 'draft-alternate-batch', codes: [{ code: 'ALT-CODE', status: '在库' }] }
  drugInventoryRows.push(alternateBatch)
  for (const name of ['DrugIsolateDialog', 'DrugReturnDialog', 'DrugIssueDialog']) {
    const { default: Dialog } = await server.ssrLoadModule(`/src/components/drug-management/dialogs/${name}.vue`)
    const dialog = mount(Dialog, { modelValue: true, drug: batch, projectNo, available: true })
    try {
      await nextTick()
      assert.deepEqual([...dialog._instance.setupState.selectedCodes], batch.codes.filter(code => code.status === '在库').slice(0, 1).map(code => code.code), `${name} previews the initial automatic code`)
      const state = dialog._instance.setupState
      if (name !== 'DrugIssueDialog') {
        const messages = [], oldWarning = state.ElMessage.warning
        state.ElMessage.warning = value => messages.push(value)
        try {
          state.form.qty = 0
          state.save()
          assert.match(messages.at(-1), /正整数/, `${name} explains an invalid quantity`)
          state.form.qty = 1
          state.save()
          assert.match(messages.at(-1), /原因/, `${name} explains missing required fields`)
          assert(state.drugOptions.find(option => option.value === batch.id).label.includes(batch.projectNo), `${name} labels the batch project`)
        } finally { state.ElMessage.warning = oldWarning }
      }
      state.pickedKey = alternateBatch.id
      await nextTick()
      assert.deepEqual([...state.selectedCodes], ['ALT-CODE'], `${name} updates the automatic preview when the batch changes`)
      state.codeMode = 'manual'
      state.selectedCodes = ['ALT-CODE']
      state.pickedKey = batch.id
      await nextTick()
      assert.deepEqual([...state.selectedCodes], [], `${name} clears manual codes from the previous batch`)
    } finally { dialog.unmount() }
  }
  drugInventoryRows.splice(drugInventoryRows.indexOf(alternateBatch), 1)
  const { default: Recover } = await server.ssrLoadModule('/src/components/drug-management/dialogs/DrugRecoverDialog.vue')
  const recoverBatch = { ...batch, id: 'draft-recovery-batch', codes: [
    { code: 'TEST-A', status: '已发放', dispensedTo: 'subject-a' },
    { code: 'TEST-B', status: '已发放', dispensedTo: 'subject-b' }
  ] }
  drugInventoryRows.push(recoverBatch)
  const recover = mount(Recover, { modelValue: true, drug: recoverBatch, projectNo, available: true })
  try {
    const state = recover._instance.setupState
    state.form.drugQty = 1
    await nextTick()
    assert.deepEqual([...state.recoverableCodes], [], 'no subject exposes no recovery codes')
    state.form.screenNo = 'subject-a'
    await nextTick()
    assert.deepEqual([...state.selectedCodes], ['TEST-A'])
    state.form.screenNo = 'subject-b'
    await nextTick()
    assert.deepEqual([...state.selectedCodes], ['TEST-B'], 'automatic preview follows the selected subject')
    state.codeMode = 'manual'
    state.selectedCodes = ['TEST-B']
    state.form.screenNo = 'subject-a'
    await nextTick()
    assert.deepEqual([...state.selectedCodes], [], 'manual codes are cleared when the subject changes')
    state.codeMode = 'auto'
    await nextTick()
    state.form.exempt = true
    await nextTick()
    assert.deepEqual([...state.selectedCodes], [])
    state.form.exempt = false
    await nextTick()
    assert.deepEqual([...state.selectedCodes], ['TEST-A'], 'automatic preview resumes after exemption is cleared')
  } finally {
    recover.unmount()
  }
  const otherRecoverBatch = { ...recoverBatch, id: 'other-recovery-project', projectNo: 'CTMS-2026-003' }
  drugInventoryRows.push(otherRecoverBatch)
  const hospitalRecover = mount(Recover, { modelValue: true, drug: recoverBatch, projectNo: null, available: true })
  try {
    const state = hospitalRecover._instance.setupState
    await nextTick()
    state.form.screenNo = 'subject-a'; state.form.remark = '保留备注'
    state.pickedKey = otherRecoverBatch.id
    await nextTick()
    assert.equal(state.form.screenNo, '', 'cross-project recovery clears the previous participant')
    assert.equal(state.form.remark, '保留备注', 'cross-project recovery retains the remaining draft')
    assert(state.drugOptions.find(option => option.value === otherRecoverBatch.id).label.includes(otherRecoverBatch.projectNo))
  } finally {
    hospitalRecover.unmount()
    drugInventoryRows.splice(drugInventoryRows.indexOf(otherRecoverBatch), 1)
    drugInventoryRows.splice(drugInventoryRows.indexOf(recoverBatch), 1)
  }
  await router.push('/workspace/1/drug?view=dispense&detail=drug-issue&record=1')
  project.projectNo = ''
  const flow = mount(Flow, { flowKey: 'dispense', projectValid: false, retainedProjectNo: projectNo })
  const warningView = mount(Warning, { projectValid: false, retainedProjectNo: projectNo })
  try {
    assert.equal(flow._instance.setupState.issueBatch, batch, 'flow editor retains its original batch')
    assert.equal(warningView._instance.setupState.isolateBatch, batch, 'warning editor retains its original batch')
    assert.equal(warningView._instance.setupState.disposeAccess, false)
    const flowState = flow._instance.setupState
    const flowWarning = flowState.ElMessage.warning
    flowState.ElMessage.warning = () => {}
    try {
      flowState.onSave({ batchId: batch.id, qty: 1 })
      assert.equal(JSON.stringify(batch), snapshot, 'invalid flow context cannot mutate stock')
    } finally { flowState.ElMessage.warning = flowWarning }
  } finally {
    flow.unmount(); warningView.unmount(); project.projectNo = projectNo
  }
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement()
  roles.setRole('系统管理员')
  for (const [component, url, action] of [
    [Inventory, '/workspace/1/drug?view=inventory&detail=drug-isolate&record=1', 'inventory'],
    [Flow, '/workspace/1/drug?view=isolate&detail=drug-isolate&record=1', 'flow'],
    [Warning, '/workspace/1/drug?view=warning&detail=drug-isolate&record=1', 'warning']
  ]) {
    await router.push(url)
    const view = mount(component, { projectValid: true, retainedProjectNo: projectNo, ...(action === 'flow' ? { flowKey: 'isolate' } : {}) })
    const state = view._instance.setupState
    const allowed = () => action === 'warning' ? state.disposeAllowed : state.operationAllowed
    const originalWarning = state.ElMessage.warning
    state.ElMessage.warning = () => {}
    try {
      assert.equal(allowed(), true)
      roles.setRole('国家局监察员')
      assert.equal(allowed(), false)
      if (action === 'inventory') state.applyOp('isolate', { batchId: batch.id, qty: 1, reason: '测试' })
      else if (action === 'flow') state.onSave({ batchId: batch.id, qty: 1, reason: '测试' })
      else state.handleIsolateSave({ batchId: batch.id, qty: 1, reason: '测试' })
      assert.equal(JSON.stringify(batch), snapshot, `${action} cannot mutate after losing permission`)
      roles.setRole('系统管理员')
      assert.equal(allowed(), true, `${action} restores original editor context`)
      {
        const context = action === 'warning' ? state.disposeContext : state.operationContext
        const currentContext = () => action === 'warning' ? state.disposeContext : state.operationContext
        const duplicateBatch = { ...batch }
        drugInventoryRows.push(duplicateBatch)
        await nextTick()
        assert.equal(allowed(), false, `${action}: ambiguous batch pauses the operation`)
        assert.equal(currentContext(), context, 'ambiguous batch retains the mounted editor context')
        drugInventoryRows.splice(drugInventoryRows.indexOf(duplicateBatch), 1)
        await nextTick()
        assert.equal(allowed(), true, 'removing the duplicate restores the operation')
        const index = drugInventoryRows.indexOf(batch)
        drugInventoryRows.splice(index, 1, { ...batch })
        await nextTick()
        assert.equal(allowed(), false, 'a replacement record cannot take over an existing editor')
        assert.equal(currentContext(), context)
        drugInventoryRows.splice(index, 1, batch)
        await nextTick()
        assert.equal(allowed(), true, 'restoring the original record restores the operation')
      }
    } finally {
      state.ElMessage.warning = originalWarning
      roles.setRole('系统管理员')
      view.unmount()
    }
  }
  console.log('Drug editors retain their project scope and reject writes while the project is invalid')
} finally { await server.close() }
