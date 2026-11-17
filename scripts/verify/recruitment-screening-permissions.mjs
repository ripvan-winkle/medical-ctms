import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/recruitment-management/views/RecruitmentScreeningView.vue')
  const { candidates } = await server.ssrLoadModule('/src/composables/useRecruitmentCandidates.js')
  const { role } = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  candidates.value.push({ candidateNo: 'REC-DATE-TEST', patientId: 'DATE-TEST', projectNo: '', status: '待审核', addedAt: '2099-12-31 12:00' })
  role.value = '科研处'
  const before = JSON.stringify(candidates.value)
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/recruitment', component: {} }] })
  await router.push('/recruitment?view=screening'); await router.isReady()
  const app = renderer.createApp(View, { projectNo: '', standalone: true, scopeValid: true })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  try {
    await nextTick()
    assert.equal(state.screeningEditable, false)
    assert.equal(state.dateRange[1], '2099-12-31', 'the default range includes dates from existing scoped candidates')
    assert.equal(JSON.stringify(candidates.value), before, 'opening a read-only workbench must not create candidates')
    const example = state.patients[0]
    const group = state.activeGroup, originalLow = group.criteria.scoreLow
    group.criteria.scoreLow = 79
    await nextTick()
    assert.ok(state.verdictMap[example.patientId].pendingCount > 0)
    assert.equal(state.isBelowRange(example), false, 'missing evidence must remain in the workbench even below threshold')
    assert.equal(state.isAutoExcluded(example), false, 'missing evidence must not trigger automatic exclusion')
    assert.equal(state.isAutoRecommended(example), false, 'missing evidence must not trigger automatic recommendation')
    group.criteria.scoreLow = originalLow
    example.medicationsRecorded = true; example.priorTumor = false
    await nextTick()
    assert.ok(state.queueBase.some(p => state.isAutoRecommended(p)), 'read-only users can see a fully evidenced patient who has not actually been auto-recommended')
    group.criteria.scoreLow = null
    await nextTick()
    assert.equal(state.threshold.valid, false)
    assert.equal(state.isAutoRecommended(example), false, 'missing thresholds must pause automatic recommendation')
    assert.equal(state.isAutoExcluded(example), false, 'missing thresholds must pause automatic exclusion')
    group.criteria.scoreLow = originalLow
    delete example.medicationsRecorded; delete example.priorTumor
    await nextTick()
    assert.deepEqual(state.applyThresholdDisposition(), { excluded: 0, pushed: 0 })
    const beforePatients = JSON.stringify(state.patients)
    state.transferEnroll(); state.revokeTransfer(state.current)
    state.confirmRow(state.verdict?.rows?.[0], 'ok')
    assert.equal(JSON.stringify(state.patients), beforePatients, 'read-only role cannot change patient disposition')
    assert.equal(JSON.stringify(candidates.value), before)
    role.value = '系统管理员'; await nextTick()
    assert.equal(state.screeningEditable, true)
  } finally { role.value = '系统管理员'; app.unmount(); candidates.value.splice(candidates.value.findIndex(c => c.candidateNo === 'REC-DATE-TEST'), 1) }
  console.log('Read-only screening does not perform automatic or manual disposition')
} finally { await server.close() }
