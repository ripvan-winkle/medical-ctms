<script setup>
import InterviewRoleLink from '../components/interview/InterviewRoleLink.vue'
import { candidateContinuation } from '../utils/interviewContinuation.js'
import { executionState } from '../composables/useInterviewExecution.js'
import { replayRequested } from '../utils/interviewScenario.js'
import { executionPageAllowed } from '../utils/interviewExecution.js'
import { executionCaseMatches } from '../utils/interviewExecutionRoutes.js'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { recruitmentMenuItems as MENU_GROUPS, recruitmentMenuRoles as MENU_ROLES } from '../data/sidebarMenus.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useInitialView } from '../composables/useInitialView.js'
import RecruitmentSecondaryMenu from '../components/recruitment-management/RecruitmentSecondaryMenu.vue'
import ProjectPrescreenView from '../components/recruitment-management/views/ProjectPrescreenView.vue'
import RecruitmentScreeningView from '../components/recruitment-management/views/RecruitmentScreeningView.vue'
import RecruitmentReviewQueueView from '../components/recruitment-management/views/RecruitmentReviewQueueView.vue'
import RecruitmentMyReferralsView from '../components/recruitment-management/views/RecruitmentMyReferralsView.vue'
import RecruitmentProtocolView from '../components/recruitment-management/views/RecruitmentProtocolView.vue'
import RecruitmentCriteriaMaintainView from '../components/recruitment-management/views/RecruitmentCriteriaMaintainView.vue'
import RecruitmentAiEngineView from '../components/recruitment-management/views/RecruitmentAiEngineView.vue'
import RecruitmentOverviewView from '../components/recruitment-management/views/RecruitmentOverviewView.vue'
import RecruitmentAuditView from '../components/recruitment-management/views/RecruitmentAuditView.vue'
import RecruitmentHandoffView from '../components/recruitment-management/views/RecruitmentHandoffView.vue'
import { currentAccount } from '../data/platformManagement.js'
import { handoffState, performHandoff } from '../composables/useRecruitmentHandoff.js'
import { HANDOFF, handoffAccess, handoffRevision, handoffStatus, lookupHandoff } from '../utils/recruitmentHandoff.js'
import { ElMessage } from 'element-plus'
import RecruitmentPrescreenView from '../components/recruitment-management/views/RecruitmentPrescreenView.vue'
import RecruitmentEvidenceDemo from '../components/recruitment-management/views/RecruitmentEvidenceDemo.vue'
import { useWorkspaceProject } from '../composables/useWorkspaceProject.js'
import { candidates } from '../composables/useRecruitmentCandidates.js'
import { candidateInScope } from '../utils/recruitmentScope.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useMenuAccess, useRetainedMenu } from '../composables/useMenuAccess.js'
import { projectRows } from '../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'

// 项目外顶级模块：项目上下文不再来自路由，改由模块自身的选择器决定（仅限已立项项目）
const props = defineProps({
  /**
   * 项目内模式（2026-10-26 恢复）
   * true  = /workspace/:projectId/recruitment：项目来自路由，候选直接归本项目
   * false = /recruitment：项目外，不依赖项目（方案手动维护/导入，审核时才选项目）
   */
  scoped: { type: Boolean, default: false }
})

// 项目外候选不归属任何项目；项目内严格使用路径对应项目。
const ws = useWorkspaceProject()
const projectNo = ref('')
const scopeOpened = ref(false)
let scopeProjectId = ''
const currentScopeUnique = computed(() => hasUniqueMeetingProject(projectRows, ws.projectId.value, ws.projectNo.value))
watch([() => props.scoped, ws.projectId, ws.projectNo, currentScopeUnique], ([scoped, id, number, unique]) => {
  if (!scoped) { scopeProjectId = ''; projectNo.value = ''; scopeOpened.value = true; return }
  if (scopeProjectId !== id) { scopeProjectId = id; projectNo.value = ''; scopeOpened.value = false }
  if (!projectNo.value && unique) { projectNo.value = number; scopeOpened.value = true }
}, { immediate: true, flush: 'sync' })
const validProject = computed(() => !props.scoped || (!!projectNo.value && ws.projectNo.value === projectNo.value && hasUniqueMeetingProject(projectRows, ws.projectId.value, projectNo.value)))
watch(validProject, valid => { if (valid) scopeOpened.value = true }, { immediate: true, flush: 'sync' })
const currentProject = computed(() => props.scoped && validProject.value ? ws.currentProject.value : null)

