<script setup>
import InterviewScenarioSummary from '../components/interview/InterviewScenarioSummary.vue'
import { executionState } from '../composables/useInterviewExecution.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { currentAccount } from '../data/platformManagement.js'
import { replayRequested } from '../utils/interviewScenario.js'
import { executionPageAllowed } from '../utils/interviewExecution.js'
import { hasUniqueMeetingProject } from '../utils/meetingScope.js'
import { executionCaseMatches, executionIdentity, executionPath } from '../utils/interviewExecutionRoutes.js'
import PageBackButton from '../components/common/PageBackButton.vue'
import DemoScopeBadge from '../components/common/DemoScopeBadge.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import { projectRows } from '../data/projectManagement.js'
import { archiveDemoBatches, completeness, archiveBatchForProject } from '../data/archiveCompletenessDemo.js'
const route = useRoute(), router = useRouter()
const projectFilter = computed(() => typeof route.query.project === 'string' ? route.query.project : '')
const centerFilter = computed(() => typeof route.query.center === 'string' ? route.query.center : '')
const isDetail = computed(() => Object.hasOwn(route.query, 'batch') || Object.hasOwn(route.query, 'scope'))
const selected = computed(() => archiveBatchForProject(route.query.scope, route.query.batch))
const { role } = useRoleManagement()
const scenarioVisible = computed(() => !replayRequested(route) && selected.value?.projectId === executionIdentity.projectId &&
  executionPageAllowed({
    account: currentAccount, role: role.value, projectId: executionIdentity.projectId, projectNo: executionIdentity.projectNo,
    scopeValid: hasUniqueMeetingProject(projectRows, executionIdentity.projectId, executionIdentity.projectNo)
  }, 'closing'))
const centerReviewAllowed = computed(() => scenarioVisible.value && selected.value.id === executionIdentity.archive &&
  selected.value.center === executionIdentity.center && selected.value.source === executionIdentity.close)
const centerDecision = computed(() => centerReviewAllowed.value &&
  executionState.value.decision?.projectNo === executionIdentity.projectNo &&
  executionState.value.decision?.centerId === executionIdentity.centerId &&
  executionState.value.decision?.batch === selected.value.id ? executionState.value.decision : null)
