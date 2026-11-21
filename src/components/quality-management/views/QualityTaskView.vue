<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { scopedQualityTask, canSaveQualityTask } from '../../../utils/qualityTaskScope.js'
import { pendingTaskApprovals } from '../../../utils/qualityIssueContext.js'
import { ElMessage } from 'element-plus'
import { Search, Plus, Download, ArrowDown, QuestionFilled, MagicStick } from '@element-plus/icons-vue'
import { useQualityManagement, scanDataTriggers, syncIssueSummary } from '../../../composables/useQualityManagement.js'
import { logQualityAudit } from '../../../data/qualityAudit.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import {
  qualityTypeOptions, qualityStageOptions, qualityLevelOptions, qualityStatusOptions
} from '../../../data/qualityManagement.js'
import QualityFormDialog from '../dialogs/QualityFormDialog.vue'
import QualityIssueDialog from '../dialogs/QualityIssueDialog.vue'
import QualityApproveDialog from '../dialogs/QualityApproveDialog.vue'
import QualityTrackDialog from '../dialogs/QualityTrackDialog.vue'
import QualityReplyDialog from '../dialogs/QualityReplyDialog.vue'
import QualityReturnDialog from '../dialogs/QualityReturnDialog.vue'
import QualityChecklistDialog from '../dialogs/QualityChecklistDialog.vue'
import { qualitySopTemplates } from '../../../data/qualityManagement.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'

const emit = defineEmits(['view-detail'])

const {
  projectRecords, projectPlans, problemCatalog, issueRows, exportCsv, workspaceProjectNo,
  statusType, levelType,
  trackVisible, replyVisible,
  returnVisible,
  editing, selected,
  openReply, openTrack, openReturn: beginReturn,
  saveRecord, startCheck, saveChecklist, saveIssue, saveReply, saveTrack, focusTrack,
  returnTask,
  finishWithoutIssue, generateReport, downloadReport,
  isQcTask
} = useQualityManagement()

