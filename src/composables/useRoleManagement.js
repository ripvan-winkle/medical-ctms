import { ref, computed, watch } from 'vue'
import { getUserProjectRoles, getUserRoleInProject, currentAccount, ALL_ROLE_NAMES } from '../data/platformManagement.js'

/**
 * 可选角色列表 = 「系统平台 · 角色管理」里启用的全部角色（roleRows 派生）。
 * ⚠️ 原先这里硬编码了 13 个角色，与 roleRows 的 27 个**长期不一致**
 *    （`getUserProjectRoles` 的兜底注释还写着「与 allRoles 保持一致」）。
 *    2026-09-23 改为直接从 ALL_ROLE_NAMES 派生 —— 新增角色只需改 roleRows。
 */
const allRoles = ALL_ROLE_NAMES

/**
 * 角色管理 store（全局单例，支持跨组件共享状态）
 */
const store = {
  projectId: ref(''),
  account: ref(currentAccount),
  currentRole: ref(getUserRoleInProject(currentAccount, '')),

  init(projectId, account) {
    this.projectId.value = projectId || ''
    this.account.value = account || currentAccount
    const role = getUserRoleInProject(this.account.value, this.projectId.value)
    this.currentRole.value = role
  },

  setRole(newRole) {
    localStorage.setItem('ctms_current_role', newRole)
    this.currentRole.value = newRole
  }
}

/**
 * 角色管理 composable（响应式绑定到 store）
 *
 * CTMS 采用 user + project + role 三元权限模型。
 * 同一个用户在不同的项目中可以拥有不同的角色。
 *
 * @param {string|import('vue').Ref} [projectId] - 当前项目 ID（可传 ref 或字符串）
 * @param {string|import('vue').Ref} [account]   - 当前用户账号
 */
export function useRoleManagement(projectId, account) {
  const valueOf = value => (value && typeof value === 'object' && 'value' in value) ? value.value : value
  // 如果传入了具体值，初始化 store（适用于首次挂载）
  if (projectId !== undefined && account !== undefined) {
    store.init(String(valueOf(projectId) || ''), valueOf(account))
  }

  // 监听外部传入的 projectId 变化（处理路由切换场景）
  watch(
    () => (projectId && typeof projectId === 'object' && 'value' in projectId) ? projectId.value : String(projectId || ''),
    (newPid) => {
      store.init(newPid, store.account.value)
    }
  )

  // 监听外部传入的 account 变化
  watch(
    () => (account && typeof account === 'object' && 'value' in account) ? account.value : String(account || ''),
    (newAcc) => {
      store.init(store.projectId.value, newAcc)
    }
  )

  // 使用 computed 而非 readonly(getter)：
  // availableRoles 每次调用 getUserProjectRoles 返回新数组，readonly() 无法正确追踪变化；
  // computed 会缓存结果并在依赖（store.account / store.projectId）变化时重新求值。
  return {
    roles: computed(() => allRoles),
    availableRoles: computed(() => getUserProjectRoles(store.account.value, store.projectId.value)),
    role: store.currentRole,
    setRole: store.setRole.bind(store)
  }
}
