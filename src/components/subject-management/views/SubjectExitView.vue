<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { useSubjectManagement } from '../../../composables/useSubjectManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { currentAccount } from '../../../data/platformManagement.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { centerRows } from '../../../data/centerManagement.js'
import { downloadCsv } from '../../../utils/csvExport.js'
import { subjectCenterName, subjectExitHeader, subjectExitExportRow } from '../../../utils/subjectExitExport.js'

const emit = defineEmits(['view-detail'])

const {
  exitRows, kpis, statusType, workspaceProjectNo,
  
} = useSubjectManagement()

const keyword = ref('')
const statusFilter = ref('')
const reasonFilter = ref('')
const { draft: filterDraft, apply: applyFilters, sync: syncFilters } = useFilterDraft({ keyword, statusFilter, reasonFilter })
const { role } = useRoleManagement()
const { projectId } = useWorkspaceProject()
const listScope = computed(() => JSON.stringify([currentAccount, projectId.value, 'subject', 'exit']))

const rows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return exitRows.value.filter(s => {
    if (statusFilter.value && s.status !== statusFilter.value) return false
    if (reasonFilter.value && s.lastReason !== reasonFilter.value) return false
    if (key && ![s.screenNo, s.name, s.lastReason].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, listScope, { keyword, statusFilter, reasonFilter, currentPage, pageSize }, total)
const reasonOptions = computed(() => [...new Set(exitRows.value.map(s => s.lastReason))].sort())
const riskExitRows = computed(() => exitRows.value.filter(s => ['退出', '筛选失败'].includes(s.status)))

/** 退出原因分布：定位主要脱落因素 */
const reasonStats = computed(() => {
  const map = new Map()
  riskExitRows.value.forEach(s => map.set(s.lastReason, (map.get(s.lastReason) || 0) + 1))
  const total = riskExitRows.value.length || 1
  return [...map.entries()]
    .map(([reason, count]) => ({ reason, count, pct: Math.round(count / total * 100) }))
    .sort((a, b) => b.count - a.count)
})

function reset() { keyword.value = ''; statusFilter.value = ''; reasonFilter.value = ''; syncFilters() }

function viewDetail(row) { emit('view-detail', row) }
const centerNameOf = row => subjectCenterName(row, centerRows)

function exportExit() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的记录')
  downloadCsv(`退出与脱落_${workspaceProjectNo.value || '项目'}.csv`, subjectExitHeader, rows.value.map(s => subjectExitExportRow(s, centerRows)))
  ElMessage.success(`已导出 ${rows.value.length} 条记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap subj-exit-view">
    <PageHeader title="终止试验管理" />
    <div class="subj-exit-kpis">
      <div class="subj-kpi danger"><span>脱落/退出</span><b>{{ kpis.dropOut }}<em>例</em></b></div>
      <div class="subj-kpi danger"><span>筛选失败</span><b>{{ kpis.screenFail }}<em>例</em></b></div>
      <div class="subj-kpi"><span>正常结束</span><b>{{ kpis.finished }}<em>例</em></b></div>
      <div class="subj-kpi"><span>筛败率</span><b>{{ kpis.screenFailRate }}<em>%</em></b></div>
    </div>

    <div class="subj-exit-note">
      退出、脱落与筛败必须记录<b>具体原因</b>，是方案偏离判定与安全性评价的依据；
      原因缺失的记录会在「试验参与者总览」的需关注清单中提示。
    </div>

    <div class="subj-exit-grid">
      <div class="panel">
        <div class="subj-sec-head"><strong>退出/筛败原因分布</strong><span>共 {{ riskExitRows.length }} 例</span></div>
        <TableScrollRegion label="退出和筛败原因分布">
          <el-table data-ctms-table-id="8a934545-1" :data="reasonStats" border stripe size="small" class="project-display-table" max-height="300" empty-text="暂无记录">
          <el-table-column prop="reason" label="原因" min-width="200" show-overflow-tooltip />
          <el-table-column prop="count" label="例数" width="70" align="center" />
          <el-table-column label="占比" min-width="140">
            <template #default="s">
              <div class="subj-rate">
                <el-progress :percentage="s.row.pct" :stroke-width="6" :show-text="false" color="#f56c6c" />
                <span>{{ s.row.pct }}%</span>
              </div>
            </template>
          </el-table-column>
        </el-table>
          </TableScrollRegion>
      </div>

      <div class="panel subj-exit-list">
        <div class="subj-sec-head">
          <strong>退出、筛败与结束明细</strong>
          <span>共 {{ rows.length }} 条</span>
        </div>
        <div class="subj-exit-filters ctms-filter-strip">
          <el-input v-model="filterDraft.keyword" clearable placeholder="筛选号 / 姓名 / 原因" class="management-search" :prefix-icon="Search" />
          <el-select v-model="filterDraft.statusFilter" clearable placeholder="状态" class="management-select">
            <el-option label="退出" value="退出" />
            <el-option label="筛选失败" value="筛选失败" />
            <el-option label="结束" value="结束" />
          </el-select>
          <el-select v-model="filterDraft.reasonFilter" clearable placeholder="原因" class="management-select">
            <el-option v-for="r in reasonOptions" :key="r" :label="r" :value="r" />
          </el-select>
          <el-button @click="reset">重置</el-button>
          <el-button type="primary" @click="applyFilters">确定</el-button>
          <el-button :icon="Download" @click="exportExit">导出</el-button>
        </div>
        <div class="subj-exit-table">
          <TableScrollRegion label="退出、筛败与结束明细">
          <el-table data-ctms-table-id="8a934545-2" :data="pagedRows" border stripe size="small" class="project-display-table" empty-text="当前没有退出/脱落记录">
            <el-table-column prop="screenNo" label="筛选号" width="106" fixed="left" />
            <el-table-column prop="name" label="姓名" width="76" />
            <el-table-column label="研究中心" min-width="140" show-overflow-tooltip>
              <template #default="s">{{ centerNameOf(s.row) }}</template>
            </el-table-column>
            <el-table-column prop="lastReason" label="原因" min-width="180" show-overflow-tooltip />
            <el-table-column label="状态" width="84" align="center" fixed="right">
              <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="exitAt" label="时间" width="150" fixed="right" />
            <el-table-column label="操作" width="70" fixed="right">
              <template #default="s">
                <el-button type="primary" text   :aria-label="`查看试验参与者 ${s.row.screenNo}`" @click="viewDetail(s.row)">查看</el-button>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>
        </div>
        <PaginationScrollRegion label="参与者退出">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="rows.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>
      </div>
    </div>

  </PageFrame>
</template>

<style scoped>
.subj-exit-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 10px; }
.subj-exit-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux);
}
.subj-exit-grid { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: 12px; }
.subj-exit-grid > .panel { min-width: 0; }
.subj-exit-list { display: flex; flex-direction: column; min-height: 0; }
.subj-exit-filters { display: flex; gap: 8px; padding: 10px 13px; flex-wrap: wrap; align-items: center; }
.subj-exit-table { min-width: 0; }
.subj-exit-view :deep(.table-scroll-region) { min-width: 0; }

@media (max-width: 1280px) { .subj-exit-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 1100px) { .subj-exit-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .subj-exit-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
