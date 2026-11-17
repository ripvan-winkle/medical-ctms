import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.window = { addEventListener() {}, removeEventListener() {} }
let mutationCallback, resizeCallback
globalThis.ResizeObserver = class { constructor(callback) { resizeCallback = callback } observe() {} unobserve() {} disconnect() {} }
globalThis.MutationObserver = class { constructor(callback) { mutationCallback = callback } observe() {} disconnect() {} }
globalThis.requestAnimationFrame = callback => { const timer = setTimeout(callback, 0); return timer }
globalThis.cancelAnimationFrame = clearTimeout
const settle = async () => { await nextTick(); await new Promise(resolve => setTimeout(resolve, 10)); await nextTick() }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { useTableScrollState } = await server.ssrLoadModule('/src/composables/useTableScrollState.js')
  const roles = (await server.ssrLoadModule('/src/composables/useRoleManagement.js')).useRoleManagement()
  roles.setRole('系统管理员')
  let variant = 'inc', onScroll = null, left = 0, maxLeft = Infinity
  const target = { isConnected: true, clientWidth: 100, clientHeight: 100, get scrollLeft() { return left }, set scrollLeft(value) { left = Math.min(value, maxLeft) }, scrollTop: 0, getClientRects: () => [{}], addEventListener: (_, fn) => { onScroll = fn }, removeEventListener: () => { onScroll = null } }
  const table = { getAttribute: name => name === 'data-ctms-table-id' ? 'test-table' : variant, querySelector: () => target }
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {}, querySelector: () => table }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/recruitment', component: {} }] })
  await router.push('/workspace/1/recruitment?view=criteria'); await router.isReady()
  let scrollState
  function mount() {
    const app = renderer.createApp({ setup() { scrollState = useTableScrollState(shallowRef({ querySelector: () => table })); return () => h('div') } })
    app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
    return app
  }
  let app = mount()
  try {
    await settle(); assert.ok(onScroll)
    target.scrollLeft = 180; target.scrollTop = 40; onScroll()
    roles.setRole('科研处')
    target.scrollLeft = 0; target.scrollTop = 0; onScroll()
    await settle()
    assert.equal(target.scrollLeft, 0, 'a new role starts with its own position')
    target.scrollLeft = 35; onScroll()
    roles.setRole('系统管理员'); await settle()
    assert.equal(target.scrollLeft, 180); assert.equal(target.scrollTop, 40, 'the original role regains its position')
    roles.setRole('科研处')
    await router.push('/workspace/2/recruitment?view=criteria')
    target.scrollLeft = 0; target.scrollTop = 0; onScroll(); await settle()
    roles.setRole('系统管理员')
    await router.push('/workspace/1/recruitment?view=criteria'); await settle()
    assert.equal(target.scrollLeft, 180, 'rapid role and project changes cannot overwrite the original position')
    target.scrollLeft = 180; scrollState.saveCurrent() // Record keyboard movement before its asynchronous scroll event.
    await router.push('/workspace/1/recruitment?view=criteria&detail=rule&record=fast'); await settle()
    await router.push('/workspace/1/recruitment?view=criteria'); await settle()
    assert.equal(target.scrollLeft, 180, 'a same-frame route change retains the synchronous keyboard position')
    const cancel = router.beforeEach(() => false)
    await router.push('/workspace/1/recruitment?view=criteria&detail=rule&record=1'); await settle()
    assert.equal(target.scrollLeft, 180, 'cancelled navigation does not reset the list')
    cancel()
    await router.push('/workspace/1/recruitment?view=criteria&detail=rule&record=1'); await settle()
    target.scrollLeft = 60; onScroll()
    await router.push('/workspace/1/recruitment?view=criteria'); await settle()
    assert.equal(target.scrollLeft, 180, 'returning from a detail restores the list')
    await router.push('/workspace/2/recruitment?view=criteria'); await settle()
    assert.equal(target.scrollLeft, 0, 'project positions are independent')
    await router.push('/workspace/1/recruitment?view=criteria'); await settle()
    assert.equal(target.scrollLeft, 180)
    for (const key of ['fileTarget', 'scope', 'stageTab', 'protocol', 'batch', 'packDrug', 'applicationSource', 'financeContract']) {
      await router.push({ path: '/workspace/1/recruitment', query: { view: 'criteria', [key]: 'target-a' } }); await settle()
      assert.equal(target.scrollLeft, 0, `${key} starts in its own context`)
      target.scrollLeft = 75; onScroll()
      await router.push({ path: '/workspace/1/recruitment', query: { view: 'criteria', [key]: 'target-b' } }); await settle()
      assert.equal(target.scrollLeft, 0, `${key} does not inherit another target`)
      await router.push({ path: '/workspace/1/recruitment', query: { view: 'criteria', [key]: 'target-a' } }); await settle()
      assert.equal(target.scrollLeft, 75, `${key} restores its own target`)
      await router.push('/workspace/1/recruitment?view=criteria'); await settle()
      assert.equal(target.scrollLeft, 180, `${key} does not overwrite the original context`)
    }
    variant = 'exc'; target.scrollLeft = 0; target.scrollTop = 0; onScroll(); mutationCallback([]); await settle()
    assert.equal(target.scrollLeft, 0, 'table variants do not share scroll positions')
    variant = 'inc'; mutationCallback([]); await settle()
    assert.equal(target.scrollLeft, 180)
    app.unmount(); target.scrollLeft = 0; target.scrollTop = 0
    await router.push('/workspace/1/recruitment?view=criteria'); await router.isReady()
    app = mount(); await settle()
    assert.equal(target.scrollLeft, 180); assert.equal(target.scrollTop, 40, 'remounting the same list restores its saved position')
    app.unmount(); maxLeft = 0; target.scrollLeft = 0; target.scrollTop = 0
    await router.push('/workspace/1/recruitment?view=criteria'); await router.isReady()
    app = mount(); await settle()
    assert.equal(target.scrollLeft, 0, 'a table without overflow initially clamps the requested position')
    await router.push('/workspace/2/recruitment?view=criteria'); await settle()
    maxLeft = Infinity; resizeCallback()
    assert.equal(target.scrollLeft, 0, 'a delayed resize cannot restore a different project position')
    await router.push('/workspace/1/recruitment?view=criteria'); await settle()
    maxLeft = Infinity; resizeCallback()
    assert.equal(target.scrollLeft, 180, 'the saved position is restored when the table body expands')
    app.unmount(); maxLeft = 0; target.scrollLeft = 0; target.scrollTop = 0
    await router.push('/workspace/1/recruitment?view=criteria'); await router.isReady()
    app = mount(); await settle()
    scrollState.beginUserScroll()
    maxLeft = Infinity; target.scrollLeft = 55; onScroll(); resizeCallback()
    assert.equal(target.scrollLeft, 55, 'user input cancels a pending layout restoration')
  } finally { roles.setRole('系统管理员'); app.unmount() }
  console.log('Table scroll positions stay isolated by role, project, route and table variant')
} finally { await server.close() }
