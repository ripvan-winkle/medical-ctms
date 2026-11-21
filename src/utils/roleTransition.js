import { parseTopLevelPath, parseWorkspacePath, resolveGuard } from '../router/permissionGuard.js'
import { sidebarMenuDefinitions } from '../data/sidebarMenus.js'
import { keepItem } from '../composables/useMenuAccess.js'
import { isRoleSwitchLocked } from './roleSwitchLock.js'

/** Navigate away under the old role before applying a role that cannot view the page. */
export function roleChangeDestination(route, nextRole) {
  const denied = resolveGuard(route, { role: nextRole })
  if (denied !== true) return { path: denied.path, query: { denied: denied.query.denied } }

  const workspace = parseWorkspacePath(route.path)
  const module = workspace?.segment || (route.path === '/project' ? 'project' : route.path.startsWith('/platform') ? 'platform' : parseTopLevelPath(route.path))
  if (!module || (!workspace && module === 'recruitment')) return null
  const definition = sidebarMenuDefinitions[module]
  const view = route.path === '/platform/drug-dictionary' ? 'drugDictionary'
    : typeof route.query.view === 'string' && route.query.view ? route.query.view
      : module === 'platform' ? String(route.query.menu || 'role')
        : (definition?.items?.[0]?.key || definition?.groups?.[0]?.items?.[0]?.key || '')
  if (!view) return null
  if (keepItem(nextRole, definition?.permissionModule || module, { key: view }, definition?.roles || {})) return null
  return workspace
    ? { path: `/workspace/${workspace.projectId}/workbench`, query: { denied: module } }
    : { path: '/project', query: { view: 'overview' } }
}

export async function switchRoleSafely(router, nextRole, setRole) {
  if (isRoleSwitchLocked()) return false
  const destination = roleChangeDestination(router.currentRoute.value, nextRole)
  if (destination) {
    const failure = await router.push(destination)
    if (failure || router.currentRoute.value.path !== destination.path || Object.entries(destination.query || {}).some(([key, value]) => router.currentRoute.value.query[key] !== value)) return false
  }
  if (isRoleSwitchLocked()) return false
  setRole(nextRole)
  return true
}
