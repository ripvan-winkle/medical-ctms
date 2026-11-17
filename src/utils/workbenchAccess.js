import { keepItem } from '../composables/useMenuAccess.js'
import { sidebarMenuDefinitions } from '../data/sidebarMenus.js'
import { getFilteredPlatformNav } from '../data/modules.js'
import { parseTodoTarget } from '../data/workbench.js'
import { canAccessSegment } from '../router/permissionGuard.js'

/** 与路由和子菜单使用同一权限口径；未知隐藏深链保留原有规则。 */
export function canNavigateWorkbenchTarget(role, target) {
  const { segment, view } = parseTodoTarget(target)
  if (!segment) return false
  const key = segment.replace(/^\//, '')
  if (segment.startsWith('/')) {
    if (!getFilteredPlatformNav(role).some(item => item.path === segment)) return false
  } else if (!canAccessSegment(role, key)) return false
  return !view || keepItem(role, key, { key: view }, sidebarMenuDefinitions[key]?.roles || {})
}
