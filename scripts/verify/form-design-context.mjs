import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, reactive, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {}, innerWidth: 1280 }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: View } = await server.ssrLoadModule('/src/components/project-management/sections/FormDesignSection.vue')
  const { formSchemas, nextFieldProp } = await server.ssrLoadModule('/src/data/formSchema.js')
  assert.equal(nextFieldProp([{ prop: 'field_1' }, { prop: 'field_3' }]), 'field_2')
  assert.equal(nextFieldProp([{ prop: 'field_1' }, { prop: 'field_2' }, { prop: 'field_3' }]), 'field_4')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }] })
  await router.push('/project?view=formDesign'); await router.isReady()
  const props = reactive({ role: '系统管理员' })
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {} }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp({ render: () => h(View, props) }); app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  await nextTick()
  const state = app._instance.subTree.component.setupState
  state.designer = { isDirty: true }
  const preservedSchema = JSON.stringify(state.selectedSchema)
  const source = formSchemas.find(row => row.key === state.selectedKey)
  const original = source.name
  try {
    assert.equal(state.designer.isDirty, true)
    props.role = '机构办秘书'; await nextTick(); assert.equal(state.canModify, false)
    assert.equal(JSON.stringify(state.selectedSchema), preservedSchema)
    props.role = '系统管理员'; await nextTick(); assert.equal(state.canModify, true)
    source.name = '外部变更'; await nextTick(); assert.equal(state.canModify, false)
    assert.equal(JSON.stringify(state.selectedSchema), preservedSchema)
    source.name = original; await nextTick(); assert.equal(state.canModify, true)
  } finally { source.name = original; app.unmount() }
  console.log('Form designer preserves drafts when role or source changes')
} finally { await server.close() }
