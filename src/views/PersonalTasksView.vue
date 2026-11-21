<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { projectRows } from '../data/projectManagement.js'
import { personalTasks } from '../data/personalTasks.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { roleChangeDestination } from '../utils/roleTransition.js'

const route = useRoute(), router = useRouter(), { role } = useRoleManagement()
const keyword = ref(''), project = ref(''), status = ref('')
const queryString = value => typeof value === 'string' ? value : ''
watch(() => route.query, query => {
  keyword.value = queryString(query.q)
  project.value = queryString(query.project)
  status.value = queryString(query.status)
}, { immediate: true })
const projects = computed(() => projectRows.filter(p => [1, 2, 3].includes(Number(p.id))))
const projectOf = id => projects.value.find(p => String(p.id) === String(id))
const filtered = computed(() => {
  const q = queryString(route.query.q).trim().toLowerCase()
  return personalTasks.filter(task => (!q || task.title.toLowerCase().includes(q)) && (!queryString(route.query.project) || String(task.projectId) === queryString(route.query.project)) && (!queryString(route.query.status) || task.status === queryString(route.query.status)))
})
const taskId = computed(() => queryString(route.query.task))
const selected = computed(() => personalTasks.find(task => task.id === taskId.value))
const draftQuery = () => ({ ...(keyword.value.trim() ? { q: keyword.value.trim() } : {}), ...(project.value ? { project: project.value } : {}), ...(status.value ? { status: status.value } : {}) })
const filterQuery = () => {
  const { task, ...query } = route.query
  return query
}
function applyFilters() {
  return router.push({ path: '/my', query: draftQuery() })
}
function openTask(task) { router.push({ path: '/my', query: { ...filterQuery(), task: task.id } }) }
function closeTask() { router.replace({ path: '/my', query: filterQuery() }) }
function reset() { keyword.value = ''; project.value = ''; status.value = ''; applyFilters() }
function complete(task) { if (task.status === '待处理') { task.status = '已完成'; ElMessage.success('已标记完成，仅在当前会话有效') } }
const businessRoute = computed(() => selected.value?.qualityTask ? { path: `/workspace/${selected.value.projectId}/quality`, query: { view: 'tasks', detail: 'quality', record: selected.value.qualityTask } } : null)
const canOpenBusiness = computed(() => !!businessRoute.value && !roleChangeDestination(router.resolve(businessRoute.value), role.value))
function openBusiness() { if (canOpenBusiness.value) router.push(businessRoute.value) }
</script>

