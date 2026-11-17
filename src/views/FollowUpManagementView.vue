<script setup>
import { followupMenuItems as MENU_GROUPS, followupMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed } from 'vue'
import { useInitialView } from '../composables/useInitialView.js'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import FollowUpTaskList from '../components/followup-management/FollowUpTaskList.vue'
import FollowUpPlanView from '../components/followup-management/FollowUpPlanView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess } from '../composables/useMenuAccess.js'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'

const activeMenu = useInitialView('planned', ['planned', 'unplanned', 'plan'])

/**
 * 随访任务管理子菜单
 * 分计划内 / 计划外两类；原「访视管理 → 访视计划」里的随访暂时保留，本模块是任务视角。
 */


/** 各子功能允许的角色（未列出 = 不限制；矩阵角色仍由 roleMenuMatrix 决定） */


const { role } = useRoleManagement()
const { projectId } = useWorkspaceProject()
const visibleGroups = useMenuAccess(role, 'followup', MENU_GROUPS, MENU_ROLES, activeMenu)
</script>

<template>
  <div class="followup-management-page">
    <div class="platform-settings-shell project-management-shell">
      <ModuleSecondaryMenu
        title="随访任务管理"
        :groups="visibleGroups"
        :active-key="activeMenu"
        @change="k => (activeMenu = k)"
      />
      <div class="project-secondary-content">
        <FollowUpPlanView v-if="activeMenu === 'plan'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'plan'))" />
        <KeepAlive>
        <FollowUpTaskList
          v-if="activeMenu !== 'plan'"
          :key="`${projectId}:${activeMenu}`"
          :type="activeMenu === 'planned' ? '计划内' : '计划外'"
          :allowed="visibleGroups.some(group => group.items.some(item => item.key === activeMenu))"
        />
        </KeepAlive>
      </div>
    </div>
  </div>
</template>

<style scoped>
.followup-management-page { height: 100%; min-height: 0; overflow: hidden; }
</style>
