<script setup>
import ExecutionDemoEntry from '../components/interview/ExecutionDemoEntry.vue'
import ExecutionDemoPanel from '../components/interview/ExecutionDemoPanel.vue'
import { executionDetail } from '../utils/interviewExecutionRoutes.js'
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { drugMenuItems as menuItems } from '../data/sidebarMenus.js'
import { computed, ref, watch } from 'vue'
import { useInitialView } from '../composables/useInitialView.js'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { inventoryBatchForScope } from '../utils/drugScope.js'
import { drugInventoryRows } from '../data/drugManagement.js'
import StrategySourcesDemo from '../components/drug-management/views/StrategySourcesDemo.vue'
import { isProjectStrategyView } from '../data/dispensingStrategyDemo.js'
import DrugDetailDrawer from '../components/drug-management/dialogs/DrugDetailDrawer.vue'
import DrugDisplayTable from '../components/drug-management/DrugDisplayTable.vue'
import DrugSecondaryMenu from '../components/drug-management/DrugSecondaryMenu.vue'
import DrugFlowView from '../components/drug-management/views/DrugFlowView.vue'
import DrugInventoryView from '../components/drug-management/views/DrugInventoryView.vue'
import DrugWarningView from '../components/drug-management/views/DrugWarningView.vue'
import DrugReportView from '../components/drug-management/views/DrugReportView.vue'
import DrugAuditView from '../components/drug-management/views/DrugAuditView.vue'
import DrugPackagingSpecView from '../components/drug-management/views/DrugPackagingSpecView.vue'
import DrugBlindingView from '../components/drug-management/views/DrugBlindingView.vue'
import DrugProjectDrugsView from '../components/drug-management/views/DrugProjectDrugsView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'

const router = useRouter()
const route = useRoute()
const { projectId, projectNo } = useWorkspaceProject()
const resolvedProject = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const editingDrug = computed(() => [
  'drug-receive-create', 'drug-issue', 'drug-recover', 'drug-return', 'drug-isolate', 'drug-isolate-dispose',
  'drug-report-upload', 'drug-blinding-edit', 'drug-packaging-edit', 'project-drug-edit'
].includes(route.query.detail))
const retainedProjectNo = ref(resolvedProject.value ? projectNo.value : '')
const retainedProjectId = ref(resolvedProject.value ? projectId.value : '')
const validProject = computed(() => resolvedProject.value && (!editingDrug.value || retainedProjectId.value !== projectId.value || !retainedProjectNo.value || retainedProjectNo.value === projectNo.value))
// Once opened, keep the workspace mounted so a transient invalid context does
// not discard an in-progress form. Invalid contexts are hidden and read-only.
const hasOpenedProject = ref(validProject.value)
watch([resolvedProject, projectId, projectNo, editingDrug], ([valid, id, number, editing]) => {
  if (valid && (!editing || retainedProjectId.value !== id || !retainedProjectNo.value)) {
    hasOpenedProject.value = true
    retainedProjectId.value = id
    retainedProjectNo.value = number
  }
}, { flush: 'sync' })

/**
 * 药品管理子菜单
 * 按 GCP 2020 试验用药品管理要求组织：
 * 包装规格备案 → 设盲包装 → 接收 → 库存 → 发放 → 回收 → 退回/销毁 → 预警 → 隔离 → 质检报告
 *
 * 「包装规格备案」「设盲包装」是**用药品之前的准备**（对应机构 CTMS 手册 9.2 / 9.3），
 * 所以排在接收之前 —— 规格没备案、盲底没设好，药品不该进机构。
 */



const activeMenu = useInitialView('overview', ['overview', 'trialdrugs', 'packaging', 'blinding', 'receive', 'inventory', 'dispense', 'recover', 'return', 'warning', 'isolate', 'report', 'audit'])
/** 子菜单可见性 —— 由权限矩阵派生；原型保留角色不限制 */
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'drug', menuItems, {}, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, menuItems, visibleMenus))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)
const strategyVisible = computed(() => isProjectStrategyView(activeMenu.value, route.query.detail))
function openStrategy() { if (validProject.value) { const { k15filter, k15project, k15spec, ...query } = route.query; router.push({ query: { ...query, detail: 'strategy-demo' } }) } }
const executionOpen = computed(() => [route.query.detail].flat().includes(executionDetail))
const movementPage = computed(() => activeMenu.value === 'recover' ? 'recover' : 'dispense')
const detailOpen = computed(() => route.query.detail === 'drug')
const detailRecord = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const detailAllowed = computed(() => validProject.value && ['overview', 'inventory'].includes(activeMenu.value) && visibleMenus.value.some(item => item.key === activeMenu.value))
const detailDrug = computed(() => detailAllowed.value && detailRecord.value ? inventoryBatchForScope(drugInventoryRows, projectNo.value, detailRecord.value) : null)
function showDetail(row) { if (row?.id != null) router.push({ query: { ...route.query, detail: 'drug', record: String(row.id) } }) }
function closeDetail() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }


