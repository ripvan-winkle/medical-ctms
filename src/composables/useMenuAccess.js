import { computed, ref, watch } from 'vue'
import { ROLE_LIST, MENU_PERM, canView } from '../data/roleMenuMatrix.js'

/**
 * 子菜单的角色可见性 —— 统一由 `roleMenuMatrix.js`（权限矩阵 V2）派生。
 *
 * 背景：原型此前每个视图各自维护一份 `MENU_ROLES`（子菜单 key → 角色数组），
 * 15 个视图口径不一，且与「角色管理」的角色名单长期不同步。
 * 2026-09-23 起矩阵角色统一走矩阵，**只有矩阵未覆盖的原型保留角色**才用旧口径兜底。
 *
 * @param {string} moduleKey 模块 key（= 页面 key 的前缀，如 `startup`）
 * @param {string} subKey    子菜单 key（如 `study-team`）
 * @returns {string} `startup.study-team`
 */
export const pageKeyOf = (moduleKey, subKey) => `${moduleKey}.${subKey}`

/** 取「数组」或「computed 包装的数组」的实际值 */
const unwrap = (source) =>
  (source && typeof source === 'object' && 'value' in source) ? source.value : source

/** 把「分组菜单」或「扁平菜单」统一拍平成 items 数组 */
const flattenItems = (list) => {
  if (!Array.isArray(list)) return []
  return list.every((x) => x && Array.isArray(x.items)) ? list.flatMap((x) => x.items) : list
}

/** 已列菜单遵守可见性；未列菜单保留原有隐藏深链行为。 */
export function isMenuViewAccessible(key, source, visible) {
  const listed = flattenItems(unwrap(source)).some(item => item.key === key)
  return !listed || flattenItems(unwrap(visible)).some(item => item.key === key)
}

/** 保留曾获准打开的当前页；不可访问的新页不会被提前挂载。 */
export function useRetainedMenu(key, accessible) {
  const opened = ref('')
  watch([key, accessible], ([current, allowed]) => {
    if (allowed) opened.value = current
    else if (opened.value !== current) opened.value = ''
  }, { immediate: true, flush: 'sync' })
  return opened
}

/** 单个子菜单是否对当前角色可见 */
export function keepItem(current, moduleKey, item, legacyMenuRoles = {}) {
  if (!current) return true
  if (ROLE_LIST.includes(current)) {
    const pageKey = pageKeyOf(moduleKey, item.key)
    // ⚠️ 矩阵里没有登记的页面（新加的、尚未纳入矩阵）⇒ **不限制**，
    //    避免「新加子视图但忘了登记矩阵」变成静默隐藏。
    if (!(pageKey in MENU_PERM)) return true
    return canView(pageKey, current)
  }
  // 原型保留角色（不在这版矩阵里）：沿用该视图原有的 MENU_ROLES 口径（未列出 = 不限制）
  const allow = legacyMenuRoles[item.key]
  return !allow || allow.includes(current)
}

/**
 * 当前子视图被权限挡掉时，自动切到第一个可见项。
 *
 * 🔴 **只有「该子视图存在于菜单里、但对当前角色不可见」时才跳走。**
 *    菜单里根本没有的页面（源码里「暂时隐藏」的，只能靠深链 / 按钮进入，如
 *    `?view=personnel-change`）**必须保持不动** —— 否则会破坏深链。
 *    2026-09-23 踩过：一开始写成「不在可见列表里就跳」，结果所有 `?view=` 深链
 *    都被弹回默认页，`verify_personnel_change` 全红。
 *
 * @param {import('vue').Ref<string>} activeMenu 当前子视图 key
 * @param {import('vue').ComputedRef} visible 过滤后的菜单
 * @param {Array|import('vue').ComputedRef<Array>} source 未过滤的原始菜单（判断「是否存在于菜单」）
 */
function useMenuRedirect(activeMenu, visible, source) {
  watch([visible, activeMenu], ([list]) => {
    const keys = flattenItems(list).map((i) => i.key)
    const allKeys = flattenItems(unwrap(source)).map((i) => i.key)
    if (!allKeys.includes(activeMenu.value)) return
    if (keys.length && !keys.includes(activeMenu.value)) activeMenu.value = keys[0]
  }, { immediate: true })
}

/**
 * 分组菜单过滤（`[{ label, items: [{ key, label }] }]`）。
 *
 * @param {import('vue').Ref<string>} role `useRoleManagement()` 的 `role`
 * @param {string} moduleKey 模块 key
 * @param {Array|import('vue').ComputedRef<Array>} groupsSource 菜单分组（可直接传 computed）
 * @param {Object} [legacyMenuRoles] 原型保留角色的旧口径：`{ 子菜单key: [角色...] }`
 * @param {import('vue').Ref<string>} [activeMenu] 传入则自动注册「不可见就跳走」的 watch
 * @returns {import('vue').ComputedRef<Array>} 过滤后的分组（空分组会被移除）
 */
export function useMenuAccess(role, moduleKey, groupsSource, legacyMenuRoles = {}, activeMenu = null) {
  const visible = computed(() => {
    const current = role.value
    const groups = unwrap(groupsSource)
    if (!Array.isArray(groups)) return []
    return groups
      .map((g) => ({ ...g, items: (g.items || []).filter((i) => keepItem(current, moduleKey, i, legacyMenuRoles)) }))
      .filter((g) => g.items.length > 0)
  })
  if (activeMenu) useMenuRedirect(activeMenu, visible, groupsSource)
  return visible
}

/**
 * 单层菜单过滤（`[{ key, label }]`），返回过滤后的数组。
 * 参数含义同 `useMenuAccess`。
 */
export function useMenuAccessFlat(role, moduleKey, itemsSource, legacyMenuRoles = {}, activeMenu = null) {
  const visible = computed(() => {
    const current = role.value
    const items = unwrap(itemsSource)
    if (!Array.isArray(items)) return []
    return items.filter((i) => keepItem(current, moduleKey, i, legacyMenuRoles))
  })
  if (activeMenu) useMenuRedirect(activeMenu, visible, itemsSource)
  return visible
}
