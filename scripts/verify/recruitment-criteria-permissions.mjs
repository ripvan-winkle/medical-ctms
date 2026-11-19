import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { initialCriteriaGroups } = await server.ssrLoadModule('/src/data/recruitmentManagement.js')
  const { ElMessageBox } = await server.ssrLoadModule('element-plus')
  const roles = useRoleManagement()
  roles.setRole('系统管理员')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/recruitment', component: {} }] })
  await router.push('/recruitment?view=criteria'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View, { standalone: true, scopeValid: true })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const originalWarning = state.ElMessage.warning
  const originalSuccess = state.ElMessage.success
  let temporaryRuleId, standaloneGroupId
  state.ElMessage.warning = () => {}
  state.ElMessage.success = () => {}
  try {
    assert.equal(state.canEdit, true)
    await state.openEdit('inc', 0); await nextTick()
    const original = JSON.stringify(state.rows.inc[0])
    state.editing.data.text = '未保存草稿'
    state.rows.inc.push({ ...state.rows.inc[0] })
    assert.equal(state.rowAllowed, false, 'duplicate rule identities cannot be edited')
    state.rows.inc.pop()
    assert.equal(state.rowAllowed, true, 'the original draft resumes after duplicate removal')
    const originalLow = state.activeGroup.criteria.scoreLow
    state.activeGroup.criteria.scoreLow = originalLow + 1
    assert.equal(state.rowAllowed, false, 'changed source group pauses rule editing')
    state.activeGroup.criteria.scoreLow = originalLow
    assert.equal(state.rowAllowed, true, 'restored source group resumes the draft')
    const editorUrl = router.currentRoute.value.fullPath
    const oldConfirm = ElMessageBox.confirm
    ElMessageBox.confirm = async () => { throw new Error('cancel') }
    try {
      await router.push('/recruitment?view=criteria'); await nextTick()
      assert.equal(router.currentRoute.value.fullPath, editorUrl, 'cancelled navigation keeps the editor route')
      assert.equal(state.editing.data.text, '未保存草稿', 'cancelled navigation preserves the draft')
    } finally { ElMessageBox.confirm = oldConfirm }
    ElMessageBox.confirm = async () => true
    const removeBlocker = router.beforeEach(() => false)
    try {
      await state.closeRow(); await nextTick()
      assert.equal(router.currentRoute.value.fullPath, editorUrl, 'another navigation guard may reject returning')
      assert.equal(state.rowDirty, true, 'rejected return keeps the draft protected')
    } finally { removeBlocker(); ElMessageBox.confirm = oldConfirm }
    const originalGroup = state.activeGroup
    const duplicate = { ...originalGroup }
    initialCriteriaGroups.push(duplicate)
    try {
      assert.equal(state.activeGroup, null, 'duplicate group identity is ambiguous')
      assert.equal(state.rowAllowed, false)
      state.saveRow()
      assert.equal(state.editing.data.text, '未保存草稿')
    } finally { initialCriteriaGroups.splice(initialCriteriaGroups.indexOf(duplicate), 1) }
    assert.equal(state.activeGroup, originalGroup, 'original group resumes when identity is unique')
    assert.equal(state.rowAllowed, true)
    assert.equal(JSON.stringify(state.rows.inc[0]), original)
    roles.setRole('科研处')
    assert.equal(state.allowed, true, '科研处可查看标准')
    assert.equal(state.canEdit, false)
    assert.equal(state.rowAllowed, false)
    state.saveRow()
    state.removeRow('inc', 0)
    assert.equal(JSON.stringify(state.rows.inc[0]), original, '只读角色不能保存或删除')
    assert.equal(state.editing.data.text, '未保存草稿')
    roles.setRole('系统管理员')
    assert.equal(state.rowAllowed, true)
    assert.equal(state.editing.data.text, '未保存草稿')
    state.editing.data.text = JSON.parse(original).text
    await state.closeRow(); await nextTick()
    assert.equal(router.currentRoute.value.query.detail, undefined, 'return closes the editor and retains the list')
    await router.push(editorUrl); await nextTick()
    assert.equal(state.editing.data.text, JSON.parse(original).text, 'direct editor route resolves the same rule')
    await state.closeRow(); await nextTick()
    await router.push('/recruitment?view=criteria&detail=recruitment-criteria-rule&criteriaGroup=missing&criteriaSide=inc&criteriaRule=initial-0'); await nextTick()
    assert.equal(state.rowAllowed, false, 'missing group does not resolve another rule')
    await state.closeRow(); await nextTick()
    state.openThreshold()
    state.thresholdForm.low = 45
    roles.setRole('科研处')
    assert.equal(state.thresholdAllowed, false)
    state.saveThreshold()
    assert.equal(state.thresholdForm.low, 45, '阈值草稿在失权时保留')
    roles.setRole('系统管理员')
    assert.equal(state.thresholdAllowed, true)
    state.markThreshold(); await state.closeThreshold()
    await state.openCreate('inc'); await nextTick()
    state.editing.data.text = '测试规则'
    state.editing.data.field = '年龄'
    state.saveRow(); await nextTick()
    assert.equal(state.rows.inc.at(-1).text, '测试规则', 'new rule is saved to the current group')
    temporaryRuleId = state.rows.inc.at(-1).__ruleId
    standaloneGroupId = state.activeGroup.id
    await state.openEdit('inc', state.rows.inc.length - 1); await nextTick()
    assert.equal(state.editing.data.text, '测试规则', 'session draft does not block opening its own rule')
    await state.closeRow(); await nextTick()
  } finally { state.ElMessage.warning = originalWarning; state.ElMessage.success = originalSuccess; roles.setRole('系统管理员'); app.unmount() }
  await router.push({ path: '/recruitment', query: { view: 'criteria', detail: 'recruitment-criteria-rule', criteriaGroup: standaloneGroupId, criteriaSide: 'inc', criteriaRule: temporaryRuleId } })
  const freshApp = renderer.createApp(View, { standalone: true, scopeValid: true })
  freshApp.config.warnHandler = () => {}; freshApp.provide(Symbol.for('v-scx'), {}); freshApp.use(router); freshApp.mount({ children: [] })
  try { assert.equal(freshApp._instance.setupState.rowAllowed, false, 'a prior session rule cannot resolve to a new session rule') } finally { freshApp.unmount() }
  const projectRouter = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/recruitment', component: {} }] })
  await projectRouter.push('/workspace/1/recruitment?view=criteria'); await projectRouter.isReady()
  const projectApp = renderer.createApp(View, { standalone: false, scopeValid: true, projectNo: 'CTMS-2026-001' })
  projectApp.config.warnHandler = () => {}; projectApp.provide(Symbol.for('v-scx'), {}); projectApp.use(projectRouter); projectApp.mount({ children: [] })
  const projectState = projectApp._instance.setupState
  const projectWarning = projectState.ElMessage.warning
  projectState.ElMessage.warning = () => {}
  let stableRuleId, stableRuleText
  try {
    assert.equal(projectState.thresholdAllowed, false, 'the guard is evaluated before the first click')
    const thresholdSource = projectState.activeGroup
    const sourceLow = thresholdSource.criteria.scoreLow
    projectState.openThreshold()
    assert.equal(projectState.thresholdVisible, true)
    assert.equal(projectState.thresholdAllowed, true, 'the first click invalidates the cached guard')
    assert.equal(projectState.thresholdForm.low, sourceLow)
    await projectState.closeThreshold()
    assert.equal(projectState.thresholdVisible, false)
    projectState.openThreshold()
    projectState.thresholdForm.low = sourceLow + 1
    projectApp._instance.props.scopeValid = false
    assert.equal(projectState.thresholdAllowed, false, 'losing the project scope hides the draft')
    projectState.saveThreshold()
    assert.equal(thresholdSource.criteria.scoreLow, sourceLow)
    projectApp._instance.props.scopeValid = true
    assert.equal(projectState.thresholdAllowed, true, 'returning to the original scope restores the draft')
    assert.equal(projectState.thresholdForm.low, sourceLow + 1)
    thresholdSource.criteria.scoreLow = sourceLow + 2
    try {
      assert.equal(projectState.thresholdAllowed, false, 'a changed group snapshot disables the draft')
      projectState.saveThreshold()
      assert.equal(thresholdSource.criteria.scoreLow, sourceLow + 2)
    } finally { thresholdSource.criteria.scoreLow = sourceLow }
    assert.equal(projectState.thresholdAllowed, true)
    assert.equal(projectState.thresholdForm.low, sourceLow + 1)
    projectState.thresholdForm.low = sourceLow
    await projectState.closeThreshold()
    assert.equal(projectState.thresholdVisible, false)
    stableRuleId = projectState.rows.inc[1].__ruleId
    stableRuleText = projectState.rows.inc[1].text
    await projectState.openEdit('inc', 0); await nextTick()
    projectState.editing.data.text = '项目规则草稿'
    projectApp._instance.props.scopeValid = false
    assert.equal(projectState.rowAllowed, false, 'project scope loss pauses editing')
    assert.equal(projectState.editing.data.text, '项目规则草稿')
    projectApp._instance.props.scopeValid = true
    assert.equal(projectState.rowAllowed, true, 'restored project scope reopens the same draft')
    assert.equal(projectState.editing.data.text, '项目规则草稿')
  } finally { projectState.ElMessage.warning = projectWarning; projectApp.unmount() }
  const group = initialCriteriaGroups.find(item => item.id === 'CRG-20260901-001')
  const originalCriteria = { ...group.criteria }
  await projectRouter.push({ path: '/workspace/1/recruitment', query: { view: 'criteria', detail: 'recruitment-criteria-rule', criteriaGroup: group.id, criteriaSide: 'inc', criteriaRule: stableRuleId } })
  try {
    group.criteria.ageMin = null; group.criteria.ageMax = null
    const reordered = renderer.createApp(View, { standalone: false, scopeValid: true, projectNo: 'CTMS-2026-001' })
    reordered.config.warnHandler = () => {}; reordered.provide(Symbol.for('v-scx'), {}); reordered.use(projectRouter); reordered.mount({ children: [] })
    try {
      assert.equal(reordered._instance.setupState.editing.data.text, stableRuleText, 'a shifted source row resolves by content rather than index')
    } finally { reordered.unmount() }
    group.criteria.icd10 = 'D'
    const changed = renderer.createApp(View, { standalone: false, scopeValid: true, projectNo: 'CTMS-2026-001' })
    changed.config.warnHandler = () => {}; changed.provide(Symbol.for('v-scx'), {}); changed.use(projectRouter); changed.mount({ children: [] })
    try {
      assert.equal(changed._instance.setupState.rowAllowed, false, 'a changed source cannot silently resolve an old link')
    } finally { changed.unmount() }
  } finally { Object.assign(group.criteria, originalCriteria) }
  console.log('Criteria permissions, duplicate group IDs and project scope loss preserve the original draft')
} finally { await server.close() }
