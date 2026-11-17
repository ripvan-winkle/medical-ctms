import assert from 'node:assert/strict'
import { effectScope, nextTick, ref } from 'vue'
import { useMenuAccessFlat } from '../../src/composables/useMenuAccess.js'
import { ROLE_LIST, MENU_PERM, canView } from '../../src/data/roleMenuMatrix.js'
const module = 'visit'
const keys = Object.keys(MENU_PERM).filter(key => key.startsWith(`${module}.`)).map(key => key.slice(module.length + 1))
const role = ROLE_LIST.find(candidate => keys.some(key => canView(`${module}.${key}`, candidate)) && keys.some(key => !canView(`${module}.${key}`, candidate)))
assert(role, 'need a role with different access levels')
const allowed = keys.find(key => canView(`${module}.${key}`, role))
const denied = keys.find(key => !canView(`${module}.${key}`, role))
const active = ref(allowed)
const scope = effectScope()
scope.run(() => useMenuAccessFlat(ref(role), module, [{ key: allowed }, { key: denied }], {}, active))
active.value = denied
await nextTick()
assert.equal(active.value, allowed, 'later navigation to an inaccessible menu must redirect')
active.value = 'hidden-deep-link'
await nextTick()
assert.equal(active.value, 'hidden-deep-link', 'unlisted deep links retain existing behavior')
scope.stop()
console.log('Menu access updates after navigation and preserves hidden deep links')
