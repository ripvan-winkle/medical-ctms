<script setup>
import { sampleMenuItems as MENU_GROUPS, sampleMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { useInitialView } from '../composables/useInitialView.js'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SampleSecondaryMenu from '../components/sample-management/SampleSecondaryMenu.vue'
import SampleOverviewView from '../components/sample-management/views/SampleOverviewView.vue'
import SampleInventoryView from '../components/sample-management/views/SampleInventoryView.vue'
import SampleChainView from '../components/sample-management/views/SampleChainView.vue'
import SampleDisposalView from '../components/sample-management/views/SampleDisposalView.vue'
import SampleComplianceView from '../components/sample-management/views/SampleComplianceView.vue'
import SampleExportView from '../components/sample-management/views/SampleExportView.vue'
import SampleAuditView from '../components/sample-management/views/SampleAuditView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess } from '../composables/useMenuAccess.js'

const { role } = useRoleManagement()
const route = useRoute()
const activeMenu = useInitialView('overview', MENU_GROUPS.flatMap(group => group.items.map(item => item.key)))

/**
 * 生物样本管理子菜单。
 * 法规依据：《人类遗传资源管理条例实施细则》（科技部令第 21 号，2023-07-01 施行）
 * 分三组：样本管理（运行态）/ 合规与处置 / 审计。
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'sample', MENU_GROUPS, MENU_ROLES, activeMenu)

</script>

<template>
  <div class="sample-management-page">
    <div class="platform-settings-shell project-management-shell">
      <SampleSecondaryMenu :groups="visibleGroups" :active-key="activeMenu" @change="k => (activeMenu = k)" />
      <div class="project-secondary-content">
        <KeepAlive :max="1"><SampleInventoryView v-if="activeMenu === 'inventory'" :key="String(route.params.projectId)" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'inventory'))" /></KeepAlive>
        <SampleOverviewView v-if="activeMenu === 'overview'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'overview'))" />
        <SampleChainView v-else-if="activeMenu === 'chain'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'chain'))" />
        <SampleDisposalView v-else-if="activeMenu === 'disposal'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'disposal'))" />
        <SampleComplianceView v-else-if="activeMenu === 'compliance'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'compliance'))" />
        <SampleExportView v-else-if="activeMenu === 'export'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'export'))" />
        <SampleAuditView v-else-if="activeMenu === 'audit'" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'audit'))" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.sample-management-page { height: 100%; min-height: 0; overflow: hidden; }
</style>
