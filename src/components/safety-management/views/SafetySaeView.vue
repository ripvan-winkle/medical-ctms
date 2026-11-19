<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { useSafetyManagement } from '../../../composables/useSafetyManagement.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { currentAccount } from '../../../data/platformManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const emit = defineEmits(['view-detail', 'view-process'])
const { role } = useRoleManagement()
const ownerProjectId = useWorkspaceProject().projectId.value

const {
  saeRows, kpis, statusType, deadlineType, workspaceProjectNo
} = useSafetyManagement()

/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', deadlineFilter: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return saeRows.value.filter(r => {
    if (applied.deadlineFilter && r.deadlineLevel !== applied.deadlineFilter) return false
    if (key && ![r.eventNo, r.subjectNo, r.subjectName, r.eventName].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, ownerProjectId, 'safety', 'sae']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)

/** 时效统计：仅用于演示的内部提醒分类 */
const deadlineStats = computed(() => ({
  danger: saeRows.value.filter(r => r.deadlineLevel === 'danger').length,
  warning: saeRows.value.filter(r => r.deadlineLevel === 'warning').length,
  ok: saeRows.value.filter(r => r.deadlineLevel === 'success').length,
  pending: saeRows.value.filter(r => ['待CRA审核', '待申办方审核'].includes(r.status)).length,
  followup: saeRows.value.filter(r => r.status === '随访中').length
}))


function reset() { resetFilter() }
function viewDetail(row) { emit('view-detail', row) }

function exportSae() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的 SAE')
  const header = ['事件编号', '筛选号', '试验参与者', '事件名称', '发生时间', '严重程度', '相关性', '模拟提醒状态', '流程状态', '报告对象']
  downloadCsv(`SAE模拟提醒状态_${workspaceProjectNo.value || '项目'}.csv`, header, rows.value.map(r => [r.eventNo, r.subjectNo, r.subjectName, r.eventName, r.occurredAt, r.severity, r.relationship, r.deadlineStatus, r.status, r.reportTarget || '—']))
  ElMessage.success(`已导出 ${rows.value.length} 条 SAE（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap safety-event-list">
    <PageHeader title="严重不良事件（SAE）" />
    <div class="saf-sae-note">
      <span>所属项目：{{ workspaceProjectNo || '待核对' }}。</span>
      <b>SAE 报告要求</b>：除方案或研究者手册规定不需立即报告的情形外，主要研究者获知后立即向申办者和伦理审查委员会书面报告，并及时提供详尽书面随访报告。申办者负责持续安全性评估及按适用要求报告 SUSAR。页面的 24 小时仅为模拟提醒阈值；流程状态和统计均为会话演示，内部审批不是对外报告前置条件。依据：<a href="https://ypjg.ln.gov.cn/ypjg/ztzl/ypyfcxxxfw/zcfgzq/flfg/2026071921180223928/index.shtml" target="_blank" rel="noopener noreferrer">2026 年修订药物 GCP 第二十六条、第四十四条</a>。
    </div>

    <div class="saf-sae-kpis">
      <div class="saf-kpi danger"><span>超模拟阈值</span><b>{{ deadlineStats.danger }}<em>例</em></b></div>
      <div class="saf-kpi warn"><span>时效预警</span><b>{{ deadlineStats.warning }}<em>例</em></b></div>
      <div class="saf-kpi ok"><span>模拟已处理</span><b>{{ deadlineStats.ok }}<em>例</em></b></div>
      <div class="saf-kpi"><span>待模拟审批</span><b>{{ deadlineStats.pending }}<em>例</em></b></div>
      <div class="saf-kpi"><span>随访中</span><b>{{ deadlineStats.followup }}<em>例</em></b></div>
      <div class="saf-kpi"><span>模拟及时率</span><b>{{ kpis.timelyRate }}<em>%</em></b></div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="事件编号 / 试验参与者 / 事件名称" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.deadlineFilter" clearable placeholder="模拟提醒状态" style="width: 130px">
        <el-option label="超模拟阈值" value="danger" />
        <el-option label="时效预警" value="warning" />
        <el-option label="已完成" value="success" />
      </el-select>
    </SearchPanel>

    <div class="se-actions">
      <span class="se-count">共 {{ rows.length }} 例</span>
      <div class="se-spacer"></div>
      <el-button type="primary" :icon="Download" @click="exportSae">导出</el-button>
    </div>

    <TableScrollRegion class="list-table-scroll" label="SAE 事件表格">
      <el-table data-ctms-table-id="e1c9269a-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无 SAE">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="eventNo" label="事件编号" width="128" fixed="left" />
        <el-table-column label="试验参与者" width="112">
          <template #default="s">{{ s.row.subjectNo }} {{ s.row.subjectName }}</template>
        </el-table-column>
        <el-table-column prop="eventName" label="事件名称" min-width="160" show-overflow-tooltip />
        <el-table-column prop="occurredAt" label="发生时间" width="132" />
        <el-table-column prop="relationship" label="相关性" width="104" align="center" />
        <el-table-column prop="reportTarget" label="报告对象" min-width="130" show-overflow-tooltip />
        <el-table-column prop="severity" label="严重程度" width="92" align="center" fixed="right" />
        <el-table-column label="模拟提醒状态" width="104" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="deadlineType(s.row)" effect="plain" size="small">{{ s.row.deadlineStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="流程状态" width="106" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="s">
            <span class="safety-action-context">{{ s.row.eventNo }} · {{ s.row.subjectNo || '筛选号未知' }}</span>
            <el-tooltip content="打开事件详情：查看完整病史、判定依据、随访与流程轨迹" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`查看事件 ${s.row.eventNo}`" @click="viewDetail(s.row)">查看</el-button>
            </el-tooltip>
            <el-tooltip content="由「流程配置 → SAE / SUSAR 上报流程」驱动，按当前节点审批或退回" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`处理事件 ${s.row.eventNo} 的流程`" @click="emit('view-process', s.row)">流程处理</el-button>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="SAE">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="rows.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>

  </PageFrame>
</template>

<style scoped>
.saf-sae-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #f4e4e8; border: 1px solid #e8ccd4; color: #9b3a3a;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.saf-sae-kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-bottom: 10px; }
.se-actions { display: flex; align-items: center; gap: 9px; padding: 10px 2px 0; flex-wrap: wrap; }
.se-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.se-spacer { flex: 1; }

@media (max-width: 1280px) { .saf-sae-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .saf-sae-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
