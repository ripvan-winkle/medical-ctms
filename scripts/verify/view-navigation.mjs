import assert from 'node:assert/strict'
import { createRenderer, defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useInitialView } from '../../src/composables/useInitialView.js'

const renderer = createRenderer({
  createElement: type => ({ type, children: [] }),
  createText: text => ({ text }), createComment: text => ({ text }),
  setText: (node, text) => { node.text = text }, setElementText: (node, text) => { node.text = text },
  insert: (node, parent) => { parent.children.push(node) }, remove: () => {},
  parentNode: () => null, nextSibling: () => null, patchProp: () => {}
})
const router = createRouter({ history: createMemoryHistory(), routes: [
  { path: '/module', component: {} }, { path: '/other', component: {} }
] })
await router.push('/module?view=list&detail=subject&record=1&filter=active&scope=legacy&finding=f1&fileTarget=file1&batch=b1&packDrug=d1&applicationSource=s1&financeContract=106&protocol=p1&visitKeyword=k1')
await router.isReady()
let active
const app = renderer.createApp(defineComponent({ setup() { active = useInitialView('overview', ['overview', 'list', 'edit']); return () => h('div') } }))
app.use(router)
app.mount({ children: [] })
assert.equal(active.value, 'list')
let allow = false
let answerGuard
const remove = router.beforeEach(() => allow ? true : new Promise(resolve => { answerGuard = resolve }))
active.value = 'edit'
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(active.value, 'list', 'the current editor remains mounted while confirmation is open')
answerGuard(false)
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(active.value, 'list', 'cancelled navigation must keep the current editor mounted')
assert.equal(router.currentRoute.value.query.detail, 'subject')
allow = true
active.value = 'edit'
await new Promise(resolve => setTimeout(resolve, 0))
await nextTick()
assert.equal(active.value, 'edit')
assert.equal(router.currentRoute.value.query.filter, 'active')
assert.equal(router.currentRoute.value.query.detail, undefined)
for (const key of ['scope', 'finding', 'fileTarget', 'batch', 'packDrug', 'applicationSource', 'financeContract']) assert.equal(router.currentRoute.value.query[key], undefined, `${key} must not leak to the next submenu`)
assert.equal(router.currentRoute.value.query.protocol, 'p1', 'cross-view selection remains available')
assert.equal(router.currentRoute.value.query.visitKeyword, 'k1', 'cross-view filters remain available')
router.back()
await new Promise(resolve => setTimeout(resolve, 0))
await nextTick()
assert.equal(active.value, 'list', 'back restores the committed view')
assert.equal(router.currentRoute.value.query.fileTarget, 'file1', 'back restores the original detail parameters')
remove()
await router.push('/other?view=edit')
await nextTick()
assert.equal(active.value, 'list', 'another module does not overwrite cached state')
await router.push('/module?view=edit')
await nextTick()
assert.equal(active.value, 'edit', 'returning to a cached module accepts its route')
await router.push('/module?view=unknown&detail=old&record=1&filter=active')
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(active.value, 'overview')
assert.equal(router.currentRoute.value.query.view, 'overview', 'invalid view is replaced with the rendered fallback')
assert.equal(router.currentRoute.value.query.detail, undefined, 'stale detail is removed')
assert.equal(router.currentRoute.value.query.record, undefined, 'stale record is removed')
assert.equal(router.currentRoute.value.query.filter, 'active', 'unrelated list context is preserved')
app.unmount()
const legacyRouter = createRouter({ history: createMemoryHistory(), routes: [{ path: '/platform', component: {} }] })
await legacyRouter.push('/platform?menu=user')
await legacyRouter.isReady()
let legacyActive
const legacyApp = renderer.createApp(defineComponent({ setup() { legacyActive = useInitialView('role', ['role', 'user'], { legacyQueryKey: 'menu' }); return () => h('div') } }))
legacyApp.use(legacyRouter)
legacyApp.mount({ children: [] })
assert.equal(legacyActive.value, 'user', 'legacy menu link selects the correct view')
await legacyRouter.push('/platform?menu=role')
await nextTick()
assert.equal(legacyActive.value, 'role', 'legacy menu navigation updates the view')
legacyRouter.back()
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(legacyActive.value, 'user', 'history restores the legacy view')
await legacyRouter.push('/platform?menu=unknown&detail=old&record=1')
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(legacyRouter.currentRoute.value.query.view, 'role')
assert.equal(legacyRouter.currentRoute.value.query.menu, undefined)
assert.equal(legacyRouter.currentRoute.value.query.detail, undefined)
await legacyRouter.push('/platform?view')
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(legacyRouter.currentRoute.value.query.view, 'role', 'empty view normalizes to fallback')
legacyApp.unmount()
console.log('Committed view navigation and cancellation passed')
