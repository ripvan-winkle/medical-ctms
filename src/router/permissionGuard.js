import { getFilteredModules, getFilteredPlatformNav, canAccessHospitalRecruitment } from '../data/modules.js'
import { getUserRoleInProject, currentAccount } from '../data/platformManagement.js'

/**
 * 工作区模块的**路由级**权限守卫
 *
 * 背景：模块可见性此前只体现在**顶部导航**上（`getFilteredModules(role)`），
 * 直接输 URL 仍能打开无权访问的模块 —— 导航级权限不是权限。
 *
 * 本守卫把同一份 `roleModules` 配置用到路由层，保证「导航里看不到的，
 * 直接输 URL 也进不去」。
 *
 * ⚠️ 配置来源只有一个：`data/modules.js` 的 `roleModules`。
 *    这里不重复维护一份，避免两处不一致。
 */

/** workspace 下真实存在的模块 segment（与 router 的 children 对齐） */
export const WORKSPACE_SEGMENTS = [
  'workbench', 'startup', 'meeting', 'subject', 'visit', 'followup', 'drug',
  'sample', 'finance', 'quality', 'remote', 'safety', 'document', 'closing',
  // 2026-10-26：项目内招募恢复（项目外 /recruitment 仍保留，两者定位不同）
  'recruitment'
]

/** 从路径里解析出 projectId 与 segment；非 workspace 模块路径返回 null */
export function parseWorkspacePath(path) {
  const m = String(path || '').match(/^\/workspace\/([^/]+)\/([^/?#]+)/)
  if (!m) return null
  const [, projectId, segment] = m
  if (!WORKSPACE_SEGMENTS.includes(segment)) return null
  return { projectId, segment }
}

/**
 * 判断某角色能否访问某 segment。
 * 配置缺失（角色未在 roleModules 中）时**放行** —— 宁可少拦，不可误拦导致进不去系统。
 */
export function canAccessSegment(role, segment) {
  if (!role) return true
  const allowed = getFilteredModules(role).map(x => x.key)
  if (!allowed.length) return true
  return allowed.includes(segment)
}

/** 该角色第一个可访问的 segment（用于越权时兜底跳转，优先工作台） */
export function firstAllowedSegment(role) {
  const allowed = getFilteredModules(role).map(x => x.key)
  if (allowed.includes('workbench')) return 'workbench'
  return allowed[0] || 'workbench'
}

/* --------------------------------------------------------------------------
 * 项目外顶级路由守卫
 *
 * 🔴 2026-10-21「智能患者招募」移出工作区后**必须补这一段**：
 *    原守卫只认 `/workspace/:projectId/<segment>`，顶级路由一律 `return true` 放行。
 *    招募涉及患者敏感信息，导航里看不到的角色若直接输 `/recruitment` 就能进
 *    ⇒ 等于「导航级权限」而非真权限（与引入本守卫要解决的问题完全相同）。
 * -------------------------------------------------------------------------- */

/** 需要守卫的项目外模块路由 → 其权限模块 key */
const TOP_LEVEL_GUARDS = {
  '/system-home': 'system-home',
  '/recruitment': 'recruitment',
  '/drug-batch': 'drug-batch',
  '/finance-overview': 'finance-overview'
}

/** 从路径解析出项目外模块的模块 key；不在守卫清单内返回 null */
export function parseTopLevelPath(path) {
  const clean = String(path || '').split('?')[0].toLowerCase().replace(/\/+$/, '') || '/'
  return TOP_LEVEL_GUARDS[clean] || null
}

/** 某角色能否访问该顶级模块（与 `getFilteredPlatformNav` 同口径） */
export function canAccessTopLevel(role, moduleKey) {
  if (moduleKey === 'system-home') return role === '系统管理员'
  if (moduleKey === 'recruitment') return canAccessHospitalRecruitment(role)
  if (!role) return true
  return getFilteredPlatformNav(role).some(x => x.key === moduleKey)
}

/**
 * 路由守卫主体。返回 true 放行，返回路由对象则重定向。
 * 抽成纯函数便于测试。
 */
export function resolveGuard(to, { role } = {}) {
  const parsed = parseWorkspacePath(to.path)
  if (parsed) {
    const current = role === undefined ? getUserRoleInProject(currentAccount, parsed.projectId) : role
    if (canAccessSegment(current, parsed.segment)) return true
    // 越权 → 回该角色第一个可访问的模块，并带上被拒的 segment 供页面提示
    return {
      path: `/workspace/${parsed.projectId}/${firstAllowedSegment(current)}`,
      query: { denied: parsed.segment }
    }
  }

  // 项目外顶级路由（如 /recruitment）
  const topKey = parseTopLevelPath(to.path)
  if (!topKey) return true
  const current = role === undefined ? getUserRoleInProject(currentAccount, '') : role
  if (canAccessTopLevel(current, topKey)) return true
  // 越权 → 回项目列表页（顶级页里最通用的一站），并带上被拒模块供页面提示
  return { path: '/project', query: { denied: topKey } }
}

/** 兼容旧的平台子视图链接；字典已有独立页面，不能留在空的容器中。 */
export function normalizePlatformDictionaryRoute(to) {
  if (to.path !== '/platform') return null
  const query = to.query || {}
  const view = Object.hasOwn(query, 'view') ? query.view : query.menu
  if (view !== 'drugDictionary') return null
  const { view: _view, menu: _menu, ...rest } = query
  return { path: '/platform/drug-dictionary', query: rest, hash: to.hash || '', replace: true }
}

export function normalizeHospitalRecruitmentRoute(to) {
  if (parseTopLevelPath(to.path.toLowerCase()) !== 'recruitment') return null
  const { detail, record } = to.query
  const query = {}
  if (detail === 'recruitment-prescreen' || detail === 'recruitment-evidence-demo') query.detail = detail
  if (detail === 'recruitment-query-case' && typeof record === 'string') Object.assign(query, { detail, record })
  if (to.path === '/recruitment' && Object.keys(query).length === Object.keys(to.query).length) return null
  return { path: '/recruitment', query, hash: to.hash, replace: true }
}

export function installPermissionGuard(router) {
  router.beforeEach(to => {
    const access = resolveGuard(to)
    if (access !== true) return access
    return normalizePlatformDictionaryRoute(to) || normalizeHospitalRecruitmentRoute(to) || true
  })
  return router
}
