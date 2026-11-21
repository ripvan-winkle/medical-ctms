<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { computed, onDeactivated, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { safetyMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { scopedSafetyEvent, safetyEventDraftError } from '../../../utils/safetyEventScope.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Refresh, Download, ArrowDown } from '@element-plus/icons-vue'
import { useSafetyManagement } from '../../../composables/useSafetyManagement.js'
import { useScopedSafetyReport } from '../../../composables/useScopedSafetyReport.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { safetySourceOptions, safetyStatusOptions, safetyTypeOptions } from '../../../data/safetyManagement.js'
import SafetyFormDialog from '../dialogs/SafetyFormDialog.vue'
import SusarReportDialog from '../dialogs/SusarReportDialog.vue'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'

const {
  records, projectRecords, statusType, deadlineType, syncType, workspaceProjectNo,
  reportVisible, editing, selected,
  openSusarReport,
  saveRecord, submitEvent, exportSusar, removeDraft, mockEdcPull
} = useSafetyManagement()

const emit = defineEmits(['view-detail', 'view-process'])
const route = useRoute(), router = useRouter()
const { projectId } = useWorkspaceProject()
const ownerProjectId = projectId.value
const { role } = useRoleManagement()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'safety', { key: 'events' }, safetyMenuRoles))
const canEdit = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('safety.events.edit'))
const report = useScopedSafetyReport({ records, projectNo: workspaceProjectNo, role, allowed, selected, visible: reportVisible, open: openSusarReport, exportReport: exportSusar })
const formVisible = computed(() => projectId.value === ownerProjectId && route.query.view === 'events' && route.query.detail === 'safety-event-edit')
onDeactivated(() => { reportVisible.value = false })
const recordKey = computed(() => typeof route.query.record === 'string' ? route.query.record : '')
const source = computed(() => recordKey.value === 'new' ? null : scopedSafetyEvent(records.value, workspaceProjectNo.value, recordKey.value))
const editorAccess = computed(() => canEdit.value && (recordKey.value === 'new' || !!source.value))
const openedProject = ref(''), openedRole = ref(''), originalSnapshot = ref(''), formRef = ref(null)
const editorMounted = ref(false)
const available = computed(() => editorMounted.value && editorAccess.value && openedProject.value === workspaceProjectNo.value && openedRole.value === role.value && (recordKey.value === 'new' || JSON.stringify(source.value) === originalSnapshot.value))
let initializedKey = ''
watch([formVisible, recordKey, editorAccess], ([open, record, permitted]) => {
  if (!open) { initializedKey = ''; editorMounted.value = false; return }
  const key = JSON.stringify([ownerProjectId, record])
  if (initializedKey && initializedKey !== key) { initializedKey = ''; editorMounted.value = false }
  if (!permitted || initializedKey) return
  initializedKey = key
  openedProject.value = workspaceProjectNo.value
  openedRole.value = role.value
  originalSnapshot.value = source.value ? JSON.stringify(source.value) : ''
  editorMounted.value = true
}, { immediate: true, flush: 'sync' })
function openAdd() { if (canEdit.value) router.push({ query: { ...route.query, detail: 'safety-event-edit', record: 'new' } }) }
function openEdit(row) { if (canEdit.value && scopedSafetyEvent(records.value, workspaceProjectNo.value, row.eventNo) === row) router.push({ query: { ...route.query, detail: 'safety-event-edit', record: row.eventNo } }) }
function closeForm() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function handleSave(payload) {
  const error = safetyEventDraftError({ allowed: available.value, projectNo: workspaceProjectNo.value, openedProject: openedProject.value, source: source.value, snapshot: originalSnapshot.value, creating: recordKey.value === 'new', draft: payload })
  if (error) return ElMessage.warning(error)
  editing.value = recordKey.value === 'new' ? null : source.value
  saveRecord(payload)
  formRef.value?.markBaseline(); closeForm()
}


