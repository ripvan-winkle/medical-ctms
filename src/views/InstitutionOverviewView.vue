<script setup>
import InterviewScenarioSummary from '../components/interview/InterviewScenarioSummary.vue'
import { interviewScenario } from '../composables/useInterviewExecution.js'
import PageBackButton from '../components/common/PageBackButton.vue'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { CircleCheck, Document, FolderOpened, WarningFilled } from '@element-plus/icons-vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { projectRows } from '../data/projectManagement.js'
import { orgDemoTasks, orgStages, orgProjectsForKeyword, orgTaskForVisibleProjects, orgTargetProject } from '../data/institutionOverviewDemo.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { getUserRoleInProject, currentAccount } from '../data/platformManagement.js'
import { canAccessSegment } from '../router/permissionGuard.js'
import { roleChangeDestination } from '../utils/roleTransition.js'
const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const keyword = computed({ get: () => typeof route.query.q === 'string' ? route.query.q : '', set: q => update({ q: q || undefined }) })
const stage = computed(() => typeof route.query.stage === 'string' ? route.query.stage : '')
const detail = computed(() => Object.hasOwn(route.query, 'task'))
const keywordProjects = computed(() => orgProjectsForKeyword(keyword.value).map(item =>
  item.projectNo === 'CTMS-2026-001' ? { ...item, stage: interviewScenario.value.projectPhase } : item))
