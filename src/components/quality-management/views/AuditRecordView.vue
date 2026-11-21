<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
/**
 * 稽查记录
 *
 * 稽查与质控 / 监查任务**同源**（同一张 `records`），本页把 `qualityType === '稽查'` 的
 * 任务单独呈现：一次稽查 = 一次体系级检查（稽查检查表 + 发现项分级 + CAPA）。
 *
 * 与「监查记录」的差别只在**上游形态**：
 *   监查 = SDV 逐例核对数据；稽查 = 按主题的检查表评估体系，发现项必须分级，整改是 CAPA。
 * 下游（问题台账 / 整改跟踪 / 关闭 / 报告 / 留痕）完全复用。
 */
import { computed, onMounted, reactive, ref, toRef, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { scopedQualityTask, canSaveQualityTask } from '../../../utils/qualityTaskScope.js'
import { Search, Plus, Download } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { auditFlow, auditTypeOptions, auditLevelOptions } from '../../../data/qualityManagement.js'
import AuditWorkbenchDrawer from '../dialogs/AuditWorkbenchDrawer.vue'
import AuditPlanDialog from '../dialogs/AuditPlanDialog.vue'
import { currentAccount, userRows, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const {
  auditTasks, exportCsv, workspaceProjectNo,
  advanceAudit, saveAudit, removeAudit, AUDIT_ACTIONS,
  auditFocusNo, clearAuditFocus
} = useQualityManagement()

const OPERATOR = userRows.find(u => u.account === currentAccount)?.name || currentAccount || '中心对接人'

const EMPTY_FILTER = { keyword: '', type: '', status: '' }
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
  return auditTasks.value.filter(item => {
    const a = item.audit || {}
    const matchKey = !key || [item.taskNo, item.projectName, a.auditor, a.basis, item.scope, item.owner]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey
      && (!applied.type || a.type === applied.type)
      && (!applied.status || item.status === applied.status)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)

/* ---------- KPI ---------- */
const kpis = computed(() => {
  const list = auditTasks.value
  const findings = list.flatMap(x => x.issueItems || [])
  const verified = findings.filter(x => x.capa?.verified).length
  return [
    { label: '稽查总数', value: list.length, note: '含内部 QA / 独立第三方' },
    { label: '进行中', value: list.filter(x => x.status === '进行中').length, note: '正在执行检查表' },
    { label: 'CAPA 中', value: list.filter(x => x.status === 'CAPA中').length, note: '有发现项待 CAPA' },
    { label: 'Critical 发现项', value: findings.filter(x => x.auditLevel === 'Critical').length, note: `共 ${findings.length} 条发现项` },
    { label: 'CAPA 已验证', value: `${verified}/${findings.length}`, note: `待验证 ${findings.filter(x => x.capa?.submittedAt && !x.capa?.verified).length}` }
  ]
})

function progressText(row) {
  const list = row.auditItems || []
  const done = list.filter(x => x.result && x.result !== '未评估').length
  return `${done}/${list.length}`
}
function levelCounts(row) {
  const f = row.issueItems || []
  return auditLevelOptions.map(l => ({ level: l, count: f.filter(x => x.auditLevel === l).length })).filter(x => x.count)
}
function capaProgress(row) {
  const f = row.issueItems || []
  if (!f.length) return '—'
  return `${f.filter(x => x.capa?.verified).length}/${f.length}`
}
function statusType(v) {
  if (v === '已关闭') return 'success'
  if (v === '进行中') return 'primary'
  if (v === 'CAPA中') return 'warning'
  return 'info'
}
function levelType(l) {
  if (l === 'Critical') return 'danger'
  if (l === 'Major') return 'warning'
  return 'info'
}

/* ---------- 工作台 / 计划 ---------- */
const workbenchVisible = computed(() => route.query.detail === 'audit-workbench')
const workbenchTask = computed(() => allowed.value ? scopedQualityTask(auditTasks.value, workspaceProjectNo.value, String(route.query.record || '')) : null)
function openWorkbench(row) {
  if (!allowed.value || scopedQualityTask(auditTasks.value, workspaceProjectNo.value, row.taskNo) !== row) return
  router.push({ query: { ...route.query, detail: 'audit-workbench', record: row.taskNo } })
}
function doAdvance(row) { if (!canEdit.value || scopedQualityTask(auditTasks.value, workspaceProjectNo.value, row?.taskNo) !== row) return ElMessage.warning('项目、权限或稽查记录已变化'); advanceAudit(row) }

/**
 * 被其它视图（「整改跟踪」里的稽查发现项）请求打开某条稽查的工作台
 *
 * ⚠️ 必须**在挂载时读当前值**：跳转的时序是「先设 auditFocusNo → 本页才被切过来挂载」，
 *    组件挂载时值**已经设好**，纯 `watch` 收不到这次变化（本仓库 `QualityTrackView`
 *    用的是同一套写法：setup 里读 `trackTaskNo.value`）。
 *    同时保留 watch 以覆盖「已在本页时又收到跳转」的情况。
 */
function consumeAuditFocus() {
  const no = auditFocusNo.value
  if (!no) return
  const row = auditTasks.value.find(x => x.taskNo === no)
  if (row) openWorkbench(row)
  clearAuditFocus()
}
onMounted(consumeAuditFocus)
watch(auditFocusNo, consumeAuditFocus)

const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-audit-record'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'auditRecord' }, qualityMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.auditRecord.edit'))
const planVisible = computed(() => route.query.detail === 'audit-plan-edit')
const recordKey = computed(() => String(route.query.record || ''))
const editingTask = computed(() => recordKey.value === 'new' ? null : scopedQualityTask(auditTasks.value, workspaceProjectNo.value, recordKey.value))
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
function openCreate() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'audit-plan-edit', record: 'new' } }) }
function openEdit(row) { if (canEdit.value && scopedQualityTask(auditTasks.value, workspaceProjectNo.value, row.taskNo) === row) router.push({ query: { ...route.query, detail: 'audit-plan-edit', record: row.taskNo } }) }
function closePlan() { const { detail, record, tab, mode, finding, ...query } = route.query; router.replace({ query }) }
function savePlan(payload) {
  const creating = recordKey.value === 'new'
  if (!canSaveQualityTask({ allowed: allowed.value, projectNo: workspaceProjectNo.value, openedProject: openedProject.value, source: editingTask.value, snapshot: sourceSnapshot.value, creating, mayEdit: editorAvailable.value }) || payload.projectNo !== workspaceProjectNo.value) return ElMessage.warning('项目、权限或稽查记录已变化，请重新打开')
  if (!saveAudit(payload)) return ElMessage.warning('稽查记录不存在或不唯一')
  planForm.value?.markBaseline()
  closePlan()
}

