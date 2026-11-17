import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, reactive, ref, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useFormLeaveGuard } from '../../src/composables/useFormLeaveGuard.js'
import { ElMessageBox } from 'element-plus'
const listeners = new Map()
globalThis.window = { addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
const renderer = createRenderer({ createElement: type => ({ type, children: [] }), createText: text => ({ text }), createComment: text => ({ text }), setText: () => {}, setElementText: () => {}, insert: (node, parent) => parent.children.push(node), remove: () => {}, parentNode: () => null, nextSibling: () => null, patchProp: () => {} })
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:page', component: {} }] })
await router.push('/one')
await router.isReady()
const form = reactive({ value: '' }), opened = ref(true)
let allow = false, promptCount = 0, guard
const app = renderer.createApp(defineComponent({ setup() { guard = useFormLeaveGuard(() => ({ ...form }), () => opened.value, () => { opened.value = false }, async () => { promptCount++; if (!allow) throw Error('cancel') }); return () => h('div') } }))
app.use(router); app.mount({ children: [] }); guard.markBaseline()
form.value = '修改'
await guard.close()
assert.equal(opened.value, true, 'cancel keeps dialog open')
await router.push('/two')
assert.equal(router.currentRoute.value.path, '/one', 'cancel blocks navigation')
let prevented = false
const event = { preventDefault() { prevented = true }, returnValue: undefined }
listeners.get('beforeunload')(event)
assert.equal(prevented, true)
allow = true
await router.push('/two'); await nextTick()
assert.equal(router.currentRoute.value.path, '/two')
assert.equal(opened.value, false, 'accepted navigation closes the dialog')
assert.equal(promptCount, 3)
opened.value = true; form.value = ''; guard.markBaseline(); form.value = '再次编辑'
let done = false
await guard.close(() => { done = true; opened.value = false })
assert.equal(done, true, 'confirmed close invokes the dialog callback')
assert.equal(opened.value, false)
app.unmount()
assert.equal(listeners.has('beforeunload'), false)
// Element Plus otherwise closes its confirmation on hashchange without settling
// the promise, leaving a browser-history navigation permanently pending.
const originalConfirm = ElMessageBox.confirm
let confirmOptions
ElMessageBox.confirm = async (_message, _title, options) => { confirmOptions = options; throw Error('cancel') }
const secondForm = ref('初始')
let secondGuard
const secondApp = renderer.createApp(defineComponent({ setup() { secondGuard = useFormLeaveGuard(() => secondForm.value, () => true, () => {}); return () => h('div') } }))
secondApp.use(router); secondApp.mount({ children: [] }); secondGuard.markBaseline()
secondForm.value = '修改'
const beforeAttempt = router.currentRoute.value.fullPath
await router.push('/three')
assert.equal(confirmOptions.closeOnHashChange, false, 'history navigation must not silently close the confirmation')
assert.equal(router.currentRoute.value.fullPath, beforeAttempt)
secondApp.unmount()
ElMessageBox.confirm = originalConfirm
console.log('Form leave guard preserves drafts on cancellation and closes after accepted navigation')
