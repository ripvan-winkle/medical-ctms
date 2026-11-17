<script setup>
import { startupMenuItems as startupItems } from '../data/sidebarMenus.js'
import { computed, ref } from 'vue'
import { useInitialView } from '../composables/useInitialView.js'
import StartupManagementMenu from '../components/recruitment-management/StartupManagementMenu.vue'
import ProjectArchiveView from '../components/recruitment-management/ProjectArchiveView.vue'
import ProtocolDesignView from '../components/recruitment-management/ProtocolDesignView.vue'
import InstitutionReviewView from '../components/recruitment-management/InstitutionReviewView.vue'
import EthicsReviewView from '../components/recruitment-management/EthicsReviewView.vue'
import ContractBudgetView from '../components/recruitment-management/ContractBudgetView.vue'
import StartupPrepView from '../components/recruitment-management/StartupPrepView.vue'
import StudyTeamView from '../components/recruitment-management/StudyTeamView.vue'
import PersonnelChangeView from '../components/recruitment-management/PersonnelChangeView.vue'
import HgracApprovalView from '../components/recruitment-management/HgracApprovalView.vue'
import StartupAuditView from '../components/recruitment-management/StartupAuditView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'

const activeMenu = useInitialView('project-archive', ['project-archive', 'protocol-design', 'study-team', 'personnel-change', 'institution-review', 'ethics-review', 'hgrac-approval', 'contract-budget', 'startup-prep', 'audit'])

/**
 * 启动管理（Study Start-Up）子菜单
 * 顺序按主流 CTMS 的中心启动链路：档案 → 方案 → 团队 → 机构审查 → 伦理 → 遗传办 → 合同 → 启动会
 * 「人员变更申请」紧随「研究团队」——前者是在途变更，审核通过后写入后者。
 *
 * ⚠️ 2026-10-22「中心管理」子功能已删除（需求：启动管理-中心管理功能删掉）。
 *    研究中心主数据仍在 `data/centerManagement.js`（系统平台「研究中心」在用），
 *    只是不再从启动管理进入。
 */


/** 子菜单可见性 —— 由权限矩阵派生；原型保留角色不限制 */
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'startup', startupItems, {}, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, startupItems, visibleMenus))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)

function changeMenu(key) {
  activeMenu.value = key
}

/**
 * 子页面归属父菜单（2026-10-27）
 * 「人员变更申请」是「研究团队」的子页面、不在顶部菜单里，
 * 直接切过去会导致**没有任何菜单项高亮**，用户以为点错了。
 * ⇒ 菜单高亮按别名回指父菜单，内容仍按 activeMenu 渲染。
 */
const MENU_ALIAS = { 'personnel-change': 'study-team' }
const menuActiveKey = computed(() => MENU_ALIAS[activeMenu.value] || activeMenu.value)
</script>

<template>
  <div class="project-management-page">
    <div class="platform-settings-shell project-management-shell">
      <StartupManagementMenu
        :items="visibleMenus"
        :active-key="menuActiveKey"
        @change="changeMenu"
      />
      <div class="project-secondary-content">
        <el-empty v-if="!menuAccessible" description="当前角色无权访问此页面" />
        <div v-if="openedMenu === activeMenu" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="ctms-view-content">
        <div v-if="activeMenu === 'project-archive'"><ProjectArchiveView /></div>
        <div v-else-if="activeMenu === 'protocol-design'"><ProtocolDesignView /></div>
        <div v-else-if="activeMenu === 'institution-review'"><InstitutionReviewView /></div>
        <div v-else-if="activeMenu === 'ethics-review'"><EthicsReviewView /></div>
        <div v-else-if="activeMenu === 'study-team'"><StudyTeamView @request-change="changeMenu('personnel-change')" /></div>
        <div v-else-if="activeMenu === 'personnel-change'"><PersonnelChangeView @back="changeMenu('study-team')" /></div>
        <div v-else-if="activeMenu === 'hgrac-approval'"><HgracApprovalView /></div>
        <div v-else-if="activeMenu === 'contract-budget'"><ContractBudgetView /></div>
        <div v-else-if="activeMenu === 'startup-prep'"><StartupPrepView @go="changeMenu" /></div>
        <StartupAuditView v-else-if="activeMenu === 'audit'" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.project-management-page { height: 100%; min-height: 0; overflow: hidden; }
</style>