const EMPTY_FILTER = { keyword: '', qualityType: '', checkStage: '', issueLevel: '', status: '', owner: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

/**
 * 自动检测（模拟系统巡检）
 *
 * 原型没有后端定时任务 ⇒ 用这个按钮扫一遍访视 / 药品数据：
 * 访视未完成、药品近效期/低库存 ⇒ 按匹配的质控计划自动生成任务。
 * 幂等：同一条来源重复点不会重复生成。
 */
function runAutoDetect() {
  if (!canCreate.value) return ElMessage.warning('当前项目或角色无权创建质控任务')
  const created = scanDataTriggers(workspaceProjectNo.value)
  if (!created.length) {
    ElMessage.info('本次巡检未发现需要自动生成质控任务的问题')
    return
  }
  ElMessage.success(`自动检测完成：生成 ${created.length} 条质控任务（${created.map(t => t.taskNo).join('、')}）`)
}

const ownerOptions = computed(() => [...new Set(projectRecords.value.map(x => x.owner).filter(Boolean))])

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return projectRecords.value.filter(item => {
    const matchKey = !key || [item.taskNo, item.planNo, item.scope, item.issueContent, item.checker, item.owner, item.cra]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey
      && (!applied.qualityType || item.qualityType === applied.qualityType)
      && (!applied.checkStage || item.checkStage === applied.checkStage)
      && (!applied.issueLevel || item.issueLevel === applied.issueLevel)
      && (!applied.status || item.status === applied.status)
      && (!applied.owner || item.owner === applied.owner)
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)

/* ---------------- 操作列：按钮作用说明 ---------------- */
/** 每个动作的用途说明，既用于 tooltip，也用于「更多」下拉的副标题 */
const ACTION_DESC = {
  view: '打开质控详情：查看 SOP Checklist 逐项结果、问题记录与操作历史',
  edit: '调整质控范围、责任人与完成期限等基本信息',
  return: '质控任务存在范围不清、责任人未落实等问题时退回，退回后不可再修改',
  start: '把任务置为「进行中」，记录开始核查的时间与执行人',
  checklist: '按绑定的 SOP 模板逐项记录核查结果（符合 / 不符合 / 不适用）',
  issue: '登记本次质控发现的问题，指定等级与整改责任人并发出整改通知',
  approve: '重大问题须审批通过才进入整改；退回则补充材料后重新提交',
  finish: '核查未发现问题：关闭任务并自动生成质控报告',
  reply: '整改责任人（PI / CRA / CRC）提交整改回复与佐证材料，只作用于这一条问题',
  track: '质控管理员复核整改结果：确认完成则关闭该问题，未完成则退回继续整改（关闭权限收紧在质控侧）',
  report: '基于 Checklist 结果生成结构化质控报告',
  download: '下载质控报告文件（Mock 导出为 txt）'
}

/** 「更多」里的动作，按当前状态过滤掉不适用的 */
const { role } = useRoleManagement()
const ADMIN_ROLES = ['系统管理员', '业务管理员']
const QC_ROLES = [...ADMIN_ROLES, 'QC', '质控管理员']
let taskActionContext = null
const route = useRoute(), router = useRouter()
const ownerPath = route.path
const tasksActive = computed(() => route.path === ownerPath && route.query.view === 'tasks')
const { projectId } = useWorkspaceProject()
useRoleListState(role, JSON.stringify([currentAccount, String(projectId.value || ''), 'quality', 'tasks']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)
const taskEditorOpen = computed(() => tasksActive.value && route.query.detail === 'quality-task-edit')
const checklistOpen = computed(() => tasksActive.value && route.query.detail === 'quality-checklist')
const issueOpen = computed(() => tasksActive.value && route.query.detail === 'quality-issue-create')
const recordKey = computed(() => String(route.query.record || ''))
const taskAllowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'tasks' }, qualityMenuRoles))
const sourceTask = computed(() => recordKey.value === 'new' ? null : scopedQualityTask(projectRecords.value, workspaceProjectNo.value, recordKey.value))
const canCreate = computed(() => taskAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('quality.tasks.edit'))
const editorAccess = computed(() => taskAllowed.value && (recordKey.value === 'new' ? canCreate.value : (!!sourceTask.value && !isQcTask(sourceTask.value) && QC_ROLES.includes(role.value))))
const openedProject = ref(''), openedEditorRole = ref(''), sourceSnapshot = ref(''), taskForm = ref(null)
const editorMounted = ref(false)
const editorAvailable = computed(() => editorAccess.value && editorMounted.value && openedProject.value === workspaceProjectNo.value && openedEditorRole.value === role.value && (recordKey.value === 'new' || JSON.stringify(sourceTask.value) === sourceSnapshot.value))
const checklistAvailable = computed(() => taskAllowed.value && QC_ROLES.includes(role.value) && !!sourceTask.value)
const checklistProject = ref(''), checklistSnapshot = ref(''), checklistForm = ref(null)
const issueProject = ref(''), issueSnapshot = ref(''), issueForm = ref(null)
const issueAvailable = computed(() => taskAllowed.value && QC_ROLES.includes(role.value) && !!sourceTask.value)
let initializedIssue = ''
watch([issueOpen, recordKey, workspaceProjectNo, issueAvailable], ([open]) => {
  if (!open) { initializedIssue = ''; return }
  if (!issueAvailable.value) return
  const identity = `${workspaceProjectNo.value}:${recordKey.value}`
  if (initializedIssue === identity) return
  initializedIssue = identity; issueProject.value = workspaceProjectNo.value; issueSnapshot.value = JSON.stringify(sourceTask.value)
}, { immediate: true })
function openIssue(row) { if (taskAllowed.value && QC_ROLES.includes(role.value) && scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row.taskNo) === row) router.push({ query: { ...route.query, detail: 'quality-issue-create', record: row.taskNo } }) }
let initializedChecklist = ''
watch([checklistOpen, recordKey, workspaceProjectNo, checklistAvailable], ([open]) => {
  if (!open) { initializedChecklist = ''; return }
  if (!checklistAvailable.value) return
  const identity = `${workspaceProjectNo.value}:${recordKey.value}`
  if (initializedChecklist === identity) return
  initializedChecklist = identity; checklistProject.value = workspaceProjectNo.value; checklistSnapshot.value = JSON.stringify(sourceTask.value)
}, { immediate: true })
function openChecklist(row) { if (taskAllowed.value && QC_ROLES.includes(role.value) && scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row.taskNo) === row) router.push({ query: { ...route.query, detail: 'quality-checklist', record: row.taskNo } }) }
function saveChecklistPage(payload) {
  if (!canSaveQualityTask({ allowed: checklistAvailable.value, projectNo: workspaceProjectNo.value, openedProject: checklistProject.value, source: sourceTask.value, snapshot: checklistSnapshot.value, creating: false, mayEdit: true })) return ElMessage.warning('项目、权限或任务已变化，请返回后重新打开')
  selected.value = sourceTask.value
  saveChecklist(payload)
  checklistForm.value?.markBaseline()
  closeTaskEditor()
}
let initializedEditor = ''
watch([taskEditorOpen, recordKey, editorAccess], ([open, record, permitted]) => {
  if (!open) { initializedEditor = ''; editorMounted.value = false; return }
  const identity = JSON.stringify([ownerPath, record])
  if (initializedEditor && initializedEditor !== identity) { initializedEditor = ''; editorMounted.value = false }
  if (!permitted || initializedEditor) return
  initializedEditor = identity
  openedProject.value = workspaceProjectNo.value
  openedEditorRole.value = role.value
  sourceSnapshot.value = sourceTask.value ? JSON.stringify(sourceTask.value) : ''
  editorMounted.value = true
}, { immediate: true, flush: 'sync' })
function openAdd() { if (canCreate.value) router.push({ query: { ...route.query, detail: 'quality-task-edit', record: 'new' } }) }
function openEdit(row) { if (taskAllowed.value && scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row.taskNo) === row && !isQcTask(row) && QC_ROLES.includes(role.value)) router.push({ query: { ...route.query, detail: 'quality-task-edit', record: row.taskNo } }) }
function closeTaskEditor() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function captureTaskAction(row, action) {
  if (!taskAllowed.value || !QC_ROLES.includes(role.value) || scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row?.taskNo) !== row) return false
  taskActionContext = { action, projectNo: workspaceProjectNo.value, role: role.value, taskNo: row.taskNo, snapshot: JSON.stringify(row) }
  return true
}
function taskActionValid(action) {
  const context = taskActionContext
  return !!context && context.action === action && context.projectNo === workspaceProjectNo.value && context.role === role.value && taskAllowed.value && QC_ROLES.includes(role.value) && scopedQualityTask(projectRecords.value, workspaceProjectNo.value, context.taskNo) === selected.value && JSON.stringify(selected.value) === context.snapshot
}
function openReturn(row) {
  if (!isQcTask(row) || !captureTaskAction(row, 'return')) return ElMessage.warning('任务不存在或当前角色无权退回')
  beginReturn(row)
}


