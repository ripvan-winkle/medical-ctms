<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
/**
 * 监查记录
 *
 * 监查与质控任务**同源**（同一张 `records`），本页只是把 `qualityType === '监查'` 的
 * 任务单独呈现：一次监查 = 一次来访（计划 + SDV 源数据核查 + 监查访视 + 发现项）。
 *
 * ⚠️ 原先这里是独立的「监查稽查」页（外部来访计划表，findings 只是个数字）——
 *    "接待计划"与"检查记录"两张皮。现已并入监查任务，接待计划就是监查的计划信息。
 * 上游检查形态与质控不同（SDV vs SOP Checklist），**下游闭环完全复用**：
 * 发现项 → 问题台账 → 整改回复 → 复核关闭 → 报告 → 留痕。
 */
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { scopedQualityTask, canSaveQualityTask } from '../../../utils/qualityTaskScope.js'
import { ElMessage } from 'element-plus'
import { Search, Plus, Download } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { monitoringStatusOptions, monitoringTypeOptions, monitoringModeOptions } from '../../../data/qualityManagement.js'
import MonitoringWorkbenchDrawer from '../dialogs/MonitoringWorkbenchDrawer.vue'
import MonitoringPlanDialog from '../dialogs/MonitoringPlanDialog.vue'
import { currentAccount, userRows, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const {
  monitoringTasks, exportCsv, workspaceProjectNo,
  advanceMonitoring, saveMonitoring, removeMonitoring, MONITORING_ACTIONS
} = useQualityManagement()

const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '中心对接人'

const EMPTY_FILTER = { keyword: '', type: '', mode: '', status: '' }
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
  return monitoringTasks.value.filter(item => {
    const m = item.monitoring || {}
    const matchKey = !key || [item.taskNo, item.projectName, m.executor, m.sponsor, item.scope, item.owner, item.cra]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey
      && (!applied.type || m.type === applied.type)
      && (!applied.mode || m.mode === applied.mode)
      && (!applied.status || item.status === applied.status)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)

/* ---------- KPI ---------- */
const kpis = computed(() => {
  const list = monitoringTasks.value
  const allSdv = list.flatMap(x => x.sdvRows || [])
  const sdvDone = allSdv.filter(x => x.result && x.result !== '未核对').length
  return [
    { label: '监查总数', value: list.length, note: '含监查 / 稽查 / 监管检查' },
    { label: '进行中', value: list.filter(x => x.status === '进行中').length, note: '正在执行 SDV 与访视' },
    { label: '待回复', value: list.filter(x => x.status === '待回复').length, note: '有发现项待整改回复' },
    { label: 'SDV 完成率', value: `${allSdv.length ? Math.round(sdvDone / allSdv.length * 100) : 0}%`, note: `已核对 ${sdvDone}/${allSdv.length} 条` },
    { label: '发现项', value: list.reduce((s, x) => s + (x.issueItems || []).length, 0), note: `未关闭 ${list.reduce((s, x) => s + (x.issueItems || []).filter(i => i.status !== '已关闭').length, 0)} 项` }
  ]
})

function sdvText(row) {
  const list = row.sdvRows || []
  const done = list.filter(x => x.result && x.result !== '未核对').length
  return `${done}/${list.length}`
}
function sdvDiff(row) {
  return (row.sdvRows || []).filter(x => x.result === '有差异').length
}
function statusType(v) {
  if (v === '已关闭') return 'success'
  if (v === '进行中') return 'primary'
  if (v === '待回复') return 'warning'
  return 'info'
}

/* ---------- 工作台 / 计划 ---------- */
const workbenchVisible = computed(() => route.query.detail === 'monitoring-workbench')
const workbenchTask = computed(() => allowed.value ? scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, String(route.query.record || '')) : null)
function openWorkbench(row) {
  if (!allowed.value || scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, row.taskNo) !== row) return
  router.push({ query: { ...route.query, detail: 'monitoring-workbench', record: row.taskNo } })
}
function doAdvance(row) {
  if (!canEdit.value || scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, row?.taskNo) !== row) return ElMessage.warning('项目、权限或监查记录已变化')
  advanceMonitoring(row)
}