const visibleProjects = computed(() => keywordProjects.value.filter(p => !stage.value || p.stage === stage.value))
const visibleTasks = computed(() => orgDemoTasks.filter(t => visibleProjects.value.some(p => p.projectNo === t.projectNo)))
const metrics = computed(() => {
  const projects = visibleProjects.value
  const tasks = visibleTasks.value
  const closing = projects.filter(p => p.stage === '关中心阶段')
  const missingSources = tasks.filter(task => !task.source)
  return [
    { label: '机构待办', value: tasks.length, note: `${tasks.filter(task => task.status === '待复核').length} 条待复核`, icon: CircleCheck, tone: 'warning' },
    { label: '项目样本', value: projects.length, note: `${projects.filter(p => p.stage === '实施阶段').length} 个在实施阶段`, icon: FolderOpened, tone: 'success' },
    { label: '关中心项目', value: closing.length, note: `${tasks.filter(task => closing.some(p => p.projectNo === task.projectNo)).length} 条相关待办`, icon: Document, tone: 'primary' },
    { label: '待办来源缺失', value: missingSources.length, note: `涉及 ${new Set(missingSources.map(task => task.projectNo)).size} 个项目`, icon: WarningFilled, tone: 'danger' }
  ]
})
const selected = computed(() => orgTaskForVisibleProjects(route.query.task, visibleProjects.value))
const project = computed(() => selected.value && visibleProjects.value.find(p => p.projectNo === selected.value.projectNo))
const target = computed(() => orgTargetProject(selected.value, projectRows))
const targetRoute = computed(() => target.value ? { path: '/project', query: { view: 'project', detail: 'project', record: String(target.value.id) } } : null)
const denied = computed(() => targetRoute.value && roleChangeDestination(router.resolve(targetRoute.value), role.value))
const interviewProject = computed(() => projectRows.find(item => item.projectNo === 'CTMS-2026-001'))
const interviewRoute = computed(() => {
  const item = interviewProject.value
  if (!item || !hasUniqueMeetingProject(projectRows, item.id, item.projectNo) ||
      !canAccessSegment(getUserRoleInProject(currentAccount, item.id), 'workbench')) return null
  return { path: `/workspace/${item.id}/workbench` }
})
function update(patch) { router.replace({ path: '/org-overview', query: { ...route.query, ...patch } }) }
function selectStage(value) { update({ stage: stage.value === value ? undefined : value }) }
function reset() { router.replace({ path: '/org-overview', query: {} }) }
function open(task) { router.push({ path: '/org-overview', query: { ...route.query, task: task.id } }) }
function back() { const { task, ...query } = route.query; router.replace({ path: '/org-overview', query }) }
function openProject() {
  if (!orgTargetProject(selected.value, projectRows)) return ElMessage.warning('目标项目不存在、编号不唯一或不匹配，请核对')
  if (denied.value) return ElMessage.warning('当前角色无法访问项目详情')
  router.push(targetRoute.value)
}
</script>
<template>
  <div class="org-scroll ctms-framed-route"><PageFrame :kind="detail ? 'management' : 'overview'">
    <PageHeader :title="detail ? '机构待办 · 来源详情' : '机构总览'"><template #description><DemoScopeBadge label="固定样本 · 只读" />模拟项目与待办 · 仅展示固定样本，不代表真实机构归属或审批结论。</template><template #back v-if="detail"><PageBackButton @click="back">返回机构总览</PageBackButton></template></PageHeader>
    <template v-if="!detail">
      <section v-if="interviewRoute" class="ctms-surface org-feature" aria-label="继续项目 001">
        <div><h2>{{ interviewProject.shortName || interviewProject.name }}</h2><p>{{ interviewProject.projectNo }}</p><InterviewScenarioSummary /></div>
        <el-button type="primary" @click="router.push(interviewRoute)">进入 001 项目工作台</el-button>
      </section>
      <section class="org-metrics" aria-label="当前筛选概览">
        <el-card v-for="metric in metrics" :key="metric.label" class="org-metric" :class="`is-${metric.tone}`" shadow="never">
          <div class="org-metric-summary">
            <span class="org-metric-icon" aria-hidden="true"><el-icon><component :is="metric.icon" /></el-icon></span>
            <div>
              <div class="org-metric-label">{{ metric.label }}</div>
              <strong class="org-metric-value">{{ metric.value }}</strong>
            </div>
          </div>
          <p class="org-metric-note">{{ metric.note }}</p>
        </el-card>
      </section>
      <div class="ctms-surface org-filter"><el-input v-model="keyword" clearable placeholder="搜索项目编号或简称" aria-label="搜索项目编号或简称" /><el-button @click="reset">重置</el-button><span>关键词匹配 {{ keywordProjects.length }} 个项目；阶段数量基于关键词结果。</span></div>
      <div class="org-stages" role="group" aria-label="按项目阶段筛选">
        <el-button v-for="item in orgStages" :key="item" :type="stage === item ? 'primary' : 'default'" :aria-pressed="stage === item" @click="selectStage(item)">
          {{ item }} · {{ keywordProjects.filter(p => p.stage === item).length }}
        </el-button>
      </div>
      <section class="ctms-surface org-panel"><h2>项目明细</h2><p>当前阶段：{{ stage || '全部阶段' }} · 共 {{ visibleProjects.length }} 个项目</p><el-empty v-if="!visibleProjects.length" description="没有符合条件的项目" /><TableScrollRegion v-else label="机构项目明细">
        <el-table data-ctms-table-id="institution-overview-projects" :data="visibleProjects" row-key="id" size="small">
          <el-table-column prop="projectNo" label="项目编号" min-width="150" />
          <el-table-column prop="shortName" label="项目简称" min-width="180" />
          <el-table-column prop="stage" label="阶段" min-width="120" />
        </el-table>
      </TableScrollRegion></section>
      <section class="ctms-surface org-panel"><h2>机构待办</h2><p>跟随项目筛选 · 共 {{ visibleTasks.length }} 条模拟事项</p><el-empty v-if="!visibleTasks.length" description="没有符合条件的机构待办" /><TableScrollRegion v-else label="机构待办">
        <el-table data-ctms-table-id="institution-overview-tasks" :data="visibleTasks" row-key="id" size="small">
          <el-table-column prop="title" label="事项" min-width="180" />
          <el-table-column prop="projectNo" label="所属项目" min-width="144" />
          <el-table-column prop="status" label="状态" min-width="84" />
          <el-table-column label="操作" width="96">
            <template #default="{ row }"><el-button link type="primary" :aria-label="`查看 ${row.title}`" @click="open(row)">查看来源</el-button></template>
          </el-table-column>
        </el-table>
      </TableScrollRegion></section>
    </template>
    <section v-else-if="selected" class="ctms-surface org-panel org-detail"><h2>{{ selected.title }}</h2><p>所属项目：{{ selected.projectNo }} · {{ project?.shortName }}</p><p>状态：{{ selected.status }}</p><template v-if="selected.source"><h3>合成说明来源</h3><p>编号：{{ selected.source.id }}</p><p>日期：{{ selected.source.date }}</p><p>{{ selected.source.description }}</p></template><p v-else>来源缺失 · 待核对</p><p v-if="!selected.source">来源缺失，业务入口不可用。</p><p v-else-if="!selected.targetProjectId">暂无可用业务入口。</p><p v-else-if="!target">目标项目不存在、编号不唯一或不匹配，请核对。</p><p v-else-if="denied">当前角色无法访问项目详情。</p><el-button v-else type="primary" @click="openProject">查看项目详情</el-button></section>
    <el-empty v-else description="待办无法定位：编号无效或不属于当前筛选结果"><el-button @click="back">返回机构总览</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.org-scroll { height: 100%; min-height: 0; overflow: auto; }