/** 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied */
const EMPTY_FILTER = { keyword: '', eventType: '', statusFilter: '', sourceFilter: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() { Object.assign(draft, EMPTY_FILTER); Object.assign(applied, EMPTY_FILTER) }

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return projectRecords.value.filter(item => {
    const matchKey = !key || [item.eventNo, item.subjectNo, item.subjectName, item.eventName, item.reporter, item.cra, item.sponsorReviewer]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey
      && (!applied.eventType || item.eventType === applied.eventType)
      && (!applied.statusFilter || item.status === applied.statusFilter)
      && (!applied.sourceFilter || item.source === applied.sourceFilter)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)
useRoleListState(role, JSON.stringify([currentAccount, ownerProjectId, 'safety', 'events']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)


function reset() { resetFilter() }

/* ---------------- 操作列：按钮作用说明 ---------------- */
const ACTION_DESC = {
  view: '打开事件详情：查看完整病史、判定依据、随访与流程轨迹',
  edit: '修改事件基本信息、严重程度与相关性判定（变更前后值均留痕）',
  submit: '模拟提交草稿至 CRA 审核，并更新模拟 EDC 状态',
  process: '打开上报流程：由「流程配置 → SAE / SUSAR 上报流程」驱动，按当前节点审批或退回',
  susar: '生成并导出 SUSAR 报告（可疑且非预期严重不良反应）',
  edc: '生成一条模拟 EDC 安全事件',
  delete: '删除未上报的事件草稿'
}

const moreActions = [
  { key: 'edit', label: '修改' },
  { key: 'process', label: '流程处理' },
  { key: 'susar', label: 'SUSAR 报告', only: r => r.eventType === 'SUSAR' },
  { key: 'delete', label: '删除草稿', only: r => ['待提交', 'DSUR待上报'].includes(r.status) }
]

function runAction(key, row) {
  if (key === 'edit') return openEdit(row)
  if (key === 'process') return emit('view-process', row)
  if (key === 'susar') return report.show(row)
  if (key === 'delete') return doRemove(row)
}
function actionsFor(row) { return moreActions.filter(a => (canEdit.value || !['edit', 'delete'].includes(a.key)) && (!a.only || a.only(row))) }

async function doRemove(row) {
  if (!canEdit.value || scopedSafetyEvent(records.value, workspaceProjectNo.value, row.eventNo) !== row) return
  const context = workspaceProjectNo.value, openedAs = role.value, snapshot = JSON.stringify(row)
  const confirmed = await ElMessageBox.confirm(`确认删除 ${row.eventNo}？`, '提示', { type: 'warning' }).then(() => true).catch(() => false)
  if (!confirmed) return
  if (!canEdit.value || role.value !== openedAs || workspaceProjectNo.value !== context || scopedSafetyEvent(records.value, context, row.eventNo) !== row || JSON.stringify(row) !== snapshot) return ElMessage.warning('项目、权限或事件已变化，请重新检查')
  removeDraft(row)
}
function doSubmit(row) { if (canEdit.value && scopedSafetyEvent(records.value, workspaceProjectNo.value, row.eventNo) === row) submitEvent(row) }
function doMockEdcPull() { if (canEdit.value) mockEdcPull() }
function viewDetail(row) { emit('view-detail', row) }

function exportList() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的事件')
  const header = ['事件编号', '类型', '筛选号', '试验参与者', '事件名称', '发生时间', '来源', '严重程度', '相关性', '模拟提醒状态', '模拟流程状态', 'EDC同步']
  downloadCsv(`安全事件台账_${workspaceProjectNo.value || '项目'}.csv`, header, rows.value.map(r => [r.eventNo, r.eventType, r.subjectNo, r.subjectName, r.eventName, r.occurredAt, r.source, r.severity, r.relationship, r.deadlineStatus, r.status, r.edcSync]))
  ElMessage.success(`已导出 ${rows.value.length} 条事件（CSV）`)
}
</script>

<template>
  <div class="safety-events-root">
  <PageFrame v-show="!formVisible" class="management-table-wrap safety-event-list">
    <PageHeader title="安全事件台账" />
    <el-alert title="安全事件和流程状态均为前端模拟，不代表实际对外报告；内部审批不是 SAE 报告的前置条件。" type="info" :closable="false" show-icon />
    <el-alert class="safety-mock-notice" title="安全事件、上报流程及 EDC 同步均为前端模拟，不会提交至真实系统；会话刷新后重置。" type="info" :closable="false" show-icon />
    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="事件编号 / 试验参与者 / 事件名称" :prefix-icon="Search" style="width: 240px" />
      <el-select v-if="searchOpen" v-model="draft.eventType" clearable placeholder="事件类型" style="width: 130px">
        <el-option v-for="i in safetyTypeOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.statusFilter" clearable placeholder="模拟流程状态" style="width: 130px">
        <el-option v-for="i in safetyStatusOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.sourceFilter" clearable placeholder="来源" style="width: 130px">
        <el-option v-for="i in safetySourceOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <div class="se-actions">
      <span class="se-count">共 {{ rows.length }} 例</span>
      <div class="se-spacer"></div>
      <el-button :icon="Download" @click="exportList">导出筛选结果</el-button>
      <el-button v-if="canEdit" :icon="Refresh" @click="doMockEdcPull">模拟 EDC 同步</el-button>
      <el-button v-if="canEdit" type="primary" :icon="Plus" @click="openAdd">新增事件</el-button>
    </div>

    <TableScrollRegion class="list-table-scroll" label="安全事件表格">
      <el-table data-ctms-table-id="safety-events" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="46" align="center" fixed="left" />
        <el-table-column prop="eventNo" label="事件编号" width="132" fixed="left" />
        <el-table-column prop="eventType" label="类型" width="70" align="center">
          <template #default="s">
            <el-tag :type="s.row.eventType === 'SUSAR' ? 'danger' : s.row.eventType === 'DSUR' ? 'info' : 'warning'" effect="plain" size="small">{{ s.row.eventType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="subjectNo" label="筛选号" width="80" />
        <el-table-column prop="subjectName" label="试验参与者" width="70" />
        <el-table-column prop="eventName" label="事件名称" min-width="118" show-overflow-tooltip />
        <el-table-column prop="occurredAt" label="发生时间" width="134" />
        <el-table-column prop="source" label="来源" width="68" />
        <el-table-column prop="severity" label="严重程度" width="80" align="center" fixed="right" />
        <el-table-column label="模拟提醒状态" width="86" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="deadlineType(s.row)" effect="plain" size="small">{{ s.row.deadlineStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="模拟流程状态" width="90" align="center" fixed="right">
          <template #default="s"><el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column label="EDC 同步" width="76" align="center" fixed="right">
          <template #default="s"><el-tag :type="syncType(s.row.edcSync)" effect="plain" size="small">{{ s.row.edcSync }}</el-tag></template>
        </el-table-column>

        <!-- 操作列：高频带 tooltip，其余收进「更多」并附用途说明 -->
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="s">
            <span class="safety-action-context">{{ s.row.eventNo }} · {{ s.row.subjectNo || '筛选号未知' }}</span>
            <el-tooltip :content="ACTION_DESC.view" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`查看事件 ${s.row.eventNo}`" @click="viewDetail(s.row)">查看</el-button>
            </el-tooltip>
            <el-tooltip v-if="canEdit && ['待提交', 'DSUR待上报'].includes(s.row.status)" :content="ACTION_DESC.submit" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`提交事件 ${s.row.eventNo}`" @click="doSubmit(s.row)">提交</el-button>
            </el-tooltip>
            <el-dropdown trigger="click" @command="k => runAction(k, s.row)">
              <el-button type="primary" text   :aria-label="`事件 ${s.row.eventNo} 的更多操作`">更多<el-icon class="saf-more-icon"><ArrowDown /></el-icon></el-button>
              <template #dropdown>
                <el-dropdown-menu class="saf-action-menu">
                  <el-dropdown-item v-for="a in actionsFor(s.row)" :key="a.key" :command="a.key">
                    <div class="saf-action-item">
                      <b>{{ a.label }}</b>
                      <span>{{ ACTION_DESC[a.key] }}</span>
                    </div>
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="安全事件">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>


    <SusarReportDialog v-model="reportVisible" :record="report.valid.value ? selected : null" @export="report.exportCurrent" />
  </PageFrame>
  <PageFrame v-if="formVisible && !editorMounted" kind="workspace" class="safety-form-page">
    <PageHeader title="安全事件不可编辑"><template #back><PageBackButton @click="closeForm">返回事件台账</PageBackButton></template></PageHeader>
    <el-alert title="安全事件和流程状态均为前端模拟，不代表实际对外报告；内部审批不是 SAE 报告的前置条件。" type="info" :closable="false" show-icon />
    <el-empty description="事件不存在、项目无法确认或无权编辑" />
  </PageFrame>
  <SafetyFormDialog v-if="formVisible && editorMounted" :key="`${ownerProjectId}:${recordKey}`" ref="formRef" :model-value="true" :available="available" :record="source" :project-no="workspaceProjectNo" @update:model-value="closeForm" @save="handleSave" />
  </div>

</template>

<style scoped>
.safety-events-root { height: 100%; min-height: 0; }
.safety-mock-notice { flex: 0 0 auto; }
.saf-more-icon { margin-left: 2px; }
.se-actions { display: flex; align-items: center; gap: 9px; padding: 10px 2px 0; flex-wrap: wrap; }
.se-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.se-spacer { flex: 1; }
</style>