/**
 * 操作项按角色收口（这是「回复问题」与「问题跟踪」的核心区别）：
 *   · 质控执行方 —— 建任务 / 跑 Checklist / 登记问题 / 复核并关闭
 *   · 整改责任方 —— 「回复问题」提交整改说明；但**关闭权限收紧在质控侧**（问题跟踪）
 * roles 为空数组 = 不限角色
 *
 * 纯质控任务（阶段/例行/专项）**只能退回、不能修改**（#1）；
 * 监查/稽查各有独立工作台，仍保留「修改任务」。
 */
function moreActionsFor(row) {
  const taskActions = isQcTask(row)
    ? [{ key: 'return', label: '退回任务', roles: QC_ROLES }]
    : [{ key: 'edit', label: '修改任务', roles: QC_ROLES }]
  const common = [
    { key: 'checklist', label: '执行 Checklist', roles: QC_ROLES },
    { key: 'issue', label: '登记问题', roles: QC_ROLES },
    { key: 'approve', label: '审批重大问题', roles: QC_ROLES },
    { key: 'finish', label: '无问题完成', roles: QC_ROLES },
    { key: 'reply', label: '回复问题', roles: [] },   // 责任人回复不限角色
    { key: 'track', label: '问题跟踪', roles: QC_ROLES },
    { key: 'report', label: '生成报告', roles: QC_ROLES },
    { key: 'download', label: '查看报告', roles: [] }
  ]
  return [...taskActions, ...common].filter(a => !a.roles.length || a.roles.includes(role.value))
}

/**
 * 任务页的「回复问题 / 问题跟踪」本质是**问题级**操作 ——
 * 一个任务可能有多条问题，必须逐条处理。
 * 因此这里不弹单条弹窗，而是跳到「整改跟踪」并自动筛选出该任务的全部问题。
 */
