import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
globalThis.localStorage = { getItem: () => null, setItem() {} }
const { navigateNotification, notificationProjectStatus, notificationActionLabel } = await import('../../src/utils/notificationNavigation.js')
const { notifications, notificationUnread, markNotificationRead } = await import('../../src/data/notifications.js')
const initialUnread = notificationUnread.value
const firstUnread = notifications.find(row => !row.read)
const otherUnread = notifications.find(row => !row.read && row.id !== firstUnread.id)
markNotificationRead(firstUnread.id)
assert.equal(notificationUnread.value, initialUnread - 1)
assert.equal(otherUnread.read, false, 'marking one notification does not mark others')
markNotificationRead(firstUnread.id)
assert.equal(notificationUnread.value, initialUnread - 1, 'marking an already read notification is idempotent')
firstUnread.read = false
const { qualityRows, qualityPlans } = await import('../../src/data/qualityManagement.js')
const projects = [{ id: 1, projectNo: 'A' }, { id: 2, projectNo: 'B' }]
const scoped = { segment: 'quality', view: 'tracking', projectNo: 'A' }
assert.equal(notificationProjectStatus(scoped, '', projects), 'project-required')
assert.equal(notificationProjectStatus(scoped, '1', projects), 'ok')
assert.equal(notificationProjectStatus(scoped, '2', projects), 'project-mismatch')
assert.equal(notificationProjectStatus(scoped, '99', projects), 'project-unavailable')
assert.equal(notificationProjectStatus(scoped, '1', [...projects, { id: 3, projectNo: 'A' }]), 'project-unavailable')
assert.equal(notificationProjectStatus(scoped, '1', [...projects, { id: 1, projectNo: 'C' }]), 'project-unavailable')
assert.equal(notificationActionLabel(scoped, '', projects), '进入项目 A 后处理')
assert.equal(notificationActionLabel(scoped, '1', projects), '查看处理页面 · 请核对记录')
assert.equal(notificationActionLabel(scoped, '2', projects), '切换至项目 A 后处理')
assert.equal(notificationActionLabel(scoped, '1', [...projects, { id: 3, projectNo: 'A' }]), '项目无法确认')
assert.equal(notificationActionLabel({ segment: 'safety' }, '', projects), '选择项目后查看 · 未关联项目，请核对')
assert.equal(notificationActionLabel({ segment: 'safety' }, '1', projects), '在当前项目查看页面 · 未关联项目，请核对')
assert.equal(notificationActionLabel({ segment: 'project' }, '', projects), '查看项目列表')
for (const [id, key] of [['N1', 'QC-260903-09'], ['N2', 'QC-260903-01'], ['N3', 'MON-2609-01'], ['N4', 'AUD-2609-01']]) {
  const matches = qualityRows.filter(row => row.taskNo === key)
  assert.equal(matches.length, 1)
  assert.equal(notifications.find(row => row.id === id).target.projectNo, matches[0].projectNo)
}
assert.equal(notifications.find(row => row.id === 'N7').target.projectNo, qualityPlans.find(row => row.planNo === 'QCP-2607-001').projectNo)
assert.equal(notifications.find(row => row.id === 'N6').target.projectNo, undefined)
assert.equal(notifications.find(row => row.id === 'N8').target.projectNo, undefined)
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/project', component: {} }, { path: '/workspace/:projectId/:segment', component: {} }] })
await router.push('/project'); await router.isReady()
const { ROLE_LIST, canView } = await import('../../src/data/roleMenuMatrix.js')
const { canAccessSegment } = await import('../../src/router/permissionGuard.js')
const { projectRows } = await import('../../src/data/projectManagement.js')
for (const role of ROLE_LIST) {
  for (const { id, target } of notifications) {
    const module = target.segment
    const view = target.view || (module === 'document' ? 'files' : 'overview')
    const allowed = (module === 'project' || canAccessSegment(role, module)) && canView(`${module}.${view}`, role)
    const label = notificationActionLabel(target, '1', projectRows, router, role)
    assert.equal(label === '当前角色无法访问处理页面', !allowed, `${role} ${id} label reflects matrix access`)
    const result = await navigateNotification(router, target, '1', role)
    assert.equal(result, allowed ? 'navigated' : 'unavailable', `${role} ${id} navigation reflects matrix access`)
  }
}
await router.push('/project')
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tasks' }, ''), 'project-required')
let allow = false
const remove = router.beforeEach(() => allow)
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tasks' }, '1'), 'cancelled')
assert.equal(router.currentRoute.value.path, '/project')
allow = true
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tasks' }, '1'), 'navigated')
assert.equal(router.currentRoute.value.fullPath, '/workspace/1/quality?view=tasks')
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tasks' }, '1'), 'navigated')
remove()
await router.push('/project')
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'monitoring' }, '1', 'CRC'), 'unavailable')
assert.equal(router.currentRoute.value.path, '/project', 'denied view does not navigate')
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tracking', projectNo: 'CTMS-2026-001' }, '2', '系统管理员'), 'project-mismatch')
assert.equal(router.currentRoute.value.path, '/project', 'wrong project does not navigate')
const redirect = router.beforeEach(to => to.path.endsWith('/quality') ? '/workspace/1/workbench' : true)
assert.equal(await navigateNotification(router, { segment: 'quality', view: 'tracking' }, '1'), 'unavailable')
assert.equal(router.currentRoute.value.path, '/workspace/1/workbench', 'redirected destination is not reported as successful')
redirect()
console.log('Notifications respect project context and rejected navigation')
