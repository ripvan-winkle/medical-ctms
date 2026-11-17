import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const data = new Map()
globalThis.localStorage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) }
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = { addEventListener() {}, removeEventListener() {} }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Section } = await server.ssrLoadModule('/src/components/project-management/sections/ReportSection.vue')
  const { default: Designer } = await server.ssrLoadModule('/src/components/project-management/dialogs/ReportDesignerDialog.vue')
  const { loadReportDesign, saveReportDesign } = await server.ssrLoadModule('/src/data/reportDesigner.js')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const roles = useRoleManagement(), originalRole = roles.role.value
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=report&detail=report-designer&mode=edit'); await router.isReady(); roles.setRole('系统管理员')
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const mount = (component, props) => { const app = renderer.createApp(component, props); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] }); return app }
  const section = mount(Section, { rows: [], filter: {} }), state = section._instance.setupState
  const designer = mount(Designer, { modelValue: true, blocks: state.reportBlocks, canSave: () => state.canSaveDesigner() }), draft = designer._instance.setupState
  const oldWarning = ElMessage.warning
  ElMessage.warning = () => {}
  try {
    assert.equal(state.canSaveDesigner(), true)
    draft.draft[0].title = '未保存布局'
    const baseline = JSON.stringify(loadReportDesign())
    roles.setRole('机构办秘书'); await nextTick()
    assert.equal(state.designerAllowed, true, 'both roles may view reports')
    assert.equal(state.designerAvailable, false)
    draft.save()
    assert.equal(JSON.stringify(loadReportDesign()), baseline, 'another role cannot save the old draft')
    roles.setRole('系统管理员'); await nextTick()
    assert.equal(state.designerAvailable, true)
    assert.equal(draft.draft[0].title, '未保存布局')
    assert.equal(state.canSaveDesigner(), true)
    saveReportDesign([{ ...loadReportDesign()[0], title: '其他页面的新布局' }])
    assert.equal(state.canSaveDesigner(), false, 'a changed saved layout cannot be overwritten')
    draft.save()
    assert.equal(loadReportDesign()[0].title, '其他页面的新布局')
  } finally { ElMessage.warning = oldWarning; roles.setRole(originalRole); designer.unmount(); section.unmount() }
  console.log('Report layout drafts retain their role and reject a changed saved layout')
} finally { await server.close() }