const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-monitoring'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'monitoring' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.monitoring.edit'))
const planVisible = computed(() => route.query.detail === 'monitoring-plan-edit')
const recordKey = computed(() => String(route.query.record || ''))
const editingTask = computed(() => recordKey.value === 'new' ? null : scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, recordKey.value))
const editorAccess = computed(() => canEdit.value && (recordKey.value === 'new' || !!editingTask.value))
const openedProject = ref(''), openedRole = ref(''), sourceSnapshot = ref(''), planForm = ref(null)
const editorAvailable = computed(() => editorAccess.value && openedProject.value === workspaceProjectNo.value && openedRole.value === role.value && (recordKey.value === 'new' || JSON.stringify(editingTask.value) === sourceSnapshot.value))
let initializedEditor = ''
watch([planVisible, recordKey, workspaceProjectNo, editorAccess], ([open]) => {
  if (!open) { initializedEditor = ''; return }
  if (!editorAccess.value) return
  const identity = `${workspaceProjectNo.value}:${recordKey.value}`
  if (initializedEditor === identity) return
  initializedEditor = identity
  openedProject.value = workspaceProjectNo.value
  openedRole.value = role.value
  sourceSnapshot.value = editingTask.value ? JSON.stringify(editingTask.value) : ''
}, { immediate: true })
function openCreate() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'monitoring-plan-edit', record: 'new' } }) }
function openEdit(row) { if (canEdit.value && scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, row.taskNo) === row) router.push({ query: { ...route.query, detail: 'monitoring-plan-edit', record: row.taskNo } }) }
function closePlan() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function savePlan(payload) {
  const creating = recordKey.value === 'new'
  if (!canSaveQualityTask({ allowed: allowed.value, projectNo: workspaceProjectNo.value, openedProject: openedProject.value, source: editingTask.value, snapshot: sourceSnapshot.value, creating, mayEdit: editorAvailable.value }) || payload.projectNo !== workspaceProjectNo.value) return ElMessage.warning('项目、权限或监查记录已变化，请重新打开')
  if (!saveMonitoring(payload)) return
  planForm.value?.markBaseline()
  closePlan()
}

function doRemove(row) {
  if (!canEdit.value || scopedQualityTask(monitoringTasks.value, workspaceProjectNo.value, row?.taskNo) !== row) return ElMessage.warning('项目、权限或监查记录已变化')
  removeMonitoring(row)
}

function exportRows() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的监查记录')
  exportCsv(
    `监查记录_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['监查编号', '项目', '监查类型', '申办方/发起方', '执行方', '方式', '计划日期', '实际日期', '时长',
      '监查范围', 'SDV 完成', 'SDV 差异', '发现项', '中心对接人', '状态'],
    rows.value.map(r => [
      r.taskNo, r.projectName || r.projectNo, r.monitoring?.type || '', r.monitoring?.sponsor || '',
      r.monitoring?.executor || '', r.monitoring?.mode || '', r.monitoring?.plannedDate || '', r.monitoring?.actualDate || '',
      r.monitoring?.duration || '', r.scope, sdvText(r), sdvDiff(r), (r.issueItems || []).length, r.owner, r.status
    ])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条监查记录（CSV）`)
}
</script>

