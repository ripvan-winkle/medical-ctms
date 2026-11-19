<script setup>
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { documentMenuItems as MENU_GROUPS, documentMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, ref } from 'vue'
import { useInitialView } from '../composables/useInitialView.js'
import DocumentFileManager from '../components/document-management/DocumentFileManager.vue'
import DocumentAuditView from '../components/document-management/views/DocumentAuditView.vue'
import DocumentPermissionView from '../components/document-management/views/DocumentPermissionView.vue'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, useRetainedMenu } from '../composables/useMenuAccess.js'

const { role } = useRoleManagement()
const activeMenu = useInitialView('files', ['files', 'permission', 'audit'])

/**
 * 文档管理子菜单
 * ⚠️ 根类名用 document-module-page（不是旧的 document-management-page）——
 * 后者在 global.css 里有两条按旧结构写的规则，复用会误伤新布局。
 */


/** 各子功能允许的角色 */


/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'document', MENU_GROUPS, MENU_ROLES, activeMenu)
const activeAllowed = computed(() => visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const openedMenu = useRetainedMenu(activeMenu, activeAllowed)
</script>

<template>
  <div class="document-module-page">
    <div class="platform-settings-shell project-management-shell">
      <ModuleSecondaryMenu
        title="文档管理"
        :groups="visibleGroups"
        :active-key="activeMenu"
        @change="k => (activeMenu = k)"
      />
      <div class="project-secondary-content">
        <PageFrame v-if="!activeAllowed"><PageHeader title="文档管理" /><el-empty description="当前角色无权访问此页面" /></PageFrame>
        <div v-if="openedMenu === activeMenu" v-show="activeAllowed" :inert="!activeAllowed || undefined" class="ctms-view-content">
        <DocumentFileManager v-if="activeMenu === 'files'" />
        <DocumentPermissionView v-else-if="activeMenu === 'permission'" />
        <DocumentAuditView v-else-if="activeMenu === 'audit'" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.document-module-page { width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; }
</style>
