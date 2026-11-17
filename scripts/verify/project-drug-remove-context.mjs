import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/drug-management/views/DrugProjectDrugsView.vue')
  const { projectDrugRows } = await server.ssrLoadModule('/src/data/drugManagement.js')
  const row = { id: 'PD-TEST-REMOVE', projectNo: 'CTMS-2026-001', masterId: 'TEST-ONLY', status: '启用', role: '试验药', useSpecs: [] }
  projectDrugRows.push(row)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/drug', component: {} }] }); await router.push('/workspace/1/drug?view=trialdrugs'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(View); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const s = app._instance.setupState, confirm = s.ElMessageBox.confirm, warning = s.ElMessage.warning, success = s.ElMessage.success
  s.ElMessage.warning = () => {}; s.ElMessage.success = () => {}
  try {
    let release
    s.ElMessageBox.confirm = () => new Promise(resolve => { release = resolve })
    let action = s.onRemove(s.rows.find(item => item.id === row.id))
    const source = projectDrugRows.find(item => item.id === row.id)
    source.status = '停用'; release(); await action
    assert.ok(projectDrugRows.includes(source), 'changed source is not removed')
    source.status = '启用'; await nextTick()
    action = s.onRemove(s.rows.find(item => item.id === row.id))
    const originalRole = s.role; s.role = '业务管理员'; release(); await action
    assert.ok(projectDrugRows.includes(source), 'changed role cannot approve an earlier removal')
    s.role = originalRole; await nextTick()
    s.ElMessageBox.confirm = async () => true
    await s.onRemove(s.rows.find(item => item.id === row.id))
    assert.ok(!projectDrugRows.includes(source), 'unchanged unused record may be removed')
  } finally {
    s.ElMessageBox.confirm = confirm; s.ElMessage.warning = warning; s.ElMessage.success = success; app.unmount()
    const index = projectDrugRows.findIndex(item => item.id === row.id); if (index >= 0) projectDrugRows.splice(index, 1)
  }
  console.log('Project drug removal rechecks role, source and current inventory context')
} finally { await server.close() }
