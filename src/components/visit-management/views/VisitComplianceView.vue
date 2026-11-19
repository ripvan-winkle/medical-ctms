<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { useVisitManagement } from '../../../composables/useVisitManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'

const { complianceRows, projectVisits, exportCsv, rateColor, workspaceProjectNo } = useVisitManagement()

const keyword = ref('')
const onlyRisk = ref(false)

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return complianceRows.value.filter(r => {
    if (key && ![r.screenNo, r.subjectName].some(v => String(v || '').toLowerCase().includes(key))) return false
    if (onlyRisk.value && r.rate >= 80 && !r.overdue) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'visit-compliance'])), { keyword, onlyRisk, currentPage, pageSize }, total)

/** 整体依从率：已完成 ÷ 计划（与总览口径一致，用于概览卡片） */
const overall = computed(() => {
  const list = projectVisits.value
  const total = list.length
  const done = list.filter(v => v.status === '已完成').length
  const riskSubjects = complianceRows.value.filter(r => r.rate < 80 || r.overdue).length
  return { total, done, rate: total ? Math.round(done / total * 100) : 0, riskSubjects }
})

function exportCompliance() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的记录')
  exportCsv(
    `访视依从性_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['筛选号', '试验参与者', '计划访视', '已完成', '超窗', '未访', '计划外', '依从率', '提示'],
    rows.value.map(r => [r.screenNo, r.subjectName, r.total, r.done, r.overdue, r.missed, r.unplanned,
      r.rate + '%', r.rate < 80 ? '需跟进' : r.overdue ? '有超窗' : '依从良好'])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条依从性记录（CSV）`)
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, onlyRisk })
</script>

<template>
  <PageFrame class="management-table-wrap visit-compliance-view">
    <PageHeader title="访视依从性" />
    <div class="vc-summary">
      <div class="vc-sum-card">
        <span>整体访视依从率</span>
        <b :style="{ color: rateColor(overall.rate) }">{{ overall.rate }}<em>%</em></b>
        <i>已完成 {{ overall.done }} / 计划 {{ overall.total }}</i>
      </div>
      <div class="vc-sum-card" :class="{ danger: overall.riskSubjects }">
        <span>需跟进试验参与者</span>
        <b>{{ overall.riskSubjects }}<em>人</em></b>
        <i>依从率低于 80% 或存在超窗</i>
      </div>
      <div class="vc-note">
        依从率 = <b>已完成访视 ÷ 计划访视</b>。低于 80% 需责任 CRC 跟进原因
        （超窗、失访、试验参与者依从性差等），必要时记录方案偏离。
      </div>
    </div>

    <div class="project-table-toolbar visit-toolbar">
      <div class="project-table-toolbar-left">
        <strong>依从性明细</strong>
        <span>共 {{ rows.length }} 位试验参与者</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="筛选号 / 试验参与者" class="management-search" :prefix-icon="Search" />
        <el-checkbox v-model="tableFilterDraft.onlyRisk" label="只看需跟进" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button type="primary" :icon="Download" @click="exportCompliance">导出</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="访视依从性明细">
      <el-table data-ctms-table-id="78fcd7cc-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="暂无依从性数据">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="screenNo" label="筛选号" width="118" fixed="left" />
        <el-table-column prop="subjectName" label="试验参与者" width="90" />
        <el-table-column prop="total" label="计划访视" width="94" align="center" />
        <el-table-column prop="done" label="已完成" width="86" align="center" />
        <el-table-column prop="overdue" label="超窗" width="80" align="center" />
        <el-table-column prop="missed" label="未访" width="80" align="center" />
        <el-table-column prop="unplanned" label="计划外" width="86" align="center" />
        <el-table-column label="依从率" width="170" fixed="right">
          <template #default="scope">
            <div class="visit-rate">
              <el-progress :percentage="scope.row.rate" :stroke-width="6" :show-text="false" :color="rateColor(scope.row.rate)" />
              <span>{{ scope.row.rate }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="提示" width="120" fixed="right">
          <template #default="scope">
            <el-tag v-if="scope.row.rate < 80" type="danger" effect="plain" size="small">需跟进</el-tag>
            <el-tag v-else-if="scope.row.overdue" type="warning" effect="plain" size="small">有超窗</el-tag>
            <el-tag v-else type="success" effect="plain" size="small">依从良好</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="访视依从性">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="rows.length"
        layout="total, sizes, prev, pager, next, jumper"
        small
        background
      />
    </PaginationScrollRegion>
  </PageFrame>
</template>

<style scoped>
.visit-compliance-view { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.vc-summary { display: grid; grid-template-columns: 200px 200px minmax(0, 1fr); gap: 12px; }
.vc-sum-card {
  background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 11px 14px;
}
.vc-sum-card.danger { border-color: #fbc4c4; background: #fef8f8; }
.vc-sum-card span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vc-sum-card b { display: block; margin: 4px 0 2px; font-size: 22px; color: #24242d; }
.vc-sum-card b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.vc-sum-card i { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.vc-note {
  padding: 11px 13px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
@media (max-width: 1100px) {
  .vc-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .vc-note { grid-column: 1 / -1; }
}
@media (max-width: 767px) {
  .vc-summary { gap: 8px; }
  .vc-sum-card { min-width: 0; padding: 10px; overflow-wrap: anywhere; }
  .visit-compliance-view :deep(.el-table__cell.el-table-fixed-column--left),
  .visit-compliance-view :deep(.el-table__cell.el-table-fixed-column--right) { position: static !important; }
}
</style>
