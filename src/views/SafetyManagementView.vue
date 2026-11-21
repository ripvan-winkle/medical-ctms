<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { safetyMenuItems as MENU_GROUPS, safetyMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SafetyDetailDrawer from '../components/safety-management/dialogs/SafetyDetailDrawer.vue'
import SafetyProcessDialog from '../components/safety-management/dialogs/SafetyProcessDialog.vue'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { scopedSafetyEvent, safetyProcessEvent } from '../utils/safetyEventScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import SafetyOverviewView from '../components/safety-management/views/SafetyOverviewView.vue'
import SafetyEventView from '../components/safety-management/views/SafetyEventView.vue'
import SafetySaeView from '../components/safety-management/views/SafetySaeView.vue'
import SafetySusarView from '../components/safety-management/views/SafetySusarView.vue'
import SafetyAuditView from '../components/safety-management/views/SafetyAuditView.vue'
import ReportTemplateView from '../components/safety-management/views/ReportTemplateView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, useRetainedMenu } from '../composables/useMenuAccess.js'
import { useInitialView } from '../composables/useInitialView.js'
import { useSafetyManagement, syncFromEngine } from '../composables/useSafetyManagement.js'
import { defaultRolePermissionKeys } from '../data/platformManagement.js'

const { role } = useRoleManagement()
const { records, selected, processAction, kpis, riskRecords, projectRecords, saeRows, susarRows, dsurRows, logPrivacyView } = useSafetyManagement()
const route = useRoute()
const router = useRouter()
const activeMenu = useInitialView('overview', ['overview', 'events', 'sae', 'susar', 'audit', 'reportTemplate'])
const { projectId, projectNo } = useWorkspaceProject()

/**
 * 安全事件子菜单
 * 按安全性工作流组织：执行（看事件）→ 上报（看时限）→ 合规（留痕）
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 菜单角标：超时限事件数（监管红线，优先提示） */
const groupsWithBadge = computed(() =>
  MENU_GROUPS.map(g => ({
    ...g,
    items: g.items.map(i => {
      if (i.key !== 'overview') return i
      if (kpis.value.overdue) return { ...i, badge: kpis.value.overdue, badgeType: 'danger' }
      if (riskRecords.value.length) return { ...i, badge: riskRecords.value.length, badgeType: 'warn' }
      return i
    })
  }))
)

/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'safety', groupsWithBadge, MENU_ROLES, activeMenu)
const activeAllowed = computed(() => visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const openedMenu = useRetainedMenu(activeMenu, activeAllowed)
const detailOpen = computed(() => route.query.detail === 'safety')
const detailRecord = computed(() => detailOpen.value ? String(route.query.record || '') : '')
const detailAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && ['overview', 'events', 'sae', 'susar'].includes(activeMenu.value) && visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const detailEvent = computed(() => {
  if (!detailAllowed.value) return null
  const source = activeMenu.value === 'overview' ? riskRecords.value : activeMenu.value === 'sae' ? saeRows.value : activeMenu.value === 'susar' ? [...susarRows.value, ...dsurRows.value] : projectRecords.value
  const row = scopedSafetyEvent(records.value, projectNo.value, detailRecord.value)
  return row && source.includes(row) ? row : null
})
watch(detailEvent, row => { if (row && detailRecord.value) logPrivacyView(row) }, { immediate: true })
const processOpen = computed(() => route.query.detail === 'safety-process')
const processKey = computed(() => String(route.query.record || ''))
const processSource = computed(() => {
  const allowed = hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value))
  return safetyProcessEvent(records.value, projectNo.value, processKey.value, activeMenu.value, allowed)
})
const processForm = ref(null), processSaving = ref(false), processSnapshot = ref(''), processProject = ref(''), processRole = ref('')
const retainedProcessRecord = shallowRef(null)
const processSessionKey = computed(() => JSON.stringify([projectId.value, activeMenu.value, processKey.value]))
let initializedProcess = ''
const processAvailable = computed(() => !!processSource.value && initializedProcess === processSessionKey.value && processProject.value === projectNo.value && retainedProcessRecord.value === processSource.value)
const processStale = computed(() => !!retainedProcessRecord.value && initializedProcess === processSessionKey.value && JSON.stringify(retainedProcessRecord.value) !== processSnapshot.value)
const processEditable = computed(() => processAvailable.value && !processStale.value && role.value === processRole.value && (defaultRolePermissionKeys[role.value] || []).includes(`safety.${activeMenu.value}.edit`))
const processDisplayRecord = computed(() => {
  if (initializedProcess !== processSessionKey.value) return null
  return processStale.value ? JSON.parse(processSnapshot.value) : retainedProcessRecord.value
})
watch([processOpen, processSessionKey, () => !!processSource.value], ([open]) => {
  if (!open) { initializedProcess = ''; retainedProcessRecord.value = null; return }
  if (!processSource.value) return
  const key = processSessionKey.value
  if (initializedProcess === key) return
  initializedProcess = key; retainedProcessRecord.value = processSource.value; processProject.value = projectNo.value; processRole.value = role.value; processSnapshot.value = JSON.stringify(processSource.value)
}, { immediate: true })
function processPreflight() {
  return processEditable.value && processProject.value === projectNo.value && JSON.stringify(processSource.value) === processSnapshot.value ? true : '项目、权限或安全事件已变化，请重新打开'
}
function showProcess(row) {
  if (!row || scopedSafetyEvent(records.value, projectNo.value, row.eventNo) !== row) return
  router.push({ query: { ...route.query, detail: 'safety-process', record: row.eventNo } })
}
function closeProcess() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
async function handleProcessAction(payload) {
  let check = processPreflight()
  if (check !== true || processSaving.value) return ElMessage.warning(check === true ? '正在处理，请稍候' : check)
  const discardFollowup = payload.type !== 'saveFollowup' && processForm.value?.followupDirty
  const discardApproval = processForm.value?.approvalDirty
  if (discardFollowup || discardApproval) {
    try { await ElMessageBox.confirm('当前有未保存的随访或审批内容，继续将丢弃这些内容。', '确认继续', { type: 'warning', confirmButtonText: '继续', cancelButtonText: '返回' }) } catch { return }
    check = processPreflight()
    if (check !== true || processSaving.value) return ElMessage.warning('事件或权限已变化，请重新检查')
  }
  const row = processSource.value
  selected.value = row; processSaving.value = true
  let succeeded = false
  try {
    succeeded = await processAction(payload) === true
    if (succeeded) {
      processSnapshot.value = JSON.stringify(row)
      if (payload.type === 'saveFollowup' || discardFollowup) processForm.value?.markBaseline()
      if (discardApproval) processForm.value?.markApprovalBaseline()
    }
  } finally { processSaving.value = false }
  if (succeeded) { await nextTick(); closeProcess() }
}
async function handleEngineProcessed(payload) {
  if (processPreflight() !== true || processSaving.value) return ElMessage.warning('事件已变化或正在处理，流程结果未自动回写，请重新打开核对')
  const row = processSource.value
  processSaving.value = true
  try {
    await syncFromEngine(row, payload?.instance || null)
    if (processSource.value === row) processSnapshot.value = JSON.stringify(row)
  } finally { processSaving.value = false }
}
const removeBusyGuard = router.beforeEach((to, from) => {
  if (to.fullPath !== from.fullPath && processOpen.value && (processSaving.value || processForm.value?.busy)) { ElMessage.warning('流程正在处理，请稍候'); return false }
  return true
})
onBeforeUnmount(removeBusyGuard)

