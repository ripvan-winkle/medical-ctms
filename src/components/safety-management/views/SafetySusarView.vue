<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, onDeactivated, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download, Document } from '@element-plus/icons-vue'
import { useSafetyManagement } from '../../../composables/useSafetyManagement.js'
import { useScopedSafetyReport } from '../../../composables/useScopedSafetyReport.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { safetyMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'
import SusarReportDialog from '../dialogs/SusarReportDialog.vue'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const emit = defineEmits(['view-detail', 'view-process'])

const {
  records, susarRows, dsurRows, kpis, statusType, deadlineType, workspaceProjectNo,
  reportVisible, selected,
  openSusarReport, exportSusar
} = useSafetyManagement()
const { projectId } = useWorkspaceProject()
const ownerProjectId = projectId.value
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'safety', { key: 'susar' }, safetyMenuRoles))
const report = useScopedSafetyReport({ records, projectNo: workspaceProjectNo, role, allowed, selected, visible: reportVisible, open: openSusarReport, exportReport: exportSusar })
onDeactivated(() => { reportVisible.value = false })

const typeFilter = ref('SUSAR')

/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied。
 *  typeFilter 是「SUSAR / DSUR」数据源切换（非筛选），保持实时、不进 applied。 */
const EMPTY_FILTER = { keyword: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const baseRows = computed(() => (typeFilter.value === 'DSUR' ? dsurRows.value : susarRows.value))
const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return baseRows.value.filter(r => {
    if (!key) return true
    return [r.eventNo, r.subjectNo, r.subjectName, r.eventName, r.reportTarget].some(v => String(v || '').toLowerCase().includes(key))
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, ownerProjectId, 'safety', 'susar']), {
  appliedKeyword: toRef(applied, 'keyword'), draftKeyword: toRef(draft, 'keyword'), typeFilter, searchOpen, currentPage, pageSize
}, total)

/** 模拟提醒分类，实际申办者报告应依适用要求 */
const deadlineHint = computed(() => {
  const list = susarRows.value
  const urgent = list.filter(r => ['危及生命', '死亡'].includes(r.severity)).length
  const normal = list.length - urgent
  return { urgent, normal }
})

function reset() { resetFilter() }
function viewDetail(row) { emit('view-detail', row) }

function exportList() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的记录')
  const header = ['事件编号', '类型', '筛选号', '试验参与者', '事件名称', '发生时间', '严重程度', '相关性', '上报对象', '模拟提醒状态', '状态']
  downloadCsv(`${typeFilter.value}报告_${workspaceProjectNo.value || '项目'}.csv`, header, rows.value.map(r => [r.eventNo, r.eventType, r.subjectNo, r.subjectName, r.eventName, r.occurredAt, r.severity, r.relationship, r.reportTarget || '—', r.deadlineStatus, r.status]))
  ElMessage.success(`已导出 ${rows.value.length} 条记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap safety-event-list">
    <PageHeader title="SUSAR" />
    <div class="saf-susar-note">
      <b>SUSAR</b>（可疑且非预期严重不良反应）由申办者持续评估，并按适用要求和时限向相关方报告。页面时效和状态为模拟提醒，不代表已实际递交。<b>DSUR</b> 为年度安全性更新报告演示。
    </div>

    <div class="saf-susar-kpis">
      <div class="saf-kpi danger"><span>SUSAR</span><b>{{ kpis.susar }}<em>例</em></b></div>
      <div class="saf-kpi"><span>DSUR</span><b>{{ kpis.dsur }}<em>例</em></b></div>
      <div class="saf-kpi danger"><span>危及生命/死亡</span><b>{{ kpis.fatal }}<em>例</em></b></div>
      <div class="saf-kpi ok"><span>模拟及时率</span><b>{{ kpis.timelyRate }}<em>%</em></b></div>
    </div>

    <div class="project-table-toolbar susar-head">
      <div class="project-table-toolbar-left">
        <strong>{{ typeFilter }} 报告</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions">
        <el-radio-group v-model="typeFilter" size="small">
          <el-radio-button label="SUSAR" value="SUSAR" />
          <el-radio-button label="DSUR" value="DSUR" />
        </el-radio-group>
        <div class="se-spacer"></div>
        <el-button type="primary" :icon="Download" @click="exportList">导出</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="事件编号 / 试验参与者 / 上报对象" :prefix-icon="Search" style="width: 240px" />
    </SearchPanel>

    <TableScrollRegion class="list-table-scroll" label="安全报告表格">
      <el-table data-ctms-table-id="7480aac0-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无此类报告">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="eventNo" label="事件编号" width="132" fixed="left" />
        <el-table-column label="试验参与者" width="112">
          <template #default="s">{{ s.row.subjectNo }} {{ s.row.subjectName }}</template>
        </el-table-column>
        <el-table-column prop="eventName" label="事件名称" min-width="150" show-overflow-tooltip />
        <el-table-column prop="occurredAt" label="发生时间" width="132" />
        <el-table-column prop="relationship" label="相关性" width="104" align="center" />
        <el-table-column prop="reportTarget" label="上报对象" min-width="130" show-overflow-tooltip />
        <el-table-column prop="severity" label="严重程度" width="92" align="center" fixed="right" />
        <el-table-column label="模拟提醒状态" width="104" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="deadlineType(s.row)" effect="plain" size="small">{{ s.row.deadlineStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="106" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="196" fixed="right">
          <template #default="s">
            <span class="safety-action-context">{{ s.row.eventNo }} · {{ s.row.subjectNo || '筛选号未知' }}</span>
            <el-tooltip content="打开事件详情：查看完整病史、判定依据、随访与流程轨迹" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`查看事件 ${s.row.eventNo}`" @click="viewDetail(s.row)">查看</el-button>
            </el-tooltip>
            <el-tooltip content="按角色推进流程：CRA 审核 / 申办方审核与上报 / 随访 / 结束事件" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`处理事件 ${s.row.eventNo} 的流程`" @click="emit('view-process', s.row)">流程处理</el-button>
            </el-tooltip>
            <el-tooltip content="生成并导出 SUSAR 报告（可疑且非预期严重不良反应）" placement="top" :show-after="200">
              <el-button type="primary" text   :icon="Document" :aria-label="`查看事件 ${s.row.eventNo} 的报告`" @click="report.show(s.row)">报告</el-button>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="SUSAR">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="rows.length" layout="total, sizes, prev, pager, next" small background />
    </PaginationScrollRegion>

    <SusarReportDialog v-model="reportVisible" :record="report.valid.value ? selected : null" @export="report.exportCurrent" />
  </PageFrame>
</template>

<style scoped>
.saf-susar-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #fbf4e2; border: 1px solid #f0e3bd; color: #8a6a00;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.saf-susar-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 10px; }
.se-spacer { flex: 1; }

@media (max-width: 1280px) { .saf-susar-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .saf-susar-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