.org-scroll:has(.org-metrics), .org-scroll > .ctms-page-overview { background: var(--ctms-fill); }
.org-feature { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-3); padding: var(--space-4); }
.org-feature h2 { margin: 0; font-size: var(--ctms-fs-section-title, 16px); }
.org-feature p { margin: 4px 0 0; color: var(--ctms-text-2); }
.org-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); }
.org-metric {
  --metric-color: var(--ctms-primary);
  --metric-fill: var(--ctms-primary-light);
  min-width: 0;
  border-color: var(--ctms-border-light);
  border-radius: var(--radius-lg);
  box-shadow: var(--ctms-shadow-card);
}
.org-metric.is-warning { --metric-color: var(--ctms-warning); --metric-fill: var(--ctms-warning-light); }
.org-metric.is-success { --metric-color: var(--ctms-success); --metric-fill: var(--ctms-success-light); }
.org-metric.is-danger { --metric-color: var(--ctms-danger); --metric-fill: var(--ctms-danger-light); }
.org-metric :deep(.el-card__body) { display: grid; gap: var(--space-2); padding: var(--space-4); }
.org-metric-summary { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
.org-metric-icon { display: grid; place-items: center; flex: 0 0 42px; height: 42px; border-radius: var(--radius-md); background: var(--metric-fill); color: var(--metric-color); font-size: 20px; }
.org-metric-label { color: var(--ctms-text-2); font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.org-metric-value { display: block; color: var(--ctms-text-1); font-size: 28px; line-height: 32px; font-variant-numeric: tabular-nums; }
.org-metric-note { margin: 0; text-align: right; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
@media (max-width: 1100px) { .org-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 520px) {
  .org-metrics { gap: var(--space-2); }
  .org-metric :deep(.el-card__body) { padding: var(--space-3); }
  .org-metric-summary { gap: var(--space-2); }
  .org-metric-icon { flex-basis: 32px; height: 32px; font-size: 16px; }
}
.org-filter { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); padding: var(--space-4); }
.org-filter :deep(.el-input) { width: min(100%, 240px); }
.org-filter span, .org-panel p { color: var(--ctms-text-2); }
.org-stages { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.org-stages > .el-button + .el-button { margin-left: 0; }
.org-panel { min-width: 0; padding: var(--space-4); overflow-wrap: anywhere; }
.org-panel h2 { margin: 0; font-size: var(--ctms-fs-section-title); line-height: 24px; }
.org-detail h3 { font-size: var(--ctms-fs-body); margin-top: var(--space-5); }
</style>