function showDetail(row) { router.push({ query: { ...route.query, detail: 'safety', record: row.eventNo } }) }
function closeDetail() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }


</script>

<template>
  <div class="safety-management-page">
    <div class="platform-settings-shell project-management-shell">
      <ModuleSecondaryMenu
        title="安全事件"
        :groups="visibleGroups"
        :active-key="activeMenu"
        @change="k => (activeMenu = k)"
      />
      <div class="project-secondary-content">
        <PageFrame v-if="!activeAllowed"><PageHeader title="安全事件" /><el-empty description="当前角色无权访问此页面" /></PageFrame>
        <div v-if="openedMenu === activeMenu" v-show="activeAllowed" :inert="!activeAllowed || undefined" class="ctms-view-content">
        <div v-show="!detailOpen && !processOpen" class="ctms-view-content">
        <KeepAlive>
        <SafetyOverviewView v-if="activeMenu === 'overview'" :key="`${projectId}:overview`" @view-detail="showDetail" />
        <SafetyEventView v-else-if="activeMenu === 'events'" :key="`${projectId}:events`" @view-detail="showDetail" @view-process="showProcess" />
        <SafetySaeView v-else-if="activeMenu === 'sae'" :key="`${projectId}:sae`" @view-detail="showDetail" @view-process="showProcess" />
        <SafetySusarView v-else-if="activeMenu === 'susar'" :key="`${projectId}:susar`" @view-detail="showDetail" @view-process="showProcess" />
        <SafetyAuditView v-else-if="activeMenu === 'audit'" :key="`${projectId}:audit`" />
        </KeepAlive>
        <ReportTemplateView v-if="activeMenu === 'reportTemplate'" />
        </div>
        <SafetyProcessDialog v-if="processOpen" :key="processSessionKey" ref="processForm" :model-value="true" :available="processAvailable" :editable="processEditable" :stale="processStale" :saving="processSaving" :record="processDisplayRecord" :preflight="processPreflight" @update:model-value="closeProcess" @action="handleProcessAction" @processed="handleEngineProcessed" />
        <PageFrame v-if="detailOpen" kind="workspace" class="oversight-detail-frame">
          <PageHeader title="安全事件详情">
            <template #back><PageBackButton @click="closeDetail">返回</PageBackButton></template>
          </PageHeader>
          <SafetyDetailDrawer v-if="detailEvent" page :record="detailEvent" />
          <el-empty v-else description="安全事件不存在或当前页面不可访问" />
        </PageFrame>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.oversight-detail-frame { height: 100%; overflow: auto; }
.safety-management-page { height: 100%; min-height: 0; overflow: hidden; }
</style>
