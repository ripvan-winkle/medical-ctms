import assert from 'node:assert/strict'
import { subjectLifecycleStage, subjectLifecycleStats, subjectCenterQuality } from '../../src/utils/subjectFunnelStats.js'
import { createServer } from 'vite'
import { createRenderer, createSSRApp, h, nextTick } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

const participants = [
  { status: '筛选失败', centerId: 'A' },
  { status: '退出', icfDate: '2026-01-01', randomNo: '1', centerId: 'A' },
  { status: '结束', icfDate: '2026-01-01', randomNo: '2', centerId: 'B' },
  { status: '给药中', icfDate: '2026-01-01', randomNo: '3', centerId: 'B' },
  { status: '随访', icfDate: '2026-01-01', randomNo: '4', centerId: 'unknown' },
  { status: '筛选中' }
]
assert.equal(subjectLifecycleStage(participants[0]), '筛选失败')
assert.equal(subjectLifecycleStage(participants[1]), '退出')
assert.equal(subjectLifecycleStage(participants[3]), '给药治疗')
assert.equal(subjectLifecycleStage(participants[4]), '随访')
const stages = subjectLifecycleStats(participants)
assert.equal(stages.reduce((sum, row) => sum + row.count, 0), participants.length)
assert.equal(stages.find(row => row.name === '筛选失败').count, 1)
const centers = subjectCenterQuality(participants, [{ id: 'A', centerName: '中心甲' }, { id: 'B', centerName: '中心乙' }])
assert.equal(centers.find(row => row.centerId === 'A').centerName, '中心甲')
assert.equal(centers.find(row => row.centerId === 'unknown').centerName, '未知中心（unknown）')
assert.equal(centers.find(row => row.centerId === '').centerName, '未登记中心')
assert.equal(subjectCenterQuality(participants, [{ id: 'A', centerName: '甲' }, { id: 'A', centerName: '乙' }]).find(row => row.centerId === 'A').centerName, '未知中心（A）')

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/SubjectManagementView.vue')
  const { default: Funnel } = await server.ssrLoadModule('/src/components/subject-management/views/SubjectFunnelView.vue')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  async function render() {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
    await router.push('/workspace/1/subject?view=funnel'); await router.isReady()
    const app = createSSRApp(View)
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    return renderToString(app)
  }
  assert.doesNotMatch(await render(), /无法安全访问试验参与者数据/)
  const duplicate = { ...projectRows.find(row => String(row.id) === '1'), id: 'duplicate-subject-scope' }
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/subject', component: {} }] })
  await router.push('/workspace/1/subject?view=funnel'); await router.isReady()
  const instance = renderer.createApp(Funnel)
  instance.config.warnHandler = () => {}; instance.provide(Symbol.for('v-scx'), {}); instance.use(router); instance.mount({ children: [] })
  assert.ok(instance._instance.setupState.projectSubjects.length > 0)
  projectRows.push(duplicate)
  try {
    await nextTick()
    assert.equal(instance._instance.setupState.projectSubjects.length, 0, 'ambiguous project does not expose participant rows')
    const invalid = await render()
    assert.match(invalid, /无法安全访问试验参与者数据/)
    assert.doesNotMatch(invalid, /S001-018/)
  } finally { projectRows.splice(projectRows.indexOf(duplicate), 1); instance.unmount() }
  console.log('Participant funnel counts all stages, labels centers and rejects ambiguous projects')
} finally { await server.close() }
