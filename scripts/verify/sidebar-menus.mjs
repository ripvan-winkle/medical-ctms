import assert from 'node:assert/strict'
import { sidebarMenuDefinitions } from '../../src/data/sidebarMenus.js'
import { keepItem, isMenuViewAccessible, useRetainedMenu } from '../../src/composables/useMenuAccess.js'
import { ref, effectScope } from 'vue'
import { ROLE_LIST, MENU_PERM, canView } from '../../src/data/roleMenuMatrix.js'
import { roleChangeDestination } from '../../src/utils/roleTransition.js'
import { canAccessSegment, canAccessTopLevel } from '../../src/router/permissionGuard.js'

const retainedRoles = ['业务管理员', '安全审计员', '专业组长', '医学部', '伦理主任委员', 'PM', 'QC', '数据管理员', '法务']

for (const [module, definition] of Object.entries(sidebarMenuDefinitions)) {
  const items = definition.items || definition.groups.flatMap(group => group.items)
  assert.equal(new Set(items.map(item => item.key)).size, items.length, `${module} has duplicate keys`)
  for (const role of ROLE_LIST) for (const item of items) {
    const permissionModule = definition.permissionModule || module
    const page = `${permissionModule}.${item.key}`
    assert.equal(keepItem(role, permissionModule, item, definition.roles), !(page in MENU_PERM) || canView(page, role), `${page} / ${role}`)
  }
  for (const role of [...ROLE_LIST, ...retainedRoles]) for (const item of items) {
    const contexts = module === 'project' ? [{ path: '/project', moduleAllowed: true }]
      : module === 'drug-batch' ? [{ path: '/drug-batch', moduleAllowed: canAccessTopLevel(role, module) }]
      : module === 'recruitment' ? [
          { path: '/recruitment', moduleAllowed: canAccessTopLevel(role, module) },
          { path: '/workspace/1/recruitment', moduleAllowed: canAccessSegment(role, module) }
        ] : [{ path: `/workspace/1/${module}`, moduleAllowed: canAccessSegment(role, module) }]
    for (const { path, moduleAllowed } of contexts) {
      const expected = moduleAllowed && keepItem(role, definition.permissionModule || module, item, definition.roles)
      assert.equal(roleChangeDestination({ path, query: { view: item.key } }, role) === null, expected, `${role} ${path} ${item.key} menu and route agree`)
    }
  }
  for (const [key, allowed] of Object.entries(definition.roles || {})) {
    const item = items.find(entry => entry.key === key)
    if (!item) continue
    const legacyRole = '角色回归测试'
    assert.equal(keepItem(legacyRole, module, item, definition.roles), allowed.includes(legacyRole))
  }
}
const keys = name => (sidebarMenuDefinitions[name].items || sidebarMenuDefinitions[name].groups.flatMap(group => group.items)).map(item => item.key)
assert(!keys('startup').includes('personnel-change'), 'hidden startup deep link must stay hidden')
assert(!keys('drug').includes('packaging') && !keys('drug').includes('blinding'), 'hidden drug deep links must stay hidden')
assert(keys('drug').includes('dictionary'), 'drug dictionary cross-module entry is preserved')
for (const role of [...ROLE_LIST, ...retainedRoles]) for (const [module, view] of [['startup', 'personnel-change'], ['drug', 'packaging'], ['drug', 'blinding']]) {
  const definition = sidebarMenuDefinitions[module]
  const expected = canAccessSegment(role, module) && keepItem(role, module, { key: view }, definition.roles)
  assert.equal(roleChangeDestination({ path: `/workspace/1/${module}`, query: { view } }, role) === null, expected, `${role} retains permission checks for hidden ${module}.${view}`)
}
assert(isMenuViewAccessible('personnel-change', sidebarMenuDefinitions.startup.items, []), 'unlisted hidden links remain reachable')
assert(!isMenuViewAccessible('study-team', sidebarMenuDefinitions.startup.items, []), 'listed but unavailable views cannot render')
const scope = effectScope()
scope.run(() => {
  const current = ref('subject'), allowed = ref(true)
  const opened = useRetainedMenu(current, allowed)
  assert.equal(opened.value, 'subject')
  allowed.value = false
  assert.equal(opened.value, 'subject', 'temporarily losing access keeps the existing draft mounted')
  current.value = 'contract'
  assert.equal(opened.value, '', 'a different inaccessible page must not mount')
  allowed.value = true
  assert.equal(opened.value, 'contract', 'access restoration opens the current page')
})
scope.stop()
console.log('Sidebar definitions and role filtering passed')
