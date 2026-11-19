<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { computed, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { qualityLevelOptions, qualityStatusOptions } from '../../../data/qualityManagement.js'

const emit = defineEmits(['view-detail'])
const { role } = useRoleManagement()
const ownerProjectId = useWorkspaceProject().projectId.value

const {
  issueRows, kpis, exportCsv, workspaceProjectNo, statusType, levelType,
  
} = useQualityManagement()

const EMPTY_FILTER = { keyword: '', level: '', status: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return issueRows.value.filter(r => {
    if (applied.level && r.issueLevel !== applied.level) return false
    if (applied.status && r.status !== applied.status) return false
    if (key && ![r.taskNo, r.issueContent, r.owner, r.checker].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, String(ownerProjectId || ''), 'quality', 'issues']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)

/** 按等级统计未关闭问题 */
const openByLevel = computed(() => ({
  major: issueRows.value.filter(r => r.issueLevel === '重大' && r.status !== '已关闭').length,
  normal: issueRows.value.filter(r => r.issueLevel === '一般' && r.status !== '已关闭').length,
  hint: issueRows.value.filter(r => r.issueLevel === '提示' && r.status !== '已关闭').length
}))

function exportIssues() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的问题记录')
  exportCsv(
    `质控问题台账_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['质控编号', '质控类型', '核查阶段', '问题等级', '问题数', '问题描述', '建议整改', '整改责任人', '完成期限', '状态', '整改回复'],
    rows.value.map(r => [r.taskNo, r.qualityType, r.checkStage, r.issueLevel || '—', r.issueCount || 0,
      r.issueContent || '', r.suggestedAction || '', r.owner, r.dueDate, r.status, r.response || ''])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条问题记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap">
    <PageHeader title="质控问题" />
    <div class="qc-issue-kpis">
      <div class="qc-issue-kpi"><span>问题总数</span><b>{{ kpis.issues }}<em>个</em></b></div>
      <div class="qc-issue-kpi danger"><span>重大（未关闭）</span><b>{{ openByLevel.major }}<em>个</em></b></div>
      <div class="qc-issue-kpi warn"><span>一般（未关闭）</span><b>{{ openByLevel.normal }}<em>个</em></b></div>
      <div class="qc-issue-kpi"><span>提示（未关闭）</span><b>{{ openByLevel.hint }}<em>个</em></b></div>
    </div>

    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>问题台账</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button type="primary" :icon="Download" @click="exportIssues">导出</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="质控编号 / 问题 / 责任人" :prefix-icon="Search" style="width: 220px" />
      <el-select v-if="searchOpen" v-model="draft.level" clearable placeholder="问题等级" style="width: 130px">
        <el-option v-for="i in qualityLevelOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="处理状态" style="width: 130px">
        <el-option v-for="i in qualityStatusOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion class="list-table-scroll" label="质控问题台账表格">
      <el-table data-ctms-table-id="8e14ac72-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前项目暂无质控问题">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="taskNo" label="质控编号" width="118" />
        <el-table-column prop="qualityType" label="质控类型" width="88" />
        <el-table-column prop="checkStage" label="核查阶段" width="88" />
        <el-table-column label="等级" width="78" align="center">
          <template #default="s">
            <el-tag v-if="s.row.displayLevel" :type="levelType(s.row.displayLevel)" effect="plain" size="small">{{ s.row.displayLevel }}</el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="96" align="center">
          <template #default="s">
            <el-tag :type="s.row.source === 'checklist' ? 'primary' : s.row.source === 'sdv' ? 'warning' : s.row.source === 'audit' ? 'danger' : 'info'" effect="plain" size="small">{{ s.row.sourceLabel }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="issueContent" label="问题描述" min-width="220" show-overflow-tooltip />
        <el-table-column prop="suggestedAction" label="建议整改" min-width="160" show-overflow-tooltip />
        <el-table-column prop="owner" label="整改责任人" width="96" />
        <el-table-column prop="dueDate" label="完成期限" width="98" />
        <el-table-column label="状态" width="84" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" fixed="right">
          <template #default="s">
            <el-button type="primary" text   @click="emit('view-detail', s.row)">查看</el-button>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="质控问题">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>

  </PageFrame>
</template>

<style scoped>
.qc-issue-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 10px; }
.qc-issue-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 11px 14px; }
.qc-issue-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-issue-kpi b { display: block; margin-top: 5px; font-size: 21px; color: #24242d; }
.qc-issue-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.qc-issue-kpi.danger b { color: #a01838; }
.qc-issue-kpi.warn b { color: #d69e00; }

@media (max-width: 1280px) { .qc-issue-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .qc-issue-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
