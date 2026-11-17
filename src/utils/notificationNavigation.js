import { isNavigationFailure, NavigationFailureType } from 'vue-router'
import { nextTick } from 'vue'
import { roleChangeDestination } from './roleTransition.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from './meetingScope.js'

export function notificationProjectStatus(target, projectId, projects) {
  if (target.segment === 'project') return 'ok'
  if (!projectId) return 'project-required'
  const current = projects.filter(project => String(project.id) === String(projectId))
  if (current.length !== 1 || !hasUniqueMeetingProject(projects, projectId, current[0].projectNo)) return 'project-unavailable'
  if (target.projectNo) {
    const matches = projects.filter(project => project.projectNo === target.projectNo)
    if (matches.length !== 1 || projects.filter(project => String(project.id) === String(matches[0].id)).length !== 1) return 'project-unavailable'
    if (String(matches[0].id) !== String(projectId)) return 'project-mismatch'
  }
  return 'ok'
}

function notificationDestination(target, projectId) {
  return target.segment === 'project' ? '/project' : { path: `/workspace/${encodeURIComponent(projectId)}/${target.segment}`, query: target.view ? { view: target.view } : {} }
}

export function notificationActionLabel(target, projectId, projects, router, role) {
  if (!target) return ''
  const status = notificationProjectStatus(target, projectId, projects)
  if (status === 'project-unavailable') return '项目无法确认'
  if (status === 'project-mismatch') return `切换至项目 ${target.projectNo} 后处理`
  if (status === 'project-required') return target.projectNo ? `进入项目 ${target.projectNo} 后处理` : '选择项目后查看 · 未关联项目，请核对'
  if (router && role && roleChangeDestination(router.resolve(notificationDestination(target, projectId)), role)) return '当前角色无法访问处理页面'
  if (target.segment === 'project') return '查看项目列表'
  return target.projectNo ? '查看处理页面 · 请核对记录' : '在当前项目查看页面 · 未关联项目，请核对'
}

/** Leave the notification unread if a navigation guard rejects the destination. */
export async function navigateNotification(router, target, projectId, role) {
  if (!target) return 'read'
  const projectStatus = notificationProjectStatus(target, projectId, projectRows)
  if (projectStatus !== 'ok') return projectStatus
  const destination = notificationDestination(target, projectId)
  try {
    const resolved = router.resolve(destination)
    if (role && roleChangeDestination(resolved, role)) return 'unavailable'
    const failure = await router.push(destination)
    if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return 'cancelled'
    await nextTick()
    const actual = router.currentRoute.value
    if (actual.path !== resolved.path || (target.view && actual.query.view !== target.view)) return 'unavailable'
    return 'navigated'
  } catch { return 'cancelled' }
}
