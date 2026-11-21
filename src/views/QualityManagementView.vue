<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { qualityMenuItems as MENU_GROUPS, qualityMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import QualityDetailDrawer from '../components/quality-management/dialogs/QualityDetailDrawer.vue'
import QualityIssueDetail from '../components/quality-management/QualityIssueDetail.vue'
import { personalTasks } from '../data/personalTasks.js'
import { qualitySopTemplates } from '../data/qualityManagement.js'
import QualitySecondaryMenu from '../components/quality-management/QualitySecondaryMenu.vue'
import QualityOverviewView from '../components/quality-management/views/QualityOverviewView.vue'
import QualityTaskView from '../components/quality-management/views/QualityTaskView.vue'
import QualityPlanView from '../components/quality-management/views/QualityPlanView.vue'
import QualityMonitoringView from '../components/quality-management/views/QualityMonitoringView.vue'
import AuditRecordView from '../components/quality-management/views/AuditRecordView.vue'
import QualityIssueView from '../components/quality-management/views/QualityIssueView.vue'
import QualityTrackView from '../components/quality-management/views/QualityTrackView.vue'
import QualityStatsView from '../components/quality-management/views/QualityStatsView.vue'
import QualityProblemConfigView from '../components/quality-management/views/QualityProblemConfigView.vue'
import QualitySopView from '../components/quality-management/views/QualitySopView.vue'
import QualityAuditChecklistView from '../components/quality-management/views/QualityAuditChecklistView.vue'
import QualityAuditView from '../components/quality-management/views/QualityAuditView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'
import { useInitialView } from '../composables/useInitialView.js'
import { useQualityManagement, scanDataTriggers } from '../composables/useQualityManagement.js'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { scopedQualityIssue } from '../utils/qualityIssueContext.js'

const { role } = useRoleManagement()
const { kpis, trackTaskNo, clearTrackFocus, auditFocusNo, clearAuditFocus, workspaceProjectNo, projectRecords, riskRecords, issueRows } = useQualityManagement()

/**
 * 进入质控模块即**自动**巡检一次（模拟系统定时任务）
 *
 * 访视未完成 / 药品近效期·低库存 ⇒ 按匹配的质控计划自动生成任务。
 * 幂等：同一条来源本会话内只生成一次（刷新页面重置，方便反复演示）。
 * 真实系统里应由「访视完成」「库存变更」这类事件驱动，而不是进页面才扫。
 */
onMounted(() => {
  const created = scanDataTriggers(workspaceProjectNo.value)
  if (created.length) {
    ElMessage.success(`系统巡检：自动生成 ${created.length} 条质控任务（${created.map(t => t.taskNo).join('、')}）`)
  }
})

/**
 * 其它视图请求跳到「整改跟踪」（如质控任务页的「回复问题 / 问题跟踪」）或「稽查记录」
 * （如整改跟踪里点到稽查发现项 —— 它不能就地整改，会绕过 CAPA 与有效性验证）。
 * 通过 activeMenu 发起路由切换，待守卫确认后再更新界面。
 */
watch(trackTaskNo, v => { if (v) activeMenu.value = 'tracking' })
watch(auditFocusNo, v => { if (v) activeMenu.value = 'auditRecord' })

/** 离开目标子页时清掉跨视图筛选，避免下次进来还带着旧任务 */
function changeMenu(key) {
  activeMenu.value = key
}
/**
 * 允许的 view key 白名单。
 *
 * ⚠️ 加/减子视图必须**同步改三处**：MENU_GROUPS 的 key · 这里的白名单 · 模板里的 v-else-if 分支。
 * 白名单漏项 ⇒ `?view=xxx` 深链**静默回落到默认页**（不报错、不白屏）。
 *
 * ⚠️ 白名单漏项 ⇒ `?view=xxx` 深链会**静默回落默认页**，所以加/删子菜单要同步改这里。
 */
const activeMenu = useInitialView('overview', [
  'overview', 'tasks', 'plans', 'monitoring', 'auditRecord',
  'issues', 'tracking', 'stats', 'problemConfig', 'sop', 'auditChecklist', 'audit'
])

// Only clear focus after the destination is committed; a rejected leave keeps the editor intact.
watch(activeMenu, key => {
  if (key !== 'tracking') clearTrackFocus()
  if (key !== 'auditRecord') clearAuditFocus()
})

/**
 * 质控管理子菜单
 * 按质控工作流组织：执行（做核查）→ 整改（闭环问题）→ 分析 → 配置
 *
 * ⚠️「监查记录」已重新设计并恢复（原「监查稽查」）：
 *    监查与质控任务**同源**（都进 `qualityRows`），因为下游闭环完全一样 ——
 *    发现项 → 问题台账 → 整改回复 → 复核关闭 → 报告 → 留痕。
 *    差别只在上游检查形态：质控走 SOP Checklist，监查走 **SDV 源数据核查 + 监查访视**。
 *    原先那张独立的 `qualityMonitoringRows`（外部来访计划）已并入监查任务 ——
 *    "接待计划"与"检查记录"本来就是同一次监查的两面，分两张表必然两张皮。
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 菜单角标：逾期任务数，引导到「质控任务」处理 */
const groupsWithBadge = computed(() =>
  MENU_GROUPS.map(g => ({
    ...g,
    items: g.items.map(i => {
      if (i.key !== 'overview') return i
      if (kpis.value.overdue) return { ...i, badge: kpis.value.overdue, badgeType: 'danger' }
      if (kpis.value.rectifying) return { ...i, badge: kpis.value.rectifying, badgeType: 'warn' }
      return i
    })
  }))
)

/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'quality', groupsWithBadge, MENU_ROLES, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, MENU_GROUPS, visibleGroups))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)
const route = useRoute()
const router = useRouter()
const { projectId } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
const issueDetailOpen = computed(() => route.query.detail === 'quality-issue')
const detailOpen = computed(() => route.query.detail === 'quality' || issueDetailOpen.value)
const detailRecord = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const detailAllowed = computed(() => validScope.value && ['overview', 'tasks', 'issues', 'tracking'].includes(activeMenu.value) && visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const detailTask = computed(() => {
  if (!detailAllowed.value || issueDetailOpen.value || !detailRecord.value) return null
  const source = activeMenu.value === 'overview' ? riskRecords.value : ['issues', 'tracking'].includes(activeMenu.value) ? issueRows.value.filter(row => activeMenu.value !== 'tracking' || row.status !== '已关闭') : projectRecords.value
  if (!source.some(row => String(row.taskNo) === detailRecord.value)) return null
  const matches = projectRecords.value.filter(row => String(row.taskNo) === detailRecord.value)
  return matches.length === 1 ? matches[0] : null
})
const detailIssue = computed(() => {
  if (!issueDetailOpen.value || !detailAllowed.value || !['issues', 'tracking'].includes(activeMenu.value) || typeof route.query.finding !== 'string') return null
  const hit = scopedQualityIssue(projectRecords.value, workspaceProjectNo.value, detailRecord.value, route.query.finding)
  if (!hit) return null
  const matches = issueRows.value.filter(row => row.task === hit.task && String(row.uid) === route.query.finding && (activeMenu.value !== 'tracking' || row.status !== '已关闭'))
  return matches.length === 1 ? { ...matches[0], owner: hit.item.owner || matches[0].owner, dueDate: hit.item.dueDate || matches[0].dueDate } : null
})
function showDetail(row) { if (row?.taskNo) router.push({ query: { ...route.query, detail: 'quality', record: row.taskNo, finding: undefined } }) }
function showIssue(row) {
  if (!detailAllowed.value || !['issues', 'tracking'].includes(activeMenu.value) || !row?.taskNo || row.uid == null) return
  const hit = scopedQualityIssue(projectRecords.value, workspaceProjectNo.value, row.taskNo, row.uid)
  if (!hit || hit.task !== row.task || (activeMenu.value === 'tracking' && row.status === '已关闭')) return
  router.push({ query: { ...route.query, detail: 'quality-issue', record: row.taskNo, finding: String(row.uid) } })
}
const returnsToPersonalTask = computed(() => {
  if (route.query.view !== 'tasks' || !detailTask.value) return false
  const previous = typeof window === 'undefined' ? null : window.history.state?.back
  if (typeof previous !== 'string') return false
  const target = router.resolve(previous)
  return target.path === '/my' && personalTasks.some(task =>
    task.id === target.query.task && String(task.projectId) === String(projectId.value) &&
    task.qualityTask === detailRecord.value)
})
function closeDetail() {
  if (returnsToPersonalTask.value) {
    router.back()
    return
  }
  const { detail, record, finding, tab, mode, ...query } = route.query
  router.replace({ query })
}

</script>

<template>
  <div class="quality-management-page">
    <div class="platform-settings-shell project-management-shell">
      <QualitySecondaryMenu :groups="visibleGroups" :active-key="activeMenu" @change="changeMenu" />
      <div class="project-secondary-content">
        <PageFrame v-if="!menuAccessible"><PageHeader title="质控管理" /><el-empty description="当前角色无权访问此页面" /></PageFrame>
        <div v-if="openedMenu === activeMenu" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="ctms-view-content">
        <div v-show="!detailOpen" class="ctms-view-content">
        <KeepAlive :max="1"><QualityTaskView v-if="activeMenu === 'tasks'" :key="String(route.params.projectId)" @view-detail="showDetail" /></KeepAlive>
        <KeepAlive :max="1"><QualityIssueView v-if="activeMenu === 'issues'" :key="String(route.params.projectId)" @view-detail="showIssue" /></KeepAlive>
        <QualityOverviewView v-if="activeMenu === 'overview'" @view-detail="showDetail" />
        <QualityPlanView v-else-if="activeMenu === 'plans'" />
        <!-- 监查稽查：暂时隐藏（菜单与白名单已注释），分支保留以便恢复 -->
        <QualityMonitoringView v-else-if="activeMenu === 'monitoring'" />
        <AuditRecordView v-else-if="activeMenu === 'auditRecord'" />
        <QualityTrackView v-else-if="activeMenu === 'tracking'" @view-detail="showIssue" />
        <QualityStatsView v-else-if="activeMenu === 'stats'" />
        <QualityProblemConfigView v-else-if="activeMenu === 'problemConfig'" />
        <QualitySopView v-else-if="activeMenu === 'sop'" />
        <QualityAuditChecklistView v-else-if="activeMenu === 'auditChecklist'" />
        <QualityAuditView v-else-if="activeMenu === 'audit'" />
        </div>
        <PageFrame v-if="detailOpen" kind="workspace" class="oversight-detail-frame">
          <PageHeader :title="issueDetailOpen ? '质控问题详情' : '质控任务详情'">
            <template #back><PageBackButton @click="closeDetail">{{ returnsToPersonalTask ? '返回我的任务' : '返回' }}</PageBackButton></template>
          </PageHeader>
          <template v-if="issueDetailOpen">
            <QualityIssueDetail v-if="detailIssue" :issue="detailIssue" @view-task="showDetail(detailIssue.task)" />
            <el-empty v-else description="质控问题不存在、所属项目不匹配或当前页面不可访问" />
          </template>
          <template v-else>
            <QualityDetailDrawer v-if="detailTask" page :record="detailTask" :sop-templates="qualitySopTemplates" />
            <el-empty v-else description="质控任务不存在、编号不唯一或当前页面不可访问" />
          </template>
        </PageFrame>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.oversight-detail-frame { height: 100%; overflow: auto; }
.quality-management-page { height: 100%; min-height: 0; overflow: hidden; }
</style>