function openIssueAction(task, kind) {
  const list = issueRows.value.filter(r => r.taskId === task.id)
  if (!list.length) {
    ElMessage.warning('该任务暂无质控问题，请先「登记问题」')
    return
  }
  const open = list.filter(r => r.status !== '已关闭')
  // 只设置「跳转意图」——由 QualityManagementView 监听后切换子页（不依赖路由，避免 push 无变化时不触发）
  focusTrack(task.taskNo)
  if (!open.length) {
    ElMessage.info(`该任务的 ${list.length} 条问题均已闭环，已为你打开「整改跟踪」查看`)
    return
  }
  const tip = kind === 'reply'
    ? '责任人可逐条提交整改回复'
    : '质控管理员可逐条复核并关闭'
  ElMessage.success(`已打开「整改跟踪」并筛选 ${task.taskNo}：${open.length} 条待闭环问题，${tip}`)
}

function runAction(key, row) {
  if (!taskAllowed.value || scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row?.taskNo) !== row || !moreActionsFor(row).some(action => action.key === key)) return ElMessage.warning('项目、角色或任务已变化，请重新检查')
  if (key === 'edit') return openEdit(row)
  if (key === 'return') return openReturn(row)
  if (key === 'checklist') return openChecklist(row)
  if (key === 'issue') return openIssue(row)
  if (key === 'approve') return openApprove(row)
  if (key === 'reply') return openIssueAction(row, 'reply')
  if (key === 'track') return openIssueAction(row, 'track')
  if (key === 'report') { generateReport(row); return }
  if (key === 'download') { downloadReport(row); ElMessage.success('Mock 质控报告已导出'); return }
  if (key === 'finish') {
    finishWithoutIssue(row)
    ElMessage.success('质控任务已完成并生成报告')
  }
}

/* ---------- 重大问题审批（2026-10-27 补：任务页也能审批） ---------- */
const approveVisible = ref(false)

function openApprove(row) {
  if (!captureTaskAction(row, 'approve')) return ElMessage.warning('任务不存在或当前角色无权审批')
  const pending = pendingTaskApprovals(row)
  if (!pending.length) return ElMessage.warning('该任务没有待审批的重大问题')
  selected.value = row
  approveVisible.value = true
}

function nowTextSafe() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

function handleApproveSave(payload) {
  if (!taskActionValid('approve')) return ElMessage.warning('项目、权限或任务已变化，请重新打开')
  const row = selected.value
  if (!row) return
  const items = pendingTaskApprovals(row)
  if (!items.length) return ElMessage.warning('该任务没有待审批的重大问题')
  const approve = payload.decision === 'approve'
  const ts = nowTextSafe()
  items.forEach(i => {
    i.status = approve ? '待整改' : '已退回'
    i.approveBy = row.checker || '质控管理员'
    i.approveAt = ts
    i.approveDecision = approve ? '通过' : '退回'
    i.approveComment = payload.comment || ''
  })
  syncIssueSummary(row)
  row.updatedAt = ts
  row.history = row.history || []
  row.history.push({
    time: ts,
    action: approve ? `审批通过 ${items.length} 条重大问题（进入整改）` : `退回 ${items.length} 条重大问题（补充后重新提交）`,
    user: row.checker || '质控管理员'
  })
  logQualityAudit({ projectNo: row.projectNo, operator: row.checker || '质控管理员', role: 'QC', action: approve ? '审批通过重大问题' : '退回重大问题', target: row.taskNo, detail: `${approve ? '审批通过' : '退回'} ${items.length} 条重大问题；审批意见：${payload.comment}` })
  approveVisible.value = false
  ElMessage.success(approve ? `已审批通过 ${items.length} 条重大问题，进入整改` : `已退回 ${items.length} 条重大问题`)
}