function openCenterReview() {
  if (!centerReviewAllowed.value) return
  const target = executionPath('closing')
  const history = globalThis.window?.history?.state
  const previous = history?.back?.startsWith('/') ? router.resolve(history.back) : null
  if (history?.ctmsM3Source === 'closing' && previous &&
      (executionCaseMatches('closing', previous) || (previous.path === target.path && previous.query.view === 'stage' &&
      previous.query.stageTab === 'closing' && !Object.hasOwn(previous.query, 'detail')))) return router.back()
  router.push(target)
}
const rows = computed(() => archiveDemoBatches.filter(b => (!projectFilter.value || b.projectId === projectFilter.value) && (!centerFilter.value || b.center === centerFilter.value)))
const projectOf = id => projectRows.find(p => String(p.id) === id)
const draftProject = ref('')
const draftCenter = ref('')
watch([projectFilter, centerFilter], ([project, center]) => {
  draftProject.value = project
  draftCenter.value = center
}, { immediate: true })
function applyFilters() {
  return router.push({ query: { project: draftProject.value || undefined, center: draftCenter.value || undefined } })
}
function reset() {
  draftProject.value = ''
  draftCenter.value = ''
  return applyFilters()
}
function open(batch) { router.push({ query: { ...route.query, scope: batch.projectId, batch: batch.id } }) }
function back() { const { scope, batch, ...query } = route.query; router.replace({ query }) }
</script>
<template>
  <div class="archive-demo-scroll ctms-framed-route"><PageFrame>
    <PageHeader :title="isDetail ? '归档材料查验 · 清单来源' : '归档材料查验'">
      <template #description><DemoScopeBadge label="固定清单 · 只读" />合成清单 · 只读材料查验。材料齐备仅表示适用必需项均有合成记录，不代表正式归档验收结论。</template>
      <template #back v-if="isDetail"><PageBackButton @click="back">返回查验列表</PageBackButton></template>
    </PageHeader>
    <template v-if="!isDetail">
      <div class="ctms-surface archive-list"><div class="archive-filters ctms-filter-strip"><el-select v-model="draftProject" aria-label="项目筛选" placeholder="全部项目" clearable><el-option v-for="id in ['1','3']" :key="id" :label="projectOf(id)?.shortName" :value="id" /></el-select><el-select v-model="draftCenter" aria-label="中心筛选" placeholder="全部中心" clearable><el-option v-for="center in ['演示中心 A','演示中心 B']" :key="center" :label="center" :value="center" /></el-select><el-button type="primary" @click="applyFilters">确定</el-button><el-button @click="reset">重置</el-button></div>
      <el-empty v-if="!rows.length" description="没有符合筛选条件的合成批次" /><TableScrollRegion v-else label="归档材料查验批次">
        <el-table data-ctms-table-id="archive-completeness-batches" :data="rows" row-key="id" size="small">
          <el-table-column label="项目" min-width="200"><template #default="{ row }">{{ projectOf(row.projectId)?.shortName }} · {{ projectOf(row.projectId)?.projectNo }}</template></el-table-column>
          <el-table-column prop="center" label="中心" min-width="112" />
          <el-table-column prop="id" label="批次" min-width="120" />
          <el-table-column label="必需项完成数" width="125" align="right"><template #default="{ row }">{{ completeness(row).count }}</template></el-table-column>
          <el-table-column label="完整率" width="85" align="right"><template #default="{ row }">{{ completeness(row).rate }}</template></el-table-column>
          <el-table-column label="状态" min-width="100"><template #default="{ row }">{{ completeness(row).status }}</template></el-table-column>
          <el-table-column label="操作" width="96"><template #default="{ row }"><el-button link type="primary" :aria-label="`查看 ${row.id} 清单`" @click="open(row)">查看清单</el-button></template></el-table-column>
        </el-table>
      </TableScrollRegion></div>
    </template>
    <template v-else-if="selected">
      <section class="ctms-surface archive-panel"><h2>{{ selected.id }} · {{ completeness(selected).status }}</h2><p>项目：{{ projectOf(selected.projectId)?.name }}（{{ projectOf(selected.projectId)?.projectNo }}）</p><p>中心：{{ selected.center }}　·　合成清单来源：{{ selected.source }}　·　版本：{{ selected.version || '待核对' }}</p><p>必需项完成数：{{ completeness(selected).count }}　·　完整率：{{ completeness(selected).rate }}</p><p>口径：已提供的必需项 ÷ 适用必需项；可选和不适用项不计入。</p></section>
      <section v-if="centerReviewAllowed" class="ctms-surface archive-panel" aria-label="同中心关中心决定">
        <h2>同中心关中心决定</h2>
        <InterviewScenarioSummary />
        <p v-if="centerDecision">{{ centerDecision.id }} · {{ centerDecision.centerId }} · {{ centerDecision.date }} · 六项已复核</p>
        <p v-if="centerDecision">{{ centerDecision.role }}（{{ centerDecision.actor }}） · 实际记录时间 {{ centerDecision.at }}</p>
        <p v-else>本轮尚无同中心关中心决定。</p>
        <el-button @click="openCenterReview">返回同中心关中心核对</el-button>
      </section>
      <InterviewScenarioSummary v-if="scenarioVisible && !centerReviewAllowed" />
      <section class="ctms-surface archive-panel"><h2>合成清单逐项结果</h2><p v-if="!selected.items" class="archive-warning">缺少可核对的清单快照，请核对来源 {{ selected.source }}。</p><TableScrollRegion v-else label="归档清单逐项结果">
        <el-table data-ctms-table-id="archive-completeness-items" :data="selected.items" :data-ctms-table-variant="selected.id" row-key="name" size="small">
          <el-table-column prop="name" label="材料" min-width="160" />
          <el-table-column prop="kind" label="适用性" min-width="90" />
          <el-table-column label="状态" min-width="90"><template #default="{ row }">{{ row.kind === '不适用' ? '不适用' : row.record ? '已提供' : '缺失' }}</template></el-table-column>
          <el-table-column label="合成记录编号" min-width="145"><template #default="{ row }">{{ row.record || '—' }}</template></el-table-column>
        </el-table>
      </TableScrollRegion></section>
    </template>
    <el-empty v-else description="批次无法定位：编号无效或不属于所指项目"><el-button @click="back">返回查验列表</el-button></el-empty>
  </PageFrame></div>
</template>
<style scoped>
.archive-demo-scroll { height: 100%; min-height: 0; overflow: auto; }
.archive-filters { display: flex; flex-wrap: wrap; gap: var(--space-2); padding: var(--space-4); }
.archive-filters :deep(.el-select) { width: min(100%, 220px); }
.archive-list { min-width: 0; }
.archive-panel { padding: var(--space-4); overflow-wrap: anywhere; }
.archive-panel h2 { margin: 0 0 var(--space-2); font-size: var(--ctms-fs-section-title); line-height: 24px; }
.archive-panel p { margin: var(--space-2) 0; }
.archive-warning { color: var(--ctms-warning); }
</style>
