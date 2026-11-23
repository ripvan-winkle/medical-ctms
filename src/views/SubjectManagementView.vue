<script setup>
import ExecutionDemoEntry from '../components/interview/ExecutionDemoEntry.vue'
import ExecutionDemoPanel from '../components/interview/ExecutionDemoPanel.vue'
import { executionDetail } from '../utils/interviewExecutionRoutes.js'
import PageBackButton from '../components/common/PageBackButton.vue'
import PageHeader from '../components/common/PageHeader.vue'
import PageFrame from '../components/common/PageFrame.vue'
import { subjectMenuItems as MENU_GROUPS, subjectMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SubjectDetailDrawer from '../components/subject-management/dialogs/SubjectDetailDrawer.vue'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import SubjectOverviewView from '../components/subject-management/views/SubjectOverviewView.vue'
import SubjectListView from '../components/subject-management/views/SubjectListView.vue'
import SubjectEnrollmentView from '../components/subject-management/views/SubjectEnrollmentView.vue'
import SubjectFunnelView from '../components/subject-management/views/SubjectFunnelView.vue'
import SubjectExitView from '../components/subject-management/views/SubjectExitView.vue'
import SubjectAuditView from '../components/subject-management/views/SubjectAuditView.vue'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'
import { useInitialView } from '../composables/useInitialView.js'
import { useSubjectManagement } from '../composables/useSubjectManagement.js'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { subjectForEdit, subjectForVisibleDetail } from '../utils/subjectEditScope.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'

const { role } = useRoleManagement()
const { riskRows, exitRows, projectSubjects, logPrivacyView } = useSubjectManagement()
const route = useRoute()
const router = useRouter()
const { projectId, projectNo } = useWorkspaceProject()
const validProject = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value))
const activeMenu = useInitialView('overview', ['overview', 'subjects', 'enrollment', 'exit', 'funnel', 'audit'])

/**
 * 试验参与者管理子菜单
 * 按试验参与者生命周期组织：执行（看人）→ 入组（看进度）→ 分析 → 合规
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 菜单角标：需关注试验参与者数 */
const groupsWithBadge = computed(() =>
  MENU_GROUPS.map(g => ({
    ...g,
    items: g.items.map(i => {
      if (i.key !== 'overview') return i
      const n = riskRows.value.length
      return n ? { ...i, badge: n, badgeType: 'warn' } : i
    })
  }))
)

/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const visibleGroups = useMenuAccess(role, 'subject', groupsWithBadge, MENU_ROLES, activeMenu)
const menuAccessible = computed(() => isMenuViewAccessible(activeMenu.value, MENU_GROUPS, visibleGroups))
const openedMenu = useRetainedMenu(activeMenu, menuAccessible)
const executionOpen = computed(() => [route.query.detail].flat().includes(executionDetail))
const detailOpen = computed(() => route.query.detail === 'subject')
const detailRecord = computed(() => detailOpen.value && typeof route.query.record === 'string' ? route.query.record : '')
const detailAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && ['overview', 'subjects', 'exit'].includes(activeMenu.value) && visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const detailSubject = computed(() => {
  if (!detailAllowed.value) return null
  const source = activeMenu.value === 'overview' ? riskRows.value : activeMenu.value === 'exit' ? exitRows.value : projectSubjects.value
  return subjectForVisibleDetail(projectSubjects.value, source, projectNo.value, detailRecord.value)
})
watch(detailSubject, row => { if (row && detailRecord.value) logPrivacyView(row) }, { immediate: true })
function showDetail(row) {
  if (!row || !detailAllowed.value || row.projectNo !== projectNo.value || !subjectForEdit(projectSubjects.value, projectNo.value, row.screenNo)) return
  router.push({ query: { ...route.query, detail: 'subject', record: row.screenNo } })
}
function closeDetail() { const { detail, record, tab, mode, fileTarget, ...query } = route.query; router.replace({ query }) }


</script>

<template>
  <div class="subject-module-page">
    <div class="platform-settings-shell project-management-shell">
      <ModuleSecondaryMenu
        title="试验参与者管理"
        :groups="visibleGroups"
        :active-key="activeMenu"
        @change="k => (activeMenu = k)"
      />
      <div class="project-secondary-content">
        <el-empty v-if="!menuAccessible" description="当前角色无权访问此页面" />
        <div v-if="openedMenu === activeMenu" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="ctms-view-content">
        <el-empty v-if="!validProject" description="当前项目不存在、编号待生成或编号不唯一，无法安全访问试验参与者数据。">
          <el-button type="primary" @click="router.push({ path: '/project', query: { view: 'project' } })">返回项目列表</el-button>
        </el-empty>
        <ExecutionDemoPanel v-if="executionOpen && validProject && menuAccessible" page="participant" />
        <div v-show="!executionOpen && !detailOpen && validProject" class="ctms-view-content">
        <ExecutionDemoEntry v-if="activeMenu === 'subjects' && !detailOpen && !executionOpen" page="participant" />
        <KeepAlive>
        <SubjectOverviewView v-if="activeMenu === 'overview'" :key="`${projectId}:overview`" @view-detail="showDetail" />
        <SubjectListView v-else-if="activeMenu === 'subjects'" :key="`${projectId}:subjects`" @view-detail="showDetail" />
        <SubjectEnrollmentView v-else-if="activeMenu === 'enrollment'" :key="`${projectId}:enrollment`" :allowed="visibleGroups.some(group => group.items.some(item => item.key === 'enrollment'))" />
        <SubjectExitView v-else-if="activeMenu === 'exit'" :key="`${projectId}:exit`" @view-detail="showDetail" />
        <SubjectFunnelView v-else-if="activeMenu === 'funnel'" :key="`${projectId}:funnel`" />
        <SubjectAuditView v-else-if="activeMenu === 'audit'" :key="`${projectId}:audit`" />
        </KeepAlive>
        </div>
        <PageFrame v-if="detailOpen && validProject" kind="workspace" class="subject-record-frame">
          <PageHeader title="试验参与者详情">
            <template #back><PageBackButton @click="closeDetail">返回</PageBackButton></template>
          </PageHeader>
          <SubjectDetailDrawer v-if="detailSubject" page :subject="detailSubject" />
          <el-empty v-else description="试验参与者不存在或当前页面不可访问" />
        </PageFrame>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.subject-module-page { width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; }
</style>
