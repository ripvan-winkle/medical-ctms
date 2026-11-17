import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/views/QualityManagementView.vue')
  const { useQualityManagement } = await server.ssrLoadModule('/src/composables/useQualityManagement.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const { projectRows } = await server.ssrLoadModule('/src/data/projectManagement.js')
  const roles = useRoleManagement(); roles.role.value = '系统管理员'
  const task = { id: 'detail-test', taskNo: 'QC-DETAIL-TEST', projectNo: 'CTMS-2026-001', qualityType: '专项质控', checkStage: '启动', owner: '责任人', status: '整改中', history: [], issueItems: [
    { uid: 'one', item: '第一条问题', source: 'manual', level: '一般', status: '整改中', response: '第一条回复', owner: '问题责任人', dueDate: '2026-11-03' },
    { uid: 'two', item: '第二条问题', source: 'manual', level: '重大', status: '待整改', response: '第二条回复' },
    { uid: 'audit', item: '稽查发现项', source: 'audit', level: '重大', status: '整改中', capa: { rootCause: '根因记录', corrective: '纠正记录', preventive: '预防记录', verified: false } }
  ] }
  async function render({ view = 'issues', detail = 'quality-issue', record = task.taskNo, finding = 'one', duplicate = false } = {}) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/quality', component: {} }] })
    await router.push({ path: '/workspace/1/quality', query: { view, detail, record, finding } }); await router.isReady()
    let records
    const app = createSSRApp({ setup() { records = useQualityManagement().records; records.value.push(task); if (duplicate) records.value.push({ ...task }); return () => h(View) } })
    app.config.warnHandler = () => {}
    app.component('ElTable', { render: () => h('div') })
    app.component('ElEmpty', { props: ['description'], render() { return h('p', this.description) } })
    app.use(router)
    try { return await renderToString(app) } finally { records.value = records.value.filter(row => row.taskNo !== task.taskNo) }
  }
  const first = await render()
  assert.match(first, /质控问题详情/); assert.match(first, /第一条问题/); assert.match(first, /第一条回复/)
  assert.match(first, /问题责任人/); assert.match(first, /2026-11-03/)
  assert.doesNotMatch(first, /第二条问题/, 'detail must not select another issue from the same task')
  const second = await render({ view: 'tracking', finding: 'two' })
  assert.match(second, /第二条问题/); assert.match(second, /第二条回复/)
  const audit = await render({ finding: 'audit' })
  assert.match(audit, /根因记录/); assert.match(audit, /纠正记录/); assert.match(audit, /预防记录/); assert.match(audit, /尚未验证/)
  assert.match(await render({ finding: 'missing' }), /质控问题不存在/)
  assert.match(await render({ duplicate: true }), /质控问题不存在/)
  assert.match(await render({ detail: 'quality', duplicate: true }), /编号不唯一/)
  assert.match(await render({ view: 'tasks' }), /质控问题不存在/)
  const project = projectRows.find(row => String(row.id) === '1')
  const other = projectRows.find(row => String(row.id) !== '1'), original = other.projectNo
  try { other.projectNo = project.projectNo; assert.match(await render(), /质控问题不存在/) } finally { other.projectNo = original }
  roles.role.value = '伦理委员'
  assert.doesNotMatch(await render(), /第一条问题/, 'role without menu access cannot see issue content')
  roles.role.value = '系统管理员'
  console.log('Quality issue detail resolves one scoped issue and rejects ambiguous or unauthorized routes')
} finally { await server.close() }