// 当前角色由 MainLayout 初始化（user + project + role 三元权限模型）
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const evidenceOpen = computed(() => route.query.detail === 'recruitment-evidence-demo' && activeMenu.value === 'screening')
function openEvidence() { router.push({ query: { ...route.query, detail: 'recruitment-evidence-demo' } }) }
function closeEvidence() { const { detail, ...query } = route.query; router.replace({ query }) }

const activeMenu = useInitialView('screening', ['screening', 'review', 'mine', 'protocol', 'criteria', 'engine', 'overview', 'audit'])

/**
 * 智能招募子菜单。
 * 分两组：运行态（PI / CRC 等一线人员使用）与配置态（医学部 / 管理员维护）。
 * 配置类功能（纳排标准、引擎参数）不应暴露给一线招募人员，因此按角色过滤。
 */


/** 各子功能允许的角色（未列出 = 不限制） */


/** 子菜单可见性 —— 由权限矩阵派生；MENU_ROLES 仅作为原型保留角色的兜底口径 */
const groupsWithBadge = computed(() => {
  const pending = validProject.value ? candidates.value.filter(row => candidateInScope(row, projectNo.value, !props.scoped) && row.status === '待审核').length : 0
  return MENU_GROUPS.map(group => ({ ...group, items: group.items.map(item => item.key === 'review' && pending ? { ...item, badge: pending } : item) }))
})
const visibleGroups = useMenuAccess(role, 'recruitment', groupsWithBadge, MENU_ROLES, activeMenu)
const activeAllowed = computed(() => visibleGroups.value.some(group => group.items.some(item => item.key === activeMenu.value)))
const openedMenu = useRetainedMenu(activeMenu, activeAllowed)
const prescreenAllowed = computed(() => !props.scoped && activeAllowed.value && activeMenu.value === 'screening')
const prescreenOpen = computed(() => prescreenAllowed.value && route.query.detail === 'recruitment-prescreen')
const handoffContext = computed(() => ({
  scoped: props.scoped, scopeValid: validProject.value && activeAllowed.value,
  replay: replayRequested(route), day: executionState.value.day,
  projectId: ws.projectId.value, projectNo: projectNo.value,
  view: activeMenu.value, role: role.value, account: currentAccount
}))
const projectPrescreen = computed(() => props.scoped && validProject.value &&
  ws.projectId.value === HANDOFF.projectId && projectNo.value === HANDOFF.projectNo)
const projectCaseRequested = computed(() => [route.query.detail].flat().includes('project-prescreen-case'))
const handoffRequested = computed(() => [route.query.detail].flat().includes(HANDOFF.detail))
const handoffVisible = computed(() => handoffAccess(handoffContext.value))
const crcHandoff = computed(() => candidateContinuation(handoffContext.value, handoffState.value, 'CRC', 'screening'))
const handoffRouteStatus = computed(() => lookupHandoff(handoffState.value, handoffContext.value, route.query))
const hideScreening = computed(() => evidenceOpen.value || prescreenOpen.value || handoffRequested.value)
function openHandoff() {
  if (!handoffVisible.value) return
  router.push({ query: {
    ...route.query, view: activeMenu.value, detail: HANDOFF.detail, record: HANDOFF.candidate,
    rev: handoffRevision(handoffState.value)
  } })
}
function closeHandoff() {
  const { detail, record, rev, ...query } = route.query
  const destination = { path: route.path, query }
  const history = globalThis.window?.history?.state
  const previous = history?.back?.startsWith('/') ? router.resolve(history.back) : null
  if (handoffRouteStatus.value === 'current' && history?.ctmsM3Source === 'participant' && previous &&
      executionPageAllowed(handoffContext.value, 'participant') && executionCaseMatches('participant', previous)) return router.back()
  if (handoffRouteStatus.value === 'current' && previous?.fullPath === router.resolve(destination).fullPath) router.back()
  else router.replace(destination)
}
function runHandoffAction(action, reason, captured) {
  const query = route.query
  if (query.rev !== captured.rev || !performHandoff(handoffContext.value, { ...captured, action, reason, query })) {
    return ElMessage.warning('候选版本、项目或角色已变化，请从当前工作台重新打开。')
  }
  router.replace({ query: { ...query, rev: handoffRevision(handoffState.value) } })
}
function openPrescreen() {
  if (prescreenAllowed.value) router.push({ query: { ...route.query, detail: 'recruitment-prescreen' } })
}
function closePrescreen() {
  const { detail, ...query } = route.query
  const destination = { path: route.path, query }
  if (globalThis.window?.history?.state?.back === router.resolve(destination).fullPath) router.back()
  else router.replace(destination)
}


