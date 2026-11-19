<script setup>
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { projectRows } from '../data/projectManagement.js'
import { orgDemoTasks, orgStages, orgProjectsForKeyword, orgTaskForVisibleProjects, orgTargetProject } from '../data/institutionOverviewDemo.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { roleChangeDestination } from '../utils/roleTransition.js'
const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const keyword = computed({ get: () => typeof route.query.q === 'string' ? route.query.q : '', set: q => update({ q: q || undefined }) })
const stage = computed(() => typeof route.query.stage === 'string' ? route.query.stage : '')
const detail = computed(() => Object.hasOwn(route.query, 'task'))
const keywordProjects = computed(() => orgProjectsForKeyword(keyword.value))
const visibleProjects = computed(() => keywordProjects.value.filter(p => !stage.value || p.stage === stage.value))
const visibleTasks = computed(() => orgDemoTasks.filter(t => visibleProjects.value.some(p => p.projectNo === t.projectNo)))
const selected = computed(() => orgTaskForVisibleProjects(route.query.task, visibleProjects.value))
const project = computed(() => selected.value && visibleProjects.value.find(p => p.projectNo === selected.value.projectNo))
const target = computed(() => orgTargetProject(selected.value, projectRows))
const targetRoute = computed(() => target.value ? { path: '/project', query: { view: 'project', detail: 'project', record: String(target.value.id) } } : null)
const denied = computed(() => targetRoute.value && roleChangeDestination(router.resolve(targetRoute.value), role.value))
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
  <div class="org-scroll ctms-framed-route"><PageFrame>
    <PageHeader :title="detail ? '机构待办 · 来源详情' : '机构总览'"><template #description><DemoScopeBadge label="固定样本 · 只读" />模拟项目与待办 · 仅展示固定样本，不代表真实机构归属或审批结论。</template><template v-if="detail" #actions><el-button @click="back">返回机构总览</el-button></template></PageHeader>
    <template v-if="!detail">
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
.org-filter { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); padding: var(--space-4); }
.org-filter :deep(.el-input) { width: min(100%, 240px); }
.org-filter span, .org-panel p { color: var(--ctms-text-2); }
.org-stages { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.org-stages > .el-button + .el-button { margin-left: 0; }
.org-panel { min-width: 0; padding: var(--space-4); overflow-wrap: anywhere; }
.org-panel h2 { margin: 0; font-size: var(--ctms-fs-section-title); line-height: 24px; }
.org-detail h3 { font-size: var(--ctms-fs-body); margin-top: var(--space-5); }
</style>
