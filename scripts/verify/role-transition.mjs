import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { roleChangeDestination, switchRoleSafely } = await import('../../src/utils/roleTransition.js')
const { resolveGuard, normalizePlatformDictionaryRoute } = await import('../../src/router/permissionGuard.js')
const { holdRoleSwitch, isRoleSwitchLocked } = await import('../../src/utils/roleSwitchLock.js')

assert.deepEqual(normalizePlatformDictionaryRoute({ path: '/platform', query: { view: 'drugDictionary', source: 'workbench' } }), { path: '/platform/drug-dictionary', query: { source: 'workbench' }, hash: '', replace: true })
assert.equal(normalizePlatformDictionaryRoute({ path: '/platform', query: { menu: 'drugDictionary' } }).path, '/platform/drug-dictionary')
assert.equal(normalizePlatformDictionaryRoute({ path: '/platform', query: { view: 'role', menu: 'drugDictionary' } }), null, 'view takes precedence over legacy menu')

const startup = { path: '/workspace/1/startup', query: { view: 'personnel-change' } }
assert.equal(roleChangeDestination(startup, 'CRC'), null, 'permitted hidden deep links remain available')
assert.equal(roleChangeDestination(startup, '安全审计员').path, '/workspace/1/workbench')
assert.deepEqual(resolveGuard({ path: '/workspace/1/startup', query: { view: 'personnel-change', detail: 'edit', record: '1' } }, { role: '安全审计员' }), { path: '/workspace/1/workbench', query: { denied: 'startup' } })
assert.deepEqual(resolveGuard({ path: '/recruitment', query: { view: 'screening', detail: 'review', record: '1' } }, { role: '样本管理员' }), { path: '/project', query: { denied: 'recruitment' } })
const report = { path: '/workspace/1/safety', query: { view: 'reportTemplate', detail: 'safety-template', record: 'x' } }
assert.equal(roleChangeDestination(report, 'CRC').path, '/workspace/1/workbench', 'restricted submenu is left before changing role')
assert.deepEqual(roleChangeDestination({ path: '/project', query: { view: 'workflow' } }, 'CRC'), { path: '/project', query: { view: 'overview' } })
assert.deepEqual(roleChangeDestination({ path: '/recruitment', query: { view: 'screening' } }, '安全审计员'), { path: '/project', query: { denied: 'recruitment' } })
assert.deepEqual(roleChangeDestination({ path: '/recruitment', query: { view: 'audit' } }, '安全审计员'), { path: '/project', query: { denied: 'recruitment' } })

let role = '系统管理员'
const router = { currentRoute: { value: report }, push: async () => ({ type: 4 }) }
const releaseFirst = holdRoleSwitch()
const releaseSecond = holdRoleSwitch()
assert.equal(await switchRoleSafely(router, 'CRC', value => { role = value }), false)
releaseFirst()
assert.equal(isRoleSwitchLocked(), true, 'one completed operation must not release another operation lock')
releaseSecond()
assert.equal(isRoleSwitchLocked(), false)
assert.equal(role, '系统管理员')
assert.equal(await switchRoleSafely(router, '安全审计员', value => { role = value }), false)
assert.equal(role, '系统管理员', 'cancelled leave keeps the original role')
router.push = async target => { router.currentRoute.value = target }
assert.equal(await switchRoleSafely(router, '安全审计员', value => { role = value }), true)
assert.equal(role, '安全审计员')
assert.equal(router.currentRoute.value.path, '/workspace/1/workbench')
console.log('Role changes leave restricted pages only after navigation succeeds')