</script>

<template>
  <div class="recruitment-management-page">
    <!--
      项目上下文选择器：招募已移出项目工作区（2026-10-21），不再有「当前项目」，
      这里显式给出选择器，且**只列已立项项目**（立项阶段的项目没有生效的入排标准）。
    -->
    <!-- 项目内：项目来自路由，不可切换 -->
    <div v-if="scoped" class="rm-project-bar">
      <span class="rm-project-label">当前项目</span>
      <strong class="rm-project-fixed">{{ validProject ? `${projectNo} ${currentProject?.shortName || currentProject?.name || ''}` : '项目范围无法确认' }}</strong>
      <el-tag size="small" effect="plain" type="info" class="rm-project-tip">项目内招募 · 候选直接归本项目</el-tag>
    </div>

    <!-- 项目外：不依赖项目（方案手动维护/导入、纳排标准与项目无关、审核通过时才选项目） -->
    <div v-else class="rm-project-bar">
      <span class="rm-project-label">项目外招募</span>
      <span class="rm-project-meta">方案信息手动维护 / 外部导入 · 纳排标准与项目无关 · 审核通过时才选择项目</span>
      <el-tag size="small" effect="plain" type="warning" class="rm-project-tip">不绑定项目</el-tag>
    </div>


    <div class="platform-settings-shell project-management-shell">
      <RecruitmentSecondaryMenu
        :groups="visibleGroups"
        :active-key="activeMenu"
        @change="key => (activeMenu = key)"
      />
      <div class="project-secondary-content">
        <PageFrame v-if="!activeAllowed">
          <PageHeader title="智能患者招募" />
          <el-empty description="当前角色无权访问此页面" />
        </PageFrame>
        <div v-if="openedMenu === activeMenu" v-show="activeAllowed" :inert="!activeAllowed || undefined" class="ctms-view-content">
        <PageFrame v-if="!validProject">
          <PageHeader title="项目内招募" />
          <el-empty description="项目不存在、编号已变化或无法唯一确认；恢复原项目后可继续。" />
        </PageFrame>
        <div v-if="scopeOpened" v-show="validProject" :inert="!validProject || undefined" class="ctms-view-content">
        <KeepAlive :max="1"><RecruitmentAuditView v-if="activeMenu === 'audit'" :key="scoped ? `project:${projectNo}` : 'hospital'" :project-no="projectNo" :standalone="!scoped" /></KeepAlive>
        <div v-if="activeMenu === 'screening'" v-show="!hideScreening" :inert="hideScreening || undefined" class="ctms-view-content">
          <ProjectPrescreenView v-if="projectPrescreen" :context="handoffContext" :handoff="handoffState" @handoff="openHandoff">
            <template v-if="handoffVisible" #handoff><el-button @click="openHandoff">打开合成候选交接</el-button></template>
            <template v-else-if="crcHandoff" #handoff-entry><InterviewRoleLink :next="crcHandoff" label="打开合成候选交接" /></template>
          </ProjectPrescreenView>
          <PageFrame v-else-if="projectCaseRequested" kind="workspace">
            <PageHeader title="候选判定依据" />
            <el-empty description="此合成候选不属于当前项目范围。" />
          </PageFrame>
          <RecruitmentScreeningView v-else :project-no="projectNo" :standalone="!scoped" :scope-valid="validProject" @open-evidence="openEvidence" @open-prescreen="openPrescreen">
            <template #handoff><el-button v-if="handoffVisible" type="primary" @click="openHandoff">打开合成候选交接</el-button></template>
          </RecruitmentScreeningView>
        </div>
        <div v-else-if="activeMenu === 'review'" v-show="!handoffRequested" :inert="handoffRequested || undefined" class="ctms-view-content">
          <PageFrame v-if="projectPrescreen && route.query.detail !== 'recruitment-review'" kind="workspace">
            <PageHeader title="候选复核">
              <template #description>001 · 研究者复核队列</template>
            </PageHeader>
            <div v-if="handoffVisible" class="ctms-surface rm-handoff-entry">
              <span>{{ HANDOFF.candidate }} · {{ handoffStatus[handoffState.status] }}</span>
              <el-button @click="openHandoff">打开合成候选复核</el-button>
            </div>
            <el-empty v-else description="当前角色没有分配的 001 合成复核任务。" />
          </PageFrame>
          <RecruitmentReviewQueueView v-else :project-no="projectNo" :scoped="scoped" :scope-valid="validProject">
            <template v-if="handoffVisible" #handoff>
              <div class="rm-handoff-entry">
                <span>合成候选 {{ HANDOFF.candidate }} · {{ handoffStatus[handoffState.status] }}</span>
                <el-button @click="openHandoff">打开合成候选复核</el-button>
              </div>
            </template>
          </RecruitmentReviewQueueView>
        </div>
        <RecruitmentMyReferralsView v-else-if="activeMenu === 'mine'" :project-no="projectNo" :standalone="!scoped" />
        <RecruitmentProtocolView v-else-if="activeMenu === 'protocol'" :project-no="projectNo" :standalone="!scoped" />
        <RecruitmentCriteriaMaintainView v-else-if="activeMenu === 'criteria'" :project-no="projectNo" :standalone="!scoped" :scope-valid="validProject" />
        <RecruitmentAiEngineView v-else-if="activeMenu === 'engine'" />
        <PageFrame v-else-if="activeMenu === 'overview' && scoped" kind="overview">
          <PageHeader title="招募总览" />
          <el-empty description="现有演示汇总未按项目区分，暂无可可靠展示的项目统计" />
        </PageFrame>
        <RecruitmentOverviewView v-else-if="activeMenu === 'overview'" />
        <RecruitmentPrescreenView v-if="prescreenOpen" :key="role" :role="role" @close="closePrescreen" />
        <RecruitmentEvidenceDemo v-if="evidenceOpen" @close="closeEvidence" />
        <template v-if="handoffRequested && activeAllowed && validProject">
          <RecruitmentHandoffView v-if="handoffRouteStatus === 'current'"
            :state="handoffState" :context="handoffContext" @close="closeHandoff" @perform="runHandoffAction" />
          <PageFrame v-else kind="workspace">
            <PageHeader title="合成候选交接" />
            <el-empty :description="handoffRouteStatus === 'stale' ? '此候选版本已过期，请返回工作台打开当前版本。' : '当前项目或角色无权访问此合成候选。'">
              <el-button @click="closeHandoff">返回当前工作台</el-button>
            </el-empty>
          </PageFrame>
        </template>
        </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.recruitment-management-page { height: 100%; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
.recruitment-management-page > .platform-settings-shell { flex: 1 1 auto; height: auto; min-height: 0; }
.rm-project-bar {
  display: flex; align-items: center; gap: 10px;
  min-height: 44px; flex: 0 0 auto; padding: 8px 16px;
  background: #fff; border-bottom: 1px solid #e6e6e7;
}
.rm-handoff-entry { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; margin-bottom: 12px; }
.rm-project-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; white-space: nowrap; }
.rm-project-select { width: 320px; }
.rm-project-meta { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; }
.rm-project-tip { margin-left: auto; }
@media (max-width: 767px) {
  .rm-project-bar { flex-wrap: wrap; gap: 6px 10px; }
  .rm-project-meta { white-space: normal; min-width: 0; }
  .rm-project-tip { margin-left: 0; }
}
</style>