function doRemove(row) { if (!canEdit.value || scopedQualityTask(auditTasks.value, workspaceProjectNo.value, row?.taskNo) !== row) return ElMessage.warning('项目、权限或稽查记录已变化'); removeAudit(row) }

function exportRows() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的稽查记录')
  exportCsv(
    `稽查记录_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['稽查编号', '项目', '稽查类型', '稽查方', '依据', '方式', '计划日期', '实际日期',
      '检查表进度', '发现项', 'Critical', 'Major', 'Minor', 'CAPA 已验证', '中心对接人', '状态'],
    rows.value.map(r => {
      const f = r.issueItems || []
      return [
        r.taskNo, r.projectName || r.projectNo, r.audit?.type || '', r.audit?.auditor || '',
        r.audit?.basis || '', r.audit?.mode || '', r.audit?.plannedDate || '', r.audit?.actualDate || '',
        progressText(r), f.length,
        f.filter(x => x.auditLevel === 'Critical').length,
        f.filter(x => x.auditLevel === 'Major').length,
        f.filter(x => x.auditLevel === 'Minor').length,
        `${f.filter(x => x.capa?.verified).length}/${f.length}`, r.owner, r.status
      ]
    })
  )
  ElMessage.success(`已导出 ${rows.value.length} 条稽查记录（CSV）`)
}
</script>

<template>
  <div class="audit-record-root">
  <PageFrame v-show="!planVisible && !workbenchVisible" class="management-table-wrap">
    <PageHeader title="稽查记录" />
    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>稽查记录</strong>
        <span>共 {{ rows.length }} 条 · 按主题的检查表 + 发现项分级 + CAPA，与质控任务同源</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button :icon="Download" @click="exportRows">导出</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openCreate">新建稽查</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="稽查编号 / 稽查方 / 依据 / 对接人" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.type" clearable placeholder="稽查类型" style="width: 130px">
        <el-option v-for="i in auditTypeOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="状态" style="width: 120px">
        <el-option v-for="i in auditFlow" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <div class="qc-kpi-row">
      <div v-for="k in kpis" :key="k.label" class="qc-kpi-card">
        <span>{{ k.label }}</span>
        <b>{{ k.value }}</b>
        <em>{{ k.note }}</em>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="稽查记录表格">
      <el-table data-ctms-table-id="515a4a88-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table quality-table">
        <el-table-column type="index" label="序号" width="52" align="center" fixed="left" />
        <el-table-column prop="taskNo" label="稽查编号" width="112" fixed="left" />
        <el-table-column prop="projectName" label="项目" min-width="136" show-overflow-tooltip />
        <el-table-column label="稽查类型" width="118">
          <template #default="s">{{ s.row.audit?.type || '—' }}</template>
        </el-table-column>
        <el-table-column label="稽查方" width="130" show-overflow-tooltip>
          <template #default="s">{{ s.row.audit?.auditor || '—' }}</template>
        </el-table-column>
        <el-table-column label="方式" width="60" align="center">
          <template #default="s">{{ s.row.audit?.mode || '—' }}</template>
        </el-table-column>
        <el-table-column label="计划 / 实际" width="176">
          <template #default="s">
            {{ s.row.audit?.plannedDate || '—' }}
            <em class="qa-actual">/ {{ s.row.audit?.actualDate || '未执行' }}</em>
          </template>
        </el-table-column>
        <el-table-column label="检查表" width="76" align="center">
          <template #default="s">{{ progressText(s.row) }}</template>
        </el-table-column>
        <el-table-column label="发现项" width="150">
          <template #default="s">
            <template v-if="levelCounts(s.row).length">
              <el-tag v-for="l in levelCounts(s.row)" :key="l.level" :type="levelType(l.level)" effect="plain" size="small" class="qa-level-tag">
                {{ l.level }} {{ l.count }}
              </el-tag>
            </template>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="CAPA" width="70" align="center">
          <template #default="s">{{ capaProgress(s.row) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="76" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="212" fixed="right">
          <template #default="s">
            <TableRowActions><el-button type="primary" text   @click="openWorkbench(s.row)">{{ canEdit ? '执行稽查' : '查看稽查' }}</el-button>
            <template v-if="canEdit">
              <el-button type="primary" text   @click="openEdit(s.row)">编辑</el-button>
              <el-button type="primary" text v-if="AUDIT_ACTIONS[s.row.status]"   @click="doAdvance(s.row)">{{ AUDIT_ACTIONS[s.row.status] }}</el-button>
              <el-button type="primary" text v-else  disabled>已关闭</el-button>
              <el-button type="primary" text v-if="['待准备', '已确认'].includes(s.row.status)"   @click="doRemove(s.row)">删除</el-button>
            </template></TableRowActions>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="质控审计">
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
  <AuditWorkbenchDrawer v-if="workbenchVisible" :key="`${workspaceProjectNo}:${route.query.record}`" :model-value="true" :available="!!workbenchTask" :editable="canEdit" :task="workbenchTask" @update:model-value="closePlan" />
  <AuditPlanDialog v-if="planVisible" :key="`${workspaceProjectNo}:${recordKey}`" ref="planForm" :model-value="true" :available="editorAvailable" :task="editingTask" :default-owner="OPERATOR" @update:model-value="closePlan" @save="savePlan" />
  </div>
</template>

<style scoped>
.audit-record-root { min-height: 0; height: 100%; }
@media (max-width: 767px) { .qc-kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }
.qc-kpi-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; padding: 10px 12px 0; }
.qc-kpi-card { padding: 10px 12px; border: 1px solid #e6e6e7; background: #f7f7f8; }
.qc-kpi-card span { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qc-kpi-card b { display: inline-block; margin-top: 4px; color: #24242d; font-size: 19px; font-weight: 500; }
.qc-kpi-card em { display: block; margin-top: 2px; font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qa-actual { font-style: normal; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.qa-level-tag { margin-right: 4px; }

@media (max-width: 1280px) { .qc-kpi-row { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .qc-kpi-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
