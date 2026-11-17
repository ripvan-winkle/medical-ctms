import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createRenderer, nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

const storage = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.localStorage = storage; globalThis.sessionStorage = storage
globalThis.window = { innerWidth: 1280, innerHeight: 900, navigator: { userAgent: '' }, addEventListener() {}, removeEventListener() {} }
let mobileTriggerFocused = false
globalThis.document = { addEventListener() {}, removeEventListener() {}, querySelector: () => ({ focus() { mobileTriggerFocused = true } }) }
const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Layout } = await server.ssrLoadModule('/src/components/MainLayout.vue')
  const { useRoleManagement } = await server.ssrLoadModule('/src/composables/useRoleManagement.js')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:projectId/:module', component: {} }, { path: '/platform/:rest(.*)*', component: {} }] })
  await router.push('/workspace/1/recruitment?view=criteria'); await router.isReady()
  const renderer = createRenderer({ createElement: type => ({ type, children: [], style: {}, querySelector: () => ({ focus() {} }) }), createText: text => ({ text }), createComment: text => ({ text }), setText() {}, setElementText() {}, insert: (node, parent) => { if (parent?.children) parent.children.push(node) }, remove() {}, parentNode: () => null, nextSibling: () => null, patchProp() {} })
  const app = renderer.createApp(Layout)
  app.config.warnHandler = () => {}; app.provide(Symbol.for('v-scx'), {}); app.use(router); app.mount({ children: [] })
  const state = app._instance.setupState, roles = useRoleManagement()
  try {
    roles.setRole('系统管理员'); state.sidebarOpen = false; await nextTick()
    const startup = state.navigationItems.find(item => item.key === 'startup')
    assert.ok(startup); let focused = false
    const anchor = { getBoundingClientRect: () => ({ top: 790 }), focus: () => { focused = true } }
    await state.navigate(startup.path, { currentTarget: anchor })
    assert.equal(router.currentRoute.value.path, '/workspace/1/recruitment', 'opening another module does not navigate')
    assert.equal(state.collapsedMenuOpen, true); assert.equal(state.collapsedMenuItem.key, 'startup')
    assert.ok(state.collapsedMenuTop < 790, 'popup is kept within the viewport')
    assert.equal(state.submenus(startup).some(item => item.key === 'personnel-change'), false, 'hidden deep links remain hidden')
    await state.navigateSub(startup, { key: 'personnel-change' }); await nextTick()
    assert.equal(router.currentRoute.value.path, '/workspace/1/recruitment', 'hidden or stale submenu actions cannot navigate')
    state.closeCollapsedMenu({ type: 'keydown', key: 'Escape' })
    assert.equal(state.collapsedMenuOpen, false); assert.equal(focused, true, 'Escape returns focus to the trigger')
    await state.navigate(startup.path, { currentTarget: anchor })
    window.innerWidth = 768; state.syncSidebarViewport()
    assert.equal(state.collapsedMenuOpen, false, 'switching to the drawer breakpoint closes the popup')
    assert.equal(state.isMobile, true)
    state.mobileOpen = true
    state.closeCollapsedMenu({ type: 'keydown', key: 'Escape' })
    assert.equal(state.mobileOpen, false, 'Escape closes the mobile drawer')
    await nextTick()
    assert.equal(mobileTriggerFocused, true, 'Escape restores focus to the drawer trigger')
    window.innerWidth = 1280
    state.syncSidebarViewport()
    assert.equal(state.isMobile, false, 'desktop navigation remains accessible after resizing')
    assert.equal(state.sidebarOpen, true, 'wide breakpoint restores its expanded default')
    window.innerWidth = 991; state.syncSidebarViewport()
    assert.equal(state.sidebarOpen, false, 'compact breakpoint defaults to collapsed')
    state.sidebarOpen = true
    window.innerWidth = 820; state.syncSidebarViewport()
    assert.equal(state.sidebarOpen, true, 'resizing within a breakpoint preserves the user choice')
    window.innerWidth = 1280; state.syncSidebarViewport()
    assert.equal(state.sidebarOpen, true, 'wide breakpoint defaults to expanded')
    state.sidebarOpen = false
    await state.navigate(startup.path, { currentTarget: anchor })
    const sub = state.submenus(startup).find(item => item.key === 'protocol-design')
    const blockNavigation = router.beforeEach(() => false)
    await state.navigateSub(startup, sub); await nextTick()
    assert.equal(router.currentRoute.value.path, '/workspace/1/recruitment', 'cancelled route leaves the current page intact')
    blockNavigation()
    await state.navigate(startup.path, { currentTarget: anchor })
    await state.navigateSub(startup, sub); await nextTick()
    assert.equal(router.currentRoute.value.path, startup.path)
    assert.equal(router.currentRoute.value.query.view, 'protocol-design')
    assert.equal(state.collapsedMenuOpen, false)
    const single = state.navigationItems.find(item => state.submenus(item).length === 1)
    assert.ok(single, 'a single-entry module is available for direct navigation')
    await state.navigate(single.path, { currentTarget: anchor }); await nextTick()
    assert.equal(router.currentRoute.value.path, single.path)
    assert.equal(router.currentRoute.value.query.view, state.submenus(single)[0].key, 'single-entry modules navigate directly')
    assert.equal(state.hasSubmenu(single), false, 'a single visible entry does not present a submenu')
    state.sidebarOpen = true
    await router.push('/workspace/1/recruitment?view=criteria'); await nextTick()
    await state.navigate(single.path, { currentTarget: anchor }); await nextTick()
    assert.equal(router.currentRoute.value.path, single.path, 'expanded sidebar also enters a single-entry module directly')
    assert.equal(router.currentRoute.value.query.view, state.submenus(single)[0].key)
    assert.equal(state.hasSubmenu(startup), true, 'multiple visible entries retain their submenu')
  } finally { roles.setRole('系统管理员'); app.unmount() }
  console.log('Collapsed sidebar opens the selected module without navigation, supports Escape and follows submenu routes')
} finally { await server.close() }
