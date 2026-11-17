import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick, ref, watch } from 'vue'
import { useRoleListState } from '../../src/composables/useRoleListState.js'

const renderer = createRenderer({
  createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }),
  setText() {}, setElementText() {}, insert: (node, parent) => parent.children.push(node), remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {}
})
const role = ref('PI')
function mount(scope) {
  const state = { keyword: ref(''), statusFilter: ref(''), currentPage: ref(1), pageSize: ref(20) }
  const total = ref(120)
  const app = renderer.createApp(defineComponent({ setup() {
    watch(state.pageSize, () => { state.currentPage.value = 1 })
    useRoleListState(role, scope, state, total)
    return () => h('div')
  } }))
  app.mount({ children: [] })
  return { state, total, app }
}
const first = mount('account/project-a/subjects')
first.state.keyword.value = '参与者 A'
first.state.pageSize.value = 50
await nextTick()
first.state.currentPage.value = 3
role.value = 'CRC'
await nextTick()
assert.equal(first.state.keyword.value, '')
assert.equal(first.state.currentPage.value, 1)
first.state.keyword.value = '参与者 B'
role.value = 'PI'
await nextTick()
await nextTick()
assert.equal(first.state.keyword.value, '参与者 A')
assert.equal(first.state.pageSize.value, 50)
assert.equal(first.state.currentPage.value, 3)
first.app.unmount()
const other = mount('account/project-b/subjects')
await nextTick()
assert.equal(other.state.keyword.value, '', 'another project must not reuse the first project filter')
other.app.unmount()
const restored = mount('account/project-a/subjects')
await nextTick()
assert.equal(restored.state.keyword.value, '参与者 A')
assert.equal(restored.state.currentPage.value, 3)
role.value = 'CRC'
await nextTick()
restored.total.value = 10
role.value = 'PI'
await nextTick()
await nextTick()
assert.equal(restored.state.currentPage.value, 1, 'a saved page is clamped if the result set shrinks')
restored.app.unmount()
const dynamicScope = ref('account/project-c/subjects')
const dynamic = mount(dynamicScope)
await nextTick()
dynamic.state.keyword.value = '项目 C'
dynamicScope.value = 'account/project-d/subjects'
await nextTick()
assert.equal(dynamic.state.keyword.value, '')
dynamicScope.value = 'account/project-c/subjects'
await nextTick()
assert.equal(dynamic.state.keyword.value, '项目 C')
dynamic.app.unmount()
const calendarRole = ref('管理员')
const calendarState = { anchor: ref(new Date('2026-09-01T00:00:00')), viewMode: ref('week'), expanded: ref(new Set()) }
const calendarApp = renderer.createApp(defineComponent({ setup() {
  useRoleListState(calendarRole, 'account/project-a/calendar', calendarState)
  return () => h('div')
} }))
calendarApp.mount({ children: [] })
calendarState.anchor.value = new Date('2026-10-01T00:00:00')
calendarState.viewMode.value = 'month'
calendarState.expanded.value = new Set(['day-1'])
calendarRole.value = 'CRC'
assert.equal(calendarState.viewMode.value, 'week')
assert.equal(calendarState.expanded.value.size, 0)
calendarRole.value = '管理员'
assert.equal(calendarState.anchor.value.getMonth(), 9)
assert.equal(calendarState.viewMode.value, 'month')
assert(calendarState.expanded.value.has('day-1'))
calendarApp.unmount()
console.log('List filters and pagination remain isolated by role and project during the session')
