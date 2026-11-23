<script setup>
import ExecutionDemoEntry from '../components/interview/ExecutionDemoEntry.vue'
import ExecutionDemoPanel from '../components/interview/ExecutionDemoPanel.vue'
import { executionDetail } from '../utils/interviewExecutionRoutes.js'
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { visitMenuItems as MENU_GROUPS, visitMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useInitialView } from '../composables/useInitialView.js'
import VisitSecondaryMenu from '../components/visit-management/VisitSecondaryMenu.vue'
import VisitOverviewView from '../components/visit-management/views/VisitOverviewView.vue'
import VisitScheduleView from '../components/visit-management/views/VisitScheduleView.vue'
import VisitCalendarView from '../components/visit-management/views/VisitCalendarView.vue'
import VisitTimelineView from '../components/visit-management/views/VisitTimelineView.vue'
import VisitComplianceView from '../components/visit-management/views/VisitComplianceView.vue'
import VisitWindowRuleView from '../components/visit-management/views/VisitWindowRuleView.vue'
import VisitActivityView from '../components/visit-management/views/VisitActivityView.vue'
import VisitConfigView from '../components/visit-management/views/VisitConfigView.vue'
import Phase1VisitView from '../components/visit-management/views/Phase1VisitView.vue'
import VisitAuditView from '../components/visit-management/views/VisitAuditView.vue'
import VisitRecordDialog from '../components/visit-management/dialogs/VisitRecordDialog.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, useRetainedMenu } from '../composables/useMenuAccess.js'
import { useVisitManagement } from '../composables/useVisitManagement.js'
import { defaultRolePermissionKeys } from '../data/platformManagement.js'

const { role } = useRoleManagement()
const { kpis, navRequest, validScope, workspaceProjectNo, projectVisits, projectGroups, projectVersions, saveRecord, navigateTo } = useVisitManagement()
const route = useRoute()
const router = useRouter()
const recordEditor = ref(null)
const activeMenu = useInitialView('overview', ['overview', 'schedule', 'calendar', 'timeline', 'compliance', 'windowRule', 'activity', 'config', 'phase1', 'audit'])

/** 视图间的跳转参数（如从日历跳到轨迹时带上 screenNo） */
const navParams = computed(() => ({ keyword: String(route.query.visitKeyword || ''), screenNo: String(route.query.visitScreenNo || '') }))

/** 响应子视图发起的跳转（navigateTo） */
watch(navRequest, req => {
  if (!req) return
  const { detail, record, mode, tab, visitKeyword, visitScreenNo, ...query } = route.query
  router.push({ query: { ...query, view: req.view, ...(req.params?.keyword ? { visitKeyword: req.params.keyword } : {}), ...(req.params?.screenNo ? { visitScreenNo: req.params.screenNo } : {}) } })
})

/**
 * 访视管理子菜单
 * 按 GCP 访视管理要求组织，分三组：
 *  执行（日常做业务）→ 分析（看质量）→ 配置（改规则）
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 菜单角标：超窗 / 临期数量，引导到「访视计划」处理 */
const groupsWithBadge = computed(() => {
  const { overdue, soon } = kpis.value
  return MENU_GROUPS.map(g => ({
    ...g,
    items: g.items.map(i => {
      if (i.key !== 'overview') return i
      if (overdue) return { ...i, badge: overdue, badgeType: 'danger' }
      if (soon) return { ...i, badge: soon, badgeType: 'warn' }
      return i
    })
  }))
})

/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'visit', groupsWithBadge, MENU_ROLES, activeMenu)
const menuAccessible = computed(() => {
  const isListed = MENU_GROUPS.some(group => group.items.some(item => item.key === activeMenu.value))
  return !isListed || visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value))
})
const viewAvailable = computed(() => validScope.value && menuAccessible.value)
const openedMenu = useRetainedMenu(activeMenu, viewAvailable)
const executionOpen = computed(() => [route.query.detail].flat().includes(executionDetail))
const detailOpen = computed(() => route.query.detail === 'visit-record')
const detailAllowed = computed(() => validScope.value && ['overview', 'schedule', 'calendar', 'timeline'].includes(activeMenu.value) && visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const detailMode = computed(() => ['view', 'edit'].includes(String(route.query.mode)) ? String(route.query.mode) : 'view')
const recordKey = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const selectedVisit = computed(() => {
  if (!detailOpen.value || !detailAllowed.value || !recordKey.value) return null
  const matches = projectVisits.value.filter(row => String(row.id) === recordKey.value)
  return matches.length === 1 ? matches[0] : null
})
const canEditVisit = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('visit.schedule.edit'))
const openedVisit = ref(null), openedProject = ref(''), openedRole = ref(''), openedSnapshot = ref('')
const detailMounted = ref(false)
let detailIdentity = ''
watch([detailOpen, () => route.path, activeMenu, recordKey, detailMode, selectedVisit, canEditVisit], ([open, path, menu, record, mode, visit]) => {
  if (!open) { detailIdentity = ''; detailMounted.value = false; openedVisit.value = null; return }
  const identity = JSON.stringify([path, menu, record, mode])
  if (detailIdentity && detailIdentity !== identity) { detailIdentity = ''; detailMounted.value = false; openedVisit.value = null }
  if (detailIdentity || !visit || (mode === 'edit' && !canEditVisit.value)) return
  detailIdentity = identity
  openedVisit.value = visit
  openedProject.value = workspaceProjectNo.value
  openedRole.value = role.value
  openedSnapshot.value = JSON.stringify(visit)
  detailMounted.value = true
}, { immediate: true, flush: 'sync' })
const detailCurrent = computed(() => detailMounted.value && !!selectedVisit.value && String(selectedVisit.value.id) === String(openedVisit.value?.id) && openedProject.value === workspaceProjectNo.value && (detailMode.value !== 'edit' || (canEditVisit.value && openedRole.value === role.value && JSON.stringify(selectedVisit.value) === openedSnapshot.value)))
const groupOptions = computed(() => [...new Set(projectGroups.value.map(group => group.name).filter(Boolean))])
const versionOptions = computed(() => [...new Set(projectVersions.value.map(version => version.version).filter(Boolean))])
function closeVisit() {
  const { detail, record, mode, tab, ...query } = route.query
  router.replace({ query })
}
function editVisit() { if (!canEditVisit.value || !detailCurrent.value) return; router.push({ query: { ...route.query, mode: 'edit' } }) }
function canOpenMenu(key) { return visibleGroups.value.some(group => group.items.some(item => item.key === key)) }
function goVisitContext(view) {
  if (!selectedVisit.value || !canOpenMenu(view)) return
  const screenNo = selectedVisit.value.screenNo
  navigateTo(view, view === 'timeline' ? { screenNo } : { keyword: screenNo })
}
function saveVisit(payload) {
  if (!detailCurrent.value || detailMode.value !== 'edit' || !canEditVisit.value || !saveRecord(selectedVisit.value, payload)) return ElMessage.warning('访视不存在或不属于当前项目')
  recordEditor.value?.markSaved()
  ElMessage.success('访视信息已保存')
  closeVisit()
}


