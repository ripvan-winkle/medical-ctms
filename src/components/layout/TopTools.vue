<script setup>
import { computed, ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRouter } from 'vue-router'
import { Bell, ArrowDown, SwitchButton } from '@element-plus/icons-vue'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { userRows } from '../../data/platformManagement.js'
import NotificationDrawer from './NotificationDrawer.vue'
import { switchRoleSafely } from '../../utils/roleTransition.js'
import { isRoleSwitchLocked } from '../../utils/roleSwitchLock.js'
import { ElMessage } from 'element-plus'
import { clearDemoLogin, reloadLogin, serverAuth, signOutPublic } from '../../utils/publicAuth.js'

const props = defineProps({
  projectId: { type: [String, Object], default: '' },
  account: { type: String, default: '' }
})

// 支持传入 ref 或字符串
const projId = computed(() => props.projectId && typeof props.projectId === 'object' && 'value' in props.projectId
  ? String(props.projectId.value || '')
  : String(props.projectId || ''))
const accountRef = computed(() => props.account)

const { availableRoles, role, setRole } = useRoleManagement(projId, accountRef)

const router = useRouter()
const switchingRole = ref(false)
/** 铃铛 → 提醒信息抽屉 */
const notifVisible = ref(false)
/** 当前账号的显示名（顶栏头像与 tooltip） */
const user = computed(() => userRows.find(u => u.account === props.account) || null)
const userInitial = computed(() => (user.value?.name || props.account || '用').slice(0, 1))

async function onCommand(command) {
  if (command !== 'logout') {
    if (switchingRole.value || command === role.value || !availableRoles.value.includes(command)) return
    if (isRoleSwitchLocked()) { ElMessage.warning('操作正在处理，请稍候再切换角色'); return }
    switchingRole.value = true
    try { await switchRoleSafely(router, command, value => { if (availableRoles.value.includes(value)) setRole(value) }) }
    finally { switchingRole.value = false }
    return
  }
  if (serverAuth) {
    if (switchingRole.value) return
    switchingRole.value = true
    try {
      if (await signOutPublic()) reloadLogin()
      else ElMessage.error('退出未完成，请重试。')
    } finally { switchingRole.value = false }
    return
  }
  // 演示账号变更后，需要重新加载模块级账号状态。
  const failure = await router.push('/login')
  if (failure && !isNavigationFailure(failure, NavigationFailureType.duplicated)) return
  clearDemoLogin()
  window.location.reload()
}
</script>

<template>
  <div class="top-tools">
    <el-button text class="tool-bell" aria-label="提醒信息" :icon="Bell" @click="notifVisible = true" />
    <el-dropdown trigger="click" max-height="calc(100vh - 96px)" @command="onCommand">
      <el-button text class="el-dropdown-link ctms-account-trigger"
        :aria-label="`${user?.name || account} · ${role || '未选择角色'} · 账户与角色菜单`">
        <span class="user-badge" aria-hidden="true">{{ userInitial }}</span>
        <span class="role-name">{{ role }}</span>
        <el-icon class="role-arrow" aria-hidden="true"><ArrowDown /></el-icon>
      </el-button>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-for="r in availableRoles" :key="r" :command="r" :aria-current="r === role ? 'true' : undefined">
            {{ r }}
          </el-dropdown-item>
          <el-dropdown-item command="logout" divided>
            <el-icon><SwitchButton /></el-icon>退出登录
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>

    <NotificationDrawer v-model="notifVisible" :project-id="projId" />
  </div>
</template>

<style scoped>
.ctms-account-trigger.el-button.is-text { height: auto; padding: 0; }
.ctms-account-trigger :deep(> span) { display: flex; align-items: center; gap: var(--space-2); }
.ctms-account-trigger .user-badge {
  width: 26px;
  height: 26px;
  border: 1px solid var(--border-default);
  background: #eef3f9;
  color: var(--color-slate-700);
}
.role-arrow { font-size: 12px; }
@media (max-width: 640px) {
  .role-name, .role-arrow { display: none; }
}
.role-name {
  font-size: 13px;
  color: var(--ctms-text-1);
  margin-right: 4px;
}
.tool-bell { display: inline-flex; align-items: center; padding: 3px; border: 0; color: inherit; background: transparent; cursor: pointer; }
</style>