function doStart(row) {
  if (!taskAllowed.value || !QC_ROLES.includes(role.value) || row?.status !== '待执行' || scopedQualityTask(projectRecords.value, workspaceProjectNo.value, row?.taskNo) !== row) return ElMessage.warning('任务不存在、状态已变化或当前角色无权核查')
  startCheck(row)
  ElMessage.success('质控任务已开始')
}
function handleIssueSave(payload) {
  if (!canSaveQualityTask({ allowed: issueAvailable.value, projectNo: workspaceProjectNo.value, openedProject: issueProject.value, source: sourceTask.value, snapshot: issueSnapshot.value, creating: false, mayEdit: true })) return ElMessage.warning('项目、权限或任务已变化，请返回后重新打开')
  selected.value = sourceTask.value
  saveIssue(payload)
  issueForm.value?.markBaseline()
  closeTaskEditor()
}
function handleReturnSave(payload) {
  if (!taskActionValid('return') || !isQcTask(selected.value)) return ElMessage.warning('项目、权限或任务已变化，请重新打开')
  returnTask(payload)
}
function handleReplySave(payload) {
  // 提示统一由 saveReply 给出（带问题编号），此处不再重复弹
  saveReply(payload)
}
function handleTrackSave(payload) {
  // 提示统一由 saveTrack 给出（带问题编号与闭环进度），此处不再重复弹
  saveTrack(payload)
}
function handleFormSave(payload) {
  const creating = recordKey.value === 'new'
  if (!canSaveQualityTask({ allowed: taskAllowed.value, projectNo: workspaceProjectNo.value, openedProject: openedProject.value, source: sourceTask.value, snapshot: sourceSnapshot.value, creating, mayEdit: editorAvailable.value }) || payload.projectNo !== workspaceProjectNo.value) return ElMessage.warning('项目、权限或任务已变化，请返回后重新打开')
  editing.value = creating ? null : sourceTask.value
  saveRecord(payload)
  taskForm.value?.markBaseline()
  closeTaskEditor()
}

function exportTasks() {
  if (!rows.value.length) return ElMessage.warning('没有可导出的任务')
  exportCsv(
    `质控任务_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['质控编号', '来源计划', '质控类型', '核查阶段', '频次', '质控范围', '问题等级', '问题数',
      '质控负责人', '整改责任人', '完成期限', '状态'],
    rows.value.map(r => [r.taskNo, r.planNo || '手工任务', r.qualityType, r.checkStage, r.frequency || '—',
      r.scope, r.issueLevel || '—', r.issueCount || 0, r.checker, r.owner, r.dueDate, r.status])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条质控任务（CSV）`)
}
</script>

