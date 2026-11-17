import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick, ref } from 'vue'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { useRoleManagement } = await import('../../src/composables/useRoleManagement.js')
const { getUserProjectRoles } = await import('../../src/data/platformManagement.js')
const renderer = createRenderer({ createElement: () => ({ children: [] }), createText: () => ({}), createComment: () => ({}), setText: () => {}, setElementText: () => {}, insert: (n,p) => p.children.push(n), remove: () => {}, parentNode: () => null, nextSibling: () => null, patchProp: () => {} })
const project = ref('1'), account = ref('user01')
let state
const app = renderer.createApp(defineComponent({ setup() { state = useRoleManagement(project, account); return () => h('div') } }))
app.mount({ children: [] })
assert.deepEqual(state.availableRoles.value, getUserProjectRoles('user01', '1'))
project.value = '2'; await nextTick()
assert.deepEqual(state.availableRoles.value, getUserProjectRoles('user01', '2'))
app.unmount()
console.log('Role selection follows reactive project context')