<template>
  <div class="monitoring-root">
  <PageFrame v-show="!planVisible && !workbenchVisible" class="management-table-wrap">
    <PageHeader title="监查记录" />
    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>监查记录</strong>
        <span>共 {{ rows.length }} 条 · 与质控任务同源，发现项直接进问题台账</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button :icon="Download" @click="exportRows">导出</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openCreate">新建监查</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="监查编号 / 执行方 / 范围 / 对接人" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.type" clearable placeholder="监查类型" style="width: 120px">
        <el-option v-for="i in monitoringTypeOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.mode" clearable placeholder="方式" style="width: 110px">
        <el-option v-for="i in monitoringModeOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="状态" style="width: 120px">
        <el-option v-for="i in monitoringStatusOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <div class="qc-kpi-row">
      <div v-for="k in kpis" :key="k.label" class="qc-kpi-card">
        <span>{{ k.label }}</span>
        <b>{{ k.value }}</b>
        <em>{{ k.note }}</em>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="监查记录表格">
      <el-table data-ctms-table-id="2b1cb463-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table quality-table">
        <el-table-column type="index" label="序号" width="52" align="center" fixed="left" />
        <el-table-column prop="taskNo" label="监查编号" width="112" fixed="left" />
        <el-table-column prop="projectName" label="项目" min-width="140" show-overflow-tooltip />
        <el-table-column label="监查类型" width="92">
          <template #default="s">{{ s.row.monitoring?.type || '—' }}</template>
        </el-table-column>
        <el-table-column label="执行方" width="120" show-overflow-tooltip>
          <template #default="s">{{ s.row.monitoring?.executor || '—' }}</template>
        </el-table-column>
        <el-table-column label="方式" width="62" align="center">
          <template #default="s">{{ s.row.monitoring?.mode || '—' }}</template>
        </el-table-column>
        <el-table-column label="计划 / 实际" width="176">
          <template #default="s">
            {{ s.row.monitoring?.plannedDate || '—' }}
            <em class="qm-actual">/ {{ s.row.monitoring?.actualDate || '未执行' }}</em>
          </template>
        </el-table-column>
        <el-table-column label="SDV 完成" width="110" align="center">
          <template #default="s">
            <span v-if="!s.row.sdvPlan" class="qm-na">不适用</span>
            <span v-else>{{ sdvText(s.row) }}<em v-if="sdvDiff(s.row)" class="qm-diff">（差 {{ sdvDiff(s.row) }}）</em></span>
          </template>
        </el-table-column>
        <el-table-column label="发现项" width="70" align="center">
          <template #default="s">
            <span :class="{ 'qc-issue-count': (s.row.issueItems || []).length }">{{ (s.row.issueItems || []).length }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="owner" label="中心对接人" width="90" />
        <el-table-column label="状态" width="76" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="272" fixed="right">
          <template #default="s">
            <TableRowActions><el-button type="primary" text   @click="openWorkbench(s.row)">{{ canEdit ? '执行监查' : '查看监查' }}</el-button>
            <template v-if="canEdit">
              <el-button type="primary" text   @click="openEdit(s.row)">编辑</el-button>
              <el-button type="primary" text v-if="MONITORING_ACTIONS[s.row.status]"   @click="doAdvance(s.row)">{{ MONITORING_ACTIONS[s.row.status] }}</el-button>
              <el-button type="primary" text v-else  disabled>已关闭</el-button>
              <el-button type="primary" text v-if="['待准备', '已确认'].includes(s.row.status)"   @click="doRemove(s.row)">删除</el-button>
            </template></TableRowActions>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="质控监查">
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
  <MonitoringWorkbenchDrawer v-if="workbenchVisible" :key="`${workspaceProjectNo}:${route.query.record}`" :model-value="true" :available="!!workbenchTask" :editable="canEdit" :task="workbenchTask" @update:model-value="closePlan" />
  <MonitoringPlanDialog v-if="planVisible" :key="`${workspaceProjectNo}:${recordKey}`" ref="planForm" :model-value="true" :available="editorAvailable" :task="editingTask" :default-owner="OPERATOR" @update:model-value="closePlan" @save="savePlan" />
  </div>
</template>

<style scoped>
.monitoring-root { min-height: 0; height: 100%; }
@media (max-width: 767px) { .qc-kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }
.qc-kpi-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; padding: 10px 12px 0; }
.qc-kpi-card { padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.qc-kpi-card span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qc-kpi-card b { display: inline-block; margin-top: 4px; color: #24242d; font-size: 19px; font-weight: 500; }
.qc-kpi-card em { display: block; margin-top: 2px; font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qm-actual { font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qm-na { color: #b3b8bf; }
.qm-diff { font-style: normal; color: #a01838; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }

@media (max-width: 1280px) { .qc-kpi-row { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .qc-kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