<template>
  <div class="quality-task-root">
  <PageFrame v-show="!taskEditorOpen && !checklistOpen && !issueOpen" class="management-table-wrap">
    <PageHeader title="质控任务" />
    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>质控任务</strong>
        <span>共 {{ rows.length }} 条</span>
      </div>
      <div class="project-table-toolbar-right">
        <el-button :icon="Download" @click="exportTasks">导出筛选结果</el-button>
        <el-button v-if="canCreate" :icon="MagicStick" @click="runAutoDetect">自动检测</el-button>
        <el-button v-if="canCreate" type="primary" :icon="Plus" @click="openAdd">新建质控</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="质控编号 / 计划 / 问题 / 责任人" :prefix-icon="Search" style="width: 220px" />
      <el-select v-if="searchOpen" v-model="draft.qualityType" clearable placeholder="质控类型" style="width: 120px">
        <el-option v-for="i in qualityTypeOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.checkStage" clearable placeholder="核查阶段" style="width: 120px">
        <el-option v-for="i in qualityStageOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.issueLevel" clearable placeholder="问题等级" style="width: 120px">
        <el-option v-for="i in qualityLevelOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="处理状态" style="width: 120px">
        <el-option v-for="i in qualityStatusOptions" :key="i" :label="i" :value="i" />
      </el-select>
      <el-select v-if="searchOpen" v-model="draft.owner" clearable placeholder="责任人" style="width: 120px">
        <el-option v-for="i in ownerOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion class="list-table-scroll" label="质控任务">
      <el-table data-ctms-table-id="5930569e-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table quality-table">
        <el-table-column type="index" label="序号" width="52" align="center" fixed="left" />
        <el-table-column prop="taskNo" label="质控编号" width="108" fixed="left" />
        <!-- 106px 才放得下 QCP-2607-001，窄了会折成两行 -->
        <el-table-column prop="planNo" label="来源计划" width="106">
          <template #default="s">{{ s.row.planNo || '手工任务' }}</template>
        </el-table-column>
        <el-table-column prop="qualityType" label="质控类型" width="80" />
        <el-table-column prop="checkStage" label="核查阶段" width="80" />
        <el-table-column prop="frequency" label="频次" width="66">
          <template #default="s">{{ s.row.frequency || '—' }}</template>
        </el-table-column>
        <el-table-column prop="scope" label="质控范围" min-width="140" show-overflow-tooltip />
        <el-table-column label="问题数" width="64" align="center">
          <template #default="s">
            <span :class="{ 'qc-issue-count': s.row.issueCount }">{{ s.row.issueCount || 0 }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="checker" label="质控负责人" width="92" />
        <el-table-column prop="owner" label="整改责任人" width="82" />
        <el-table-column prop="dueDate" label="完成期限" width="90" />
        <el-table-column label="问题等级" width="78" align="center" fixed="right">
          <template #default="s">
            <el-tag v-if="s.row.issueLevel" :type="levelType(s.row.issueLevel)" effect="plain" size="small">{{ s.row.issueLevel }}</el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="76" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>

        <!-- 操作列：高频动作带 tooltip，其余收进「更多」下拉并附用途说明 -->
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="s">
            <span class="qc-action-object">{{ s.row.taskNo }}</span>
            <el-tooltip :content="ACTION_DESC.view" placement="top" :show-after="200">
              <el-button type="primary" text   :aria-label="`查看质控任务 ${s.row.taskNo}`" @click="emit('view-detail', s.row)">查看</el-button>
            </el-tooltip>
            <el-tooltip v-if="s.row.status === '待执行' && QC_ROLES.includes(role)" :content="ACTION_DESC.start" placement="top" :show-after="200">
              <el-button type="primary" text   @click="doStart(s.row)">开始核查</el-button>
            </el-tooltip>
            <el-dropdown trigger="click" @command="k => runAction(k, s.row)">
              <el-button type="primary" text  >
                更多<el-icon class="qc-more-icon"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu class="qc-action-menu">
                  <el-dropdown-item v-for="a in moreActionsFor(s.row)" :key="a.key" :command="a.key">
                    <div class="qc-action-item">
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

    <PaginationScrollRegion label="质控任务">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>


    <QualityApproveDialog v-model="approveVisible" :record="selected" :batch-items="pendingTaskApprovals(selected)" :available="taskActionValid('approve')" @save="handleApproveSave" />
    <QualityReplyDialog v-model="replyVisible" :record="selected" @save="handleReplySave" />
    <QualityTrackDialog v-model="trackVisible" :record="selected" @save="handleTrackSave" />
    <QualityReturnDialog v-model="returnVisible" :record="selected" :available="taskActionValid('return')" @save="handleReturnSave" />

  </PageFrame>
  <QualityIssueDialog v-if="issueOpen" :key="`${workspaceProjectNo}:${recordKey}`" ref="issueForm" :model-value="true" :available="issueAvailable" :record="sourceTask" :catalog="problemCatalog" :sop-templates="qualitySopTemplates" @update:model-value="closeTaskEditor" @save="handleIssueSave" />
  <QualityChecklistDialog v-if="checklistOpen" :key="`${workspaceProjectNo}:${recordKey}`" ref="checklistForm" :model-value="true" :available="checklistAvailable" :record="sourceTask" :sop-templates="qualitySopTemplates" @update:model-value="closeTaskEditor" @save="saveChecklistPage" />
  <PageFrame v-if="taskEditorOpen && !editorMounted" kind="workspace" class="quality-task-editor">
    <PageHeader title="质控任务不可编辑"><template #back><PageBackButton @click="closeTaskEditor">返回质控任务</PageBackButton></template></PageHeader>
    <el-empty description="当前项目或角色无权编辑质控任务" />
  </PageFrame>
  <QualityFormDialog v-if="taskEditorOpen && editorMounted" :key="`${ownerPath}:${recordKey}`" ref="taskForm" :model-value="true" :available="editorAvailable" :record="sourceTask" :project-no="workspaceProjectNo" :plans="projectPlans" :sop-templates="qualitySopTemplates" @update:model-value="closeTaskEditor" @save="handleFormSave" />
  </div>
</template>

<style scoped>
.quality-task-root { min-height: 0; height: 100%; }
.qc-issue-count { color: #a01838; font-weight: 600; }
.qc-more-icon { margin-left: 2px; }
.qc-action-item { display: flex; flex-direction: column; gap: 1px; padding: 3px 0; max-width: 300px; }
.qc-action-item b { font-size: 13px; color: #24242d; }
.qc-action-item span { font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); white-space: normal; }
.qc-action-object { display: none; }
@media (max-width: 767px) {
  .qc-action-object { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; }
}
</style>
