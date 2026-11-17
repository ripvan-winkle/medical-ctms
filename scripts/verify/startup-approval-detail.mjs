import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, ref, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useRoutedApprovalDetail } from '../../src/composables/useRoutedApprovalDetail.js'
const listeners = new Map()
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => parent.children.push(node), remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/startup', component: {} }] })
await router.push('/workspace/1/startup?view=institution-review'); await router.isReady()
const rows = ref([{ id: 11, projectNo: 'A' }]), allowed = ref(true)
const opinion = ref('')
let detail
const app = renderer.createApp(defineComponent({ setup() { detail = useRoutedApprovalDetail('startup-institution', rows, allowed, () => !!opinion.value); return () => h('div') } }))
app.use(router); app.mount({ children: [] })
detail.show(rows.value[0]); await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(router.currentRoute.value.query.record, '11')
assert.equal(detail.active.value.id, 11)
rows.value = [{ id: 11, projectNo: 'A' }, { id: '11', projectNo: 'A' }]; await nextTick()
assert.equal(detail.active.value, null, 'ambiguous scoped IDs must not open an arbitrary record')
await router.replace('/workspace/1/startup?view=institution-review')
detail.show(rows.value[0]); await nextTick()
assert.equal(detail.open.value, false, 'ambiguous IDs cannot be opened from a list')
rows.value = [{ id: 11, projectNo: 'A' }]
detail.show(rows.value[0]); await new Promise(resolve => setTimeout(resolve, 0))
opinion.value = '待保存意见'
let prevented = false
listeners.get('beforeunload')({ preventDefault() { prevented = true }, returnValue: undefined })
assert.equal(prevented, true, 'unsaved review opinion blocks unload')
opinion.value = ''
allowed.value = false; await nextTick(); assert.equal(detail.active.value, null)
allowed.value = true; rows.value = [{ id: 22, projectNo: 'B' }]; await nextTick(); assert.equal(detail.active.value, null)
router.back(); await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(detail.open.value, false)
assert.equal(router.currentRoute.value.query.view, 'institution-review')
app.unmount()
console.log('Startup approval detail resolves current scoped IDs and preserves list route history')