/**
 * 药品字典属于平台级主数据，统一在「系统平台 → 药品字典」维护。
 * 此处不再重复实现一份弹窗（原先 DrugDictionaryDialog 与 DrugDictionaryView
 * 为同一功能的两套实现，已去重保留平台页面），菜单项改为跳转。
 */
function changeMenu(key) {
  if (key === 'dictionary') {
    router.push('/platform/drug-dictionary')
    return
  }
  activeMenu.value = key
}
</script>

<template>
  <div class="project-management-page">
    <div class="platform-settings-shell project-management-shell">
      <DrugSecondaryMenu
        :items="visibleMenus"
        :active-key="activeMenu"
        @change="changeMenu"
      />
      <div class="project-secondary-content">
        <el-empty v-if="!menuAccessible" description="当前角色无权访问此页面" />
        <div v-if="openedMenu === activeMenu && hasOpenedProject" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="ctms-view-content">
        <ExecutionDemoPanel v-if="executionOpen && validProject && menuAccessible" :key="movementPage" :page="movementPage" />
        <div v-show="validProject && !executionOpen && !detailOpen && !strategyVisible" :inert="!validProject || undefined" class="ctms-view-content">
        <PageFrame v-show="activeMenu === 'overview'" class="drug-overview-frame">
          <PageHeader title="药品总览">
            <template #actions><el-button @click="openStrategy">查看合成策略来源</el-button><span class="strategy-note">合成样例 · 只读</span></template>
          </PageHeader>
          <KeepAlive :max="1"><DrugDisplayTable v-if="activeMenu === 'overview'" :key="String(route.params.projectId)" class="drug-overview-panel" @view-detail="showDetail" /></KeepAlive>
        </PageFrame>
        <KeepAlive :max="1"><DrugInventoryView v-if="activeMenu === 'inventory'" :key="String(route.params.projectId)" :project-valid="validProject" :retained-project-no="retainedProjectNo" @view-detail="showDetail" /></KeepAlive>

        <DrugPackagingSpecView v-if="activeMenu === 'packaging'" />
        <DrugBlindingView v-else-if="activeMenu === 'blinding'" />

        <!-- 试验用药目录：定义本项目用到药品字典里的哪些药（项目级） -->
        <DrugProjectDrugsView v-else-if="activeMenu === 'trialdrugs'" />

        <!-- 流转类子页：接收 / 发放 / 回收 / 退回 / 隔离（项目内只处理当前项目） -->
        <div v-else-if="['dispense','recover'].includes(activeMenu)">
          <ExecutionDemoEntry v-if="!detailOpen && !executionOpen && validProject" :page="movementPage" />
          <DrugFlowView :key="activeMenu" :flow-key="activeMenu" :project-valid="validProject" :retained-project-no="retainedProjectNo" />
        </div>
        <DrugFlowView
          v-else-if="['receive', 'return', 'isolate'].includes(activeMenu)"
          :key="activeMenu"
          :flow-key="activeMenu"
          :project-valid="validProject"
          :retained-project-no="retainedProjectNo"
        />

        <DrugWarningView v-else-if="activeMenu === 'warning'" :project-valid="validProject" :retained-project-no="retainedProjectNo" />
        <DrugReportView v-else-if="activeMenu === 'report'" />
        <DrugAuditView v-else-if="activeMenu === 'audit'" />

        <!-- 药品字典：弹窗形式，关闭后回到总览 -->
        <div v-else-if="activeMenu === 'dictionary'" class="drug-dict-hint">
          <el-empty description="药品字典以弹窗形式打开" :image-size="90">
            <el-button type="primary" @click="dictionaryVisible = true">打开药品字典</el-button>
          </el-empty>
        </div>
        </div>
        <StrategySourcesDemo v-if="validProject && strategyVisible && activeMenu === 'overview'" :project-no="projectNo" />
        <PageFrame v-if="validProject && detailOpen" kind="workspace" class="drug-overview-frame">
          <PageHeader title="药品全流程记录">
            <template #back><PageBackButton @click="closeDetail">返回</PageBackButton></template>
          </PageHeader>
          <DrugDetailDrawer v-if="detailDrug" page :drug="detailDrug" />
          <el-empty v-else description="药品批次不存在、编号不唯一或当前页面不可访问" />
        </PageFrame>
        </div>
        <el-empty v-if="menuAccessible && !validProject" :description="hasOpenedProject && editingDrug ? '项目上下文已变化，草稿已保留；请恢复原项目后继续' : '当前项目不存在、项目编号已变更或无法唯一确认，无法查看药品数据'" />
      </div>
    </div>

  </div>
</template>

<style scoped>
.drug-overview-frame { height: 100%; overflow: auto; }
.drug-overview-panel { flex: 1 0 270px; min-height: 0; }
.drug-dict-hint { display: flex; align-items: center; justify-content: center; min-height: 400px; }
.strategy-note { font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); }
</style>