<template>
  <div class="personal-tasks-scroll ctms-framed-route">
    <PageFrame>
      <template v-if="!taskId">
        <PageHeader title="我的任务"><template #description><DemoScopeBadge label="会话模拟" />演示数据 · 跨项目个人待办，完成状态仅在本次会话保留。</template></PageHeader>
        <div class="ctms-surface personal-list"><div class="personal-filter ctms-filter-strip" aria-label="任务筛选">
          <el-input v-model="keyword" clearable placeholder="搜索任务标题" aria-label="搜索任务标题" />
          <el-select v-model="project" aria-label="所属项目" placeholder="全部项目"><el-option label="全部项目" value="" /><el-option v-for="p in projects" :key="p.id" :label="`${p.projectNo} · ${p.shortName || p.name}`" :value="String(p.id)" /></el-select>
          <el-select v-model="status" aria-label="任务状态" placeholder="全部状态"><el-option label="全部状态" value="" /><el-option label="待处理" value="待处理" /><el-option label="已完成" value="已完成" /></el-select>
          <el-button type="primary" @click="applyFilters">确定</el-button>
        <el-button @click="reset">重置</el-button>
        </div>
          <TableScrollRegion class="personal-table" label="个人任务表">
            <el-table data-ctms-table-id="personal-tasks-v1" :data="filtered" row-key="id" empty-text="没有符合条件的任务" class="project-display-table" >
              <el-table-column prop="title" label="任务" min-width="230" />
              <el-table-column label="所属项目" min-width="220"><template #default="{ row }">{{ projectOf(row.projectId)?.shortName || '项目不可用' }}<small class="personal-project-no">{{ projectOf(row.projectId)?.projectNo }}</small></template></el-table-column>
              <el-table-column prop="type" label="类型" width="120" /><el-table-column prop="dueDate" label="截止日期" width="130" />
              <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="row.status === '已完成' ? 'success' : 'primary'" effect="plain">{{ row.status }}</el-tag></template></el-table-column>
              <el-table-column label="操作" width="175" fixed="right"><template #default="{ row }"><el-button type="primary" text :aria-label="`${row.status === '已完成' ? '查看详情' : '去处理'} ${row.title}`" @click="openTask(row)">{{ row.status === '已完成' ? '查看详情' : '去处理' }}</el-button><el-button type="primary" text v-if="row.status === '待处理'" :aria-label="`标记完成 ${row.title}`" @click="complete(row)">标记完成</el-button></template></el-table-column>
            </el-table>
          </TableScrollRegion>
          <div class="personal-cards">
            <el-empty v-if="!filtered.length" description="没有符合条件的任务" />
            <article v-for="task in filtered" :key="task.id" class="personal-card">
              <div class="personal-card-heading"><strong>{{ task.title }}</strong><el-tag :type="task.status === '已完成' ? 'success' : 'primary'" effect="plain">{{ task.status }}</el-tag></div>
              <p>{{ projectOf(task.projectId)?.projectNo }} · {{ projectOf(task.projectId)?.shortName || '项目不可用' }}</p><p>{{ task.type }} · 截止 {{ task.dueDate }}</p>
              <div><el-button link type="primary" :aria-label="`${task.status === '已完成' ? '查看详情' : '去处理'} ${task.title}`" @click="openTask(task)">{{ task.status === '已完成' ? '查看详情' : '去处理' }}</el-button><el-button v-if="task.status === '待处理'" link type="primary" :aria-label="`标记完成 ${task.title}`" @click="complete(task)">标记完成</el-button></div>
            </article>
          </div>
        </div>
      </template>
      <template v-else>
        <PageHeader title="任务详情"><template #description><DemoScopeBadge label="会话模拟" />演示数据 · 任务完成状态与业务页面不同步。</template><template #back><PageBackButton @click="closeTask">返回任务列表</PageBackButton></template></PageHeader>
        <section v-if="selected" class="ctms-surface personal-detail">
          <h2>{{ selected.title }}</h2>
          <dl><div><dt>所属项目</dt><dd>{{ projectOf(selected.projectId)?.projectNo || '项目不可用' }} · {{ projectOf(selected.projectId)?.name || '项目不存在' }}</dd></div><div><dt>类型</dt><dd>{{ selected.type }}</dd></div><div><dt>截止日期</dt><dd>{{ selected.dueDate }}</dd></div><div><dt>状态</dt><dd>{{ selected.status }}</dd></div><div><dt>来源</dt><dd>{{ selected.source }}</dd></div><div><dt>说明</dt><dd>{{ selected.description }}</dd></div></dl>
          <el-button v-if="businessRoute" type="primary" :disabled="!canOpenBusiness" @click="openBusiness">进入项目质控任务</el-button><p v-if="businessRoute && !canOpenBusiness" class="personal-note">当前角色无法访问该项目的质控任务。</p>
        </section>
        <el-empty v-else description="任务不存在或编号无效"><el-button @click="closeTask">返回任务列表</el-button></el-empty>
      </template>
    </PageFrame>
  </div>
</template>

<style scoped>
.personal-tasks-scroll { height: 100%; min-height: 0; overflow: auto; }
.personal-filter { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 16px; }
.personal-filter :deep(.el-input), .personal-filter :deep(.el-select) { width: 220px; max-width: 100%; }
.personal-list { min-width: 0; overflow: hidden; }
.personal-list-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; }
.personal-list-head span, .personal-project-no, .personal-note { color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.personal-project-no { display: block; }
.personal-cards { display: none; }
.personal-detail { padding: var(--space-4); }
.personal-detail h2 { margin: 0 0 var(--space-4); font-size: var(--ctms-fs-section-title); line-height: 24px; overflow-wrap: anywhere; }
.personal-detail dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); margin: 0 0 var(--space-5); }
.personal-detail dl div { min-width: 0; }
.personal-detail dt { color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.personal-detail dd { margin: 6px 0 0; overflow-wrap: anywhere; }
@media (max-width: 767px) {
  .personal-filter :deep(.el-input), .personal-filter :deep(.el-select) { width: 100%; }
  .personal-table { display: none; }
  .personal-cards { display: block; }
  .personal-card { padding: 14px 16px; border-top: 1px solid var(--ctms-border); }
  .personal-card-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
  .personal-card-heading strong { min-width: 0; overflow-wrap: anywhere; }
  .personal-card p { color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); margin: 8px 0; overflow-wrap: anywhere; }
  .personal-detail dl { grid-template-columns: 1fr; }
}
</style>