</script>

<template>
  <div class="visit-management-page">
    <div class="platform-settings-shell project-management-shell">
      <VisitSecondaryMenu :groups="visibleGroups" :active-key="activeMenu" @change="k => (activeMenu = k)" />
      <div class="project-secondary-content">
        <ExecutionDemoPanel v-if="executionOpen && viewAvailable" page="visit" />
        <div v-show="executionOpen ? !viewAvailable : !detailOpen" class="visit-view-underlay">
        <ExecutionDemoEntry v-if="activeMenu === 'schedule' && viewAvailable && !detailOpen && !executionOpen" page="visit" />
        <el-empty v-if="!validScope || !menuAccessible" :description="!validScope ? '当前项目不存在、编号待生成或编号不唯一，无法安全访问访视数据。' : '当前角色无权访问该访视页面。'">
          <el-button v-if="!validScope" type="primary" @click="router.push({ path: '/project', query: { view: 'project' } })">返回项目列表</el-button>
        </el-empty>
        <KeepAlive :max="1"><VisitScheduleView v-if="validScope && menuAccessible && activeMenu === 'schedule'" :key="String(route.params.projectId)" :initial-keyword="navParams.keyword || ''" /></KeepAlive>
        <KeepAlive :max="1"><VisitCalendarView v-if="validScope && menuAccessible && activeMenu === 'calendar'" :key="String(route.params.projectId)" /></KeepAlive>
        <KeepAlive :max="1"><VisitTimelineView v-if="validScope && menuAccessible && activeMenu === 'timeline'" :key="String(route.params.projectId)" :initial-screen-no="navParams.screenNo || ''" /></KeepAlive>
        <div v-if="openedMenu === activeMenu && activeMenu !== 'activity'" v-show="viewAvailable" :inert="!viewAvailable || undefined" class="visit-view-underlay">
        <VisitOverviewView v-if="activeMenu === 'overview'" />
        <VisitComplianceView v-else-if="activeMenu === 'compliance'" />
        <VisitWindowRuleView v-else-if="activeMenu === 'windowRule'" />
        <VisitConfigView v-else-if="activeMenu === 'config'" :available="viewAvailable" />
        <Phase1VisitView v-else-if="activeMenu === 'phase1'" />
        <VisitAuditView v-else-if="activeMenu === 'audit'" />
        </div>
        <VisitActivityView v-if="openedMenu === activeMenu && activeMenu === 'activity'" v-show="viewAvailable" :inert="!viewAvailable || undefined" />
        </div>
        <PageFrame v-if="detailOpen" kind="workspace" class="visit-record-page">
          <PageHeader :title="detailMode === 'edit' ? '修改访视' : '访视详情'">
            <template #back><PageBackButton @click="closeVisit">返回访视列表</PageBackButton></template>
          </PageHeader>
          <VisitRecordDialog v-if="detailMounted" v-show="detailCurrent" :inert="!detailCurrent || undefined" :key="`${recordKey}-${detailMode}`" ref="recordEditor" :visit="openedVisit" :mode="detailMode" :can-edit="canEditVisit" :group-options="groupOptions" :version-options="versionOptions" @close="closeVisit" @edit="editVisit" @save="saveVisit" />
          <el-empty v-if="!detailCurrent" :description="detailMounted && detailMode === 'edit' ? '项目、角色或访视已变化，草稿已保留；恢复原上下文后可继续。' : '访视不存在、编号不唯一或当前角色无权访问'" />
          <div v-if="detailCurrent && detailMode === 'view' && activeMenu === 'calendar'" class="visit-context-actions">
            <el-button v-if="canOpenMenu('timeline')" @click="goVisitContext('timeline')">查看试验参与者轨迹</el-button>
            <el-button v-if="canOpenMenu('schedule')" @click="goVisitContext('schedule')">在访视计划中筛选</el-button>
          </div>
        </PageFrame>
      </div>
    </div>
  </div>
</template>

<style scoped>
.visit-management-page { height: 100%; min-height: 0; overflow: hidden; }
.visit-view-underlay { height: 100%; min-height: 0; }
.visit-record-page { height: 100%; min-height: 0; overflow: auto; }
.visit-context-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.visit-context-actions :deep(.el-button + .el-button) { margin-left: 0; }
</style>
