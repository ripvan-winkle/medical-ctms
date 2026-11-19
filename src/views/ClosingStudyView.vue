<script setup>
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { computed } from 'vue'
import { closingMenuItems as menuItems } from '../data/sidebarMenus.js'
import { useInitialView } from '../composables/useInitialView.js'
import ClosingSecondaryMenu from '../components/closing-study/ClosingSecondaryMenu.vue'
import ClosingAuditView from '../components/closing-study/views/ClosingAuditView.vue'
import ProjectStageView from '../components/closing-study/views/ProjectStageView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'

/**
 * 「项目阶段管理」的内容与「项目管理 → 项目列表 → 详情」抽屉同源（共用 ProjectDetailPanel），
 * 覆盖阶段流转、里程碑跟踪与团队分工；项目生命周期末段的「结题关中心」「归档管理」
 * 以页签形式并入本页 —— 它们本就是「阶段」主线的展开，拆成平级子菜单反而把主线切断了。
 */


const activeMenu = useInitialView('stage', ['stage', 'audit'])
/** 子菜单可见性 —— 由权限矩阵派生；原型保留角色不限制 */
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'closing', menuItems, {}, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, menuItems, visibleMenus))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)
function changeMenu(key) {
  activeMenu.value = key
}
</script>

<template>
  <div class="project-management-page">
    <div class="platform-settings-shell project-management-shell">
      <ClosingSecondaryMenu
        :items="visibleMenus"
        :active-key="activeMenu"
        @change="changeMenu"
      />
      <div class="project-secondary-content">
        <PageFrame v-if="!menuAccessible"><PageHeader title="阶段与关中心" /><el-empty description="当前角色无权访问此页面" /></PageFrame>
        <div v-if="openedMenu === activeMenu" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="ctms-view-content">
        <ProjectStageView v-if="activeMenu === 'stage'" />
        <ClosingAuditView v-else-if="activeMenu === 'audit'" />
        </div>
      </div>
    </div>
  </div>
</template>

