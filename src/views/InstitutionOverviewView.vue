<script setup>
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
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
  <div class="org-scroll"><PageFrame>
    <PageHeader :title="detail ? '机构待办 · 来源详情' : '机构总览'"><template #description><DemoScopeBadge label="固定样本 · 只读" />模拟项目与待办 · 仅展示固定样本，不代表真实机构归属或审批结论。</template><template v-if="detail" #actions><el-button @click="back">返回机构总览</el-button></template></PageHeader>
    <template v-if="!detail">
      <div class="ctms-surface org-filter"><el-input v-model="keyword" clearable placeholder="搜索项目编号或简称" aria-label="搜索项目编号或简称" /><el-button @click="reset">重置</el-button><span>关键词匹配 {{ keywordProjects.length }} 个项目；阶段数量基于关键词结果。</span></div>
      <div class="org-stages"><button v-for="item in orgStages" :key="item" type="button" :class="{active:stage === item}" :aria-pressed="stage === item" @click="selectStage(item)"><span>{{ item }}</span><strong>{{ keywordProjects.filter(p => p.stage === item).length }}</strong><small>点击筛选项目</small></button></div>
      <section class="ctms-surface org-panel"><h2>项目明细</h2><p>当前阶段：{{ stage || '全部阶段' }} · 共 {{ visibleProjects.length }} 个项目</p><el-empty v-if="!visibleProjects.length" description="没有符合条件的项目" /><table v-else class="org-table"><thead><tr><th>项目编号</th><th>项目简称</th><th>阶段</th></tr></thead><tbody><tr v-for="p in visibleProjects" :key="p.id"><td>{{ p.projectNo }}</td><td>{{ p.shortName }}</td><td>{{ p.stage }}</td></tr></tbody></table></section>
      <section class="ctms-surface org-panel"><h2>机构待办</h2><p>跟随项目筛选 · 共 {{ visibleTasks.length }} 条模拟事项</p><el-empty v-if="!visibleTasks.length" description="没有符合条件的机构待办" /><table v-else class="org-table org-tasks"><thead><tr><th>事项</th><th>所属项目</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="item in visibleTasks" :key="item.id"><td>{{ item.title }}</td><td>{{ item.projectNo }}</td><td>{{ item.status }}</td><td><el-button link type="primary" :aria-label="`查看 ${item.title}`" @click="open(item)">查看来源</el-button></td></tr></tbody></table></section>
    </template>
    <section v-else-if="selected" class="ctms-surface org-panel org-detail"><h2>{{ selected.title }}</h2><p>所属项目：{{ selected.projectNo }} · {{ project?.shortName }}</p><p>状态：{{ selected.status }}</p><template v-if="selected.source"><h3>合成说明来源</h3><p>编号：{{ selected.source.id }}</p><p>日期：{{ selected.source.date }}</p><p>{{ selected.source.description }}</p></template><p v-else>来源缺失 · 待核对</p><p v-if="!selected.source">来源缺失，业务入口不可用。</p><p v-else-if="!selected.targetProjectId">暂无可用业务入口。</p><p v-else-if="!target">目标项目不存在、编号不唯一或不匹配，请核对。</p><p v-else-if="denied">当前角色无法访问项目详情。</p><el-button v-else type="primary" @click="openProject">查看项目详情</el-button></section>
    <el-empty v-else description="待办无法定位：编号无效或不属于当前筛选结果"><el-button @click="back">返回机构总览</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.org-scroll{height:100%;min-height:0;overflow:auto}.org-filter{padding:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.org-filter :deep(.el-input){width:240px}.org-filter span,.org-panel p{color:var(--ctms-text-2);font-size:13px;line-height:1.6}.org-stages{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.org-stages button{display:flex;flex-direction:column;gap:8px;text-align:left;padding:16px;background:#fff;border:1px solid var(--ctms-border);border-radius:8px;color:var(--ctms-text);cursor:pointer}.org-stages button.active{border-color:var(--ctms-primary);background:var(--ctms-primary-light)}.org-stages button:focus-visible{outline:2px solid var(--ctms-primary)}.org-stages strong{font-size:24px}.org-stages small{color:var(--ctms-text-2)}.org-panel{padding:18px;min-width:0;overflow:auto}.org-panel h2{margin:0;font-size:16px}.org-detail h3{font-size:14px;margin-top:22px}.org-table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}.org-table th,.org-table td{padding:10px;border-bottom:1px solid var(--ctms-border);vertical-align:top}.org-table th{color:var(--ctms-text-2)}
@media(max-width:767px){.org-filter :deep(.el-input){width:100%}.org-stages{grid-template-columns:1fr}.org-stages button{display:grid;grid-template-columns:1fr auto;align-items:center}.org-stages small{grid-column:1/-1}.org-table,.org-table tbody,.org-table tr,.org-table td{display:block}.org-table thead{display:none}.org-table tr{padding:10px 0;border-bottom:1px solid var(--ctms-border)}.org-table td{padding:4px 0;border:0;overflow-wrap:anywhere}.org-table:not(.org-tasks) td:nth-child(1)::before{content:'项目编号：'}.org-table:not(.org-tasks) td:nth-child(2)::before{content:'项目简称：'}.org-table:not(.org-tasks) td:nth-child(3)::before{content:'阶段：'}.org-tasks td:nth-child(1)::before{content:'事项：'}.org-tasks td:nth-child(2)::before{content:'所属项目：'}.org-tasks td:nth-child(3)::before{content:'状态：'}}
</style>
