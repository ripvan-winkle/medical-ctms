import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Detail } = await server.ssrLoadModule('/src/components/remote-monitoring/dialogs/RemoteVisitDetailDrawer.vue')
  const { remoteVisits, accessApplications } = await server.ssrLoadModule('/src/data/remoteMonitoring.js')
  const visit = structuredClone(remoteVisits[0])
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/remote', component: {} }] })
  await router.push({ path: '/workspace/1/remote', query: { detail: 'remote-visit', record: visit.visitNo, tab: 'report' } }); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  let updates = 0, allowSave = true
  const logs = []
  const app = renderer.createApp(Detail, { visit, activeRole: 'CRA', globalRole: '科研处', editable: false, applications: accessApplications, onUpdateVisit: (_, done) => { updates++; done(allowSave) }, onAddAccessLog: item => logs.push(item) })
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState
  const warn = state.ElMessage.warning, success = state.ElMessage.success
  state.ElMessage.warning = () => {}; state.ElMessage.success = () => {}
  try {
    const before = JSON.stringify(state.working)
    state.startVisit(); state.advanceFinding(state.working.findings[0]); state.buildReport(true)
    assert.equal(state.saveReport(), false)
    let reviewed = true; state.finishScope(result => { reviewed = result })
    assert.equal(reviewed, false); assert.equal(updates, 0); assert.equal(JSON.stringify(state.working), before, 'read-only handlers cannot mutate the visit')
    await state.openScope(state.working.scopes[0]); await nextTick()
    assert.equal(router.currentRoute.value.query.mode, 'secure-review', 'read-only role can still open authorized review')
    assert.equal(updates, 0); assert.equal(JSON.stringify(state.working), before, 'viewing does not advance the visit')
    await router.push({ query: { detail: 'remote-visit', record: visit.visitNo, tab: 'report' } }); await nextTick()
    app._instance.props.globalRole = '系统管理员'; app._instance.props.editable = true; await nextTick()
    assert.equal(state.reportEditable, true)
    state.report.summary += '\n临时报告草稿'
    assert.equal(state.reportDirty, true)
    app._instance.props.globalRole = 'CRA'; await nextTick()
    assert.equal(state.reportEditable, false); assert.equal(state.reportDraftVisible, false)
    assert.equal(state.saveReport(), false); assert.equal(updates, 0)
    app._instance.props.globalRole = '系统管理员'; await nextTick()
    assert.equal(state.reportEditable, true); assert.match(state.report.summary, /临时报告草稿/)
    assert.equal(state.saveReport(), true); assert.equal(updates, 1, 'original editor can save the retained draft')
    assert.equal(logs.at(-1).action, '保存报告草稿')
    const count = logs.length
    allowSave = false
    state.advanceFinding(state.working.findings[0])
    assert.equal(logs.length, count, 'failed updates do not create success records')
    allowSave = true
    state.advanceFinding(state.working.findings[0])
    assert.equal(logs.at(-1).action, '推进发现项')
    assert.match(logs.at(-1).target, /→/)
    await state.submitReport()
    assert.equal(state.working.reportStatus, '审核中')
    assert.equal(state.working.status, '报告审核')
    assert.equal(logs.at(-1).action, '提交报告审核')
    assert.equal(logs.filter(item => item.action === '保存报告草稿').length, 1, 'submission does not duplicate a draft-save record')
    await router.push({ query: { detail: 'remote-visit', record: visit.visitNo, mode: 'finding-new' } }); await nextTick()
    assert.equal(state.findingAllowed, true)
    app._instance.props.globalRole = 'CRA'; await nextTick()
    assert.equal(state.findingAllowed, false, 'another editor cannot inherit the finding draft')
    app._instance.props.globalRole = '系统管理员'; await nextTick()
    assert.equal(state.findingAllowed, true, 'finding draft resumes for its original editor')
    const findingCount = state.working.findings.length
    state.addFinding({ category: '知情同意', severity: 'Minor', description: '模拟问题', action: '补充记录', subject: '-', owner: '赵某', due: '2026-09-08' })
    assert.equal(state.working.findings.length, findingCount + 1)
    assert.equal(logs.at(-1).action, '创建发现项')
    assert.equal(logs.at(-1).target, state.working.findings.at(-1).no)
    await nextTick()
    state.approveAndClose()
    assert.equal(state.working.reportStatus, '已批准')
    assert.equal(state.working.status, '已完成')
    assert.equal(logs.at(-1).action, '批准并关闭访视')
  } finally { state.ElMessage.warning = warn; state.ElMessage.success = success; app.unmount() }
  console.log('Remote visit read-only roles cannot mutate; authorized review and role-bound report drafts remain available')
} finally { await server.close() }
