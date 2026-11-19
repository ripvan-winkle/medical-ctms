<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import { computed, onMounted, reactive, ref, toRef } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { useQualityManagement } from '../../../composables/useQualityManagement.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { qualityMenuRoles } from '../../../data/sidebarMenus.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { scopedQualityIssue, qualityIssueContextValid } from '../../../utils/qualityIssueContext.js'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { qualityLevelOptions } from '../../../data/qualityManagement.js'
import QualityReplyDialog from '../dialogs/QualityReplyDialog.vue'
import QualityTrackDialog from '../dialogs/QualityTrackDialog.vue'
import QualityApproveDialog from '../dialogs/QualityApproveDialog.vue'

const emit = defineEmits(['view-detail'])

const {
  trackRows, issueRows, projectRecords, exportCsv, workspaceProjectNo, statusType, levelType,
  replyVisible, trackVisible, approveVisible, selected, openReply: beginReply, openTrack: beginTrack, openApprove: beginApprove,
  saveReply, saveTrack, approveIssue, resubmitIssue: beginResubmit, focusAudit,
  trackTaskNo, clearTrackFocus
} = useQualityManagement()

const EMPTY_FILTER = { keyword: '', level: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)
function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
  clearTaskFilter()
}
/**
 * 从任务页跳转过来时带的任务编号筛选 —— **用后即焚**：
 * 挂载时读一次并立刻清掉共享状态，避免下次进跟踪页还带着上一次的筛选。
 */
const taskFilter = ref(trackTaskNo.value || '')
onMounted(() => clearTrackFocus())

function clearTaskFilter() {
  taskFilter.value = ''
  clearTrackFocus()
}

const rows = computed(() => {
  const key = applied.keyword.trim().toLowerCase()
  return trackRows.value.filter(r => {
    if (taskFilter.value && r.taskNo !== taskFilter.value) return false
    if (applied.level && r.issueLevel !== applied.level) return false
    if (key && ![r.taskNo, r.issueContent, r.owner].some(v => String(v || '').toLowerCase().includes(key))) return false
    return true
  })
})
const { currentPage, pageSize, pagedRows, total } = useListPagination(rows)

const stats = computed(() => ({
  open: trackRows.value.length,
  approving: trackRows.value.filter(r => r.status === '待审批').length,
  waiting: trackRows.value.filter(r => r.status === '待整改').length,
  replying: trackRows.value.filter(r => r.status === '待回复').length,
  rectifying: trackRows.value.filter(r => r.status === '整改中').length,
  overdue: trackRows.value.filter(r => r.status === '已逾期').length,
  closed: issueRows.value.filter(r => r.status === '已关闭').length
}))

const { projectId } = useWorkspaceProject()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'quality-tracking'])), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen, currentPage, pageSize
}, total)
const QC_ROLES = ['系统管理员', '业务管理员', 'QC', '质控管理员']
let issueContext = null
function permitted(mode) {
  return hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'quality', { key: 'tracking' }, qualityMenuRoles) && (defaultRolePermissionKeys[role.value] || []).includes('quality.tracking.edit') && (mode !== 'track' || QC_ROLES.includes(role.value))
}
function prepareIssue(row, mode) {
  const hit = scopedQualityIssue(projectRecords.value, workspaceProjectNo.value, row?.taskNo, row?.uid)
  if (!permitted(mode) || !hit || hit.task !== row.task || hit.item.source === 'audit' || ['待审批', '已退回', '已关闭'].includes(hit.item.status)) {
    ElMessage.warning('问题不存在、状态已变化或当前角色无权操作')
    return false
  }
  issueContext = { projectNo: workspaceProjectNo.value, taskNo: row.taskNo, uid: row.uid, snapshot: JSON.stringify(hit.task), role: role.value, mode }
  return true
}
function openReply(row) { if (prepareIssue(row, 'reply')) beginReply(row) }
function openTrack(row) { if (prepareIssue(row, 'track')) beginTrack(row) }
function validIssue(mode) {
  const hit = issueContext && scopedQualityIssue(projectRecords.value, workspaceProjectNo.value, issueContext.taskNo, issueContext.uid)
  return issueContext?.mode === mode && hit?.task === selected.value?.task && String(selected.value?.uid) === String(issueContext.uid) && qualityIssueContextValid({ tasks: projectRecords.value, projectNo: workspaceProjectNo.value, taskNo: issueContext.taskNo, uid: issueContext.uid, openedProject: issueContext.projectNo, snapshot: issueContext.snapshot, role: role.value, openedRole: issueContext.role, allowed: permitted(mode) })
}
function handleReplySave(payload) {
  if (!validIssue('reply')) return ElMessage.warning('项目、权限或问题已变化，请重新打开')
  saveReply(payload)
}
function handleTrackSave(payload) {
  if (!validIssue('track')) return ElMessage.warning('项目、权限或问题已变化，请重新打开')
  saveTrack(payload)
}
function approvalIssue(row, status) {
  const hit = scopedQualityIssue(projectRecords.value, workspaceProjectNo.value, row?.taskNo, row?.uid)
  return hit && hit.task === row?.task && hit.item.source !== 'audit' && hit.item.status === status ? hit : null
}
function openApprove(row) {
  const hit = approvalIssue(row, '待审批')
  if (!permitted('track') || !hit) return ElMessage.warning('问题不存在、状态已变化或当前角色无权审批')
  issueContext = { projectNo: workspaceProjectNo.value, taskNo: row.taskNo, uid: row.uid, snapshot: JSON.stringify(hit.task), role: role.value, mode: 'approve' }
  beginApprove(row)
}
function resubmitIssue(row) {
  if (!permitted('reply') || !approvalIssue(row, '已退回')) return ElMessage.warning('问题不存在或状态已变化')
  beginResubmit(row)
}
function approveContextValid() {
  const context = issueContext
  const hit = context && approvalIssue(selected.value, '待审批')
  return !!context && context.mode === 'approve' && context.projectNo === workspaceProjectNo.value && context.role === role.value && permitted('track') && !!hit && String(selected.value.uid) === String(context.uid) && selected.value.taskNo === context.taskNo && JSON.stringify(hit.task) === context.snapshot
}
function handleApproveSave(payload) {
  if (!approveContextValid()) return ElMessage.warning('项目、权限或问题已变化，请重新打开')
  approveIssue(payload)
}

function exportTrack() {
  if (!rows.value.length) return ElMessage.warning('没有待跟踪的问题')
  exportCsv(
    `质控整改跟踪_${workspaceProjectNo.value || '项目'}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['质控编号', '问题等级', '问题描述', '整改责任人', '完成期限', '状态', '整改回复', '回复人', '回复时间'],
    rows.value.map(r => [r.taskNo, r.issueLevel || '—', r.issueContent || '', r.owner, r.dueDate,
      r.status, r.response || '', r.replyBy || '', r.replyAt || ''])
  )
  ElMessage.success(`已导出 ${rows.value.length} 条整改记录（CSV）`)
}
</script>

<template>
  <PageFrame class="management-table-wrap">
    <PageHeader title="质控跟踪" />
    <div class="qc-track-kpis">
      <div class="qc-track-kpi"><span>待跟踪问题</span><b>{{ stats.open }}<em>个</em></b></div>
      <div class="qc-track-kpi warn"><span>待审批</span><b>{{ stats.approving }}<em>个</em></b></div>
      <div class="qc-track-kpi warn"><span>待整改</span><b>{{ stats.waiting }}<em>个</em></b></div>
      <div class="qc-track-kpi"><span>待回复</span><b>{{ stats.replying }}<em>个</em></b></div>
      <div class="qc-track-kpi"><span>整改中</span><b>{{ stats.rectifying }}<em>个</em></b></div>
      <div class="qc-track-kpi danger"><span>已逾期</span><b>{{ stats.overdue }}<em>个</em></b></div>
      <div class="qc-track-kpi ok"><span>已关闭</span><b>{{ stats.closed }}<em>个</em></b></div>
    </div>

    <!-- 重大问题审批工作流：原来只有一段文字提示，看不出流程；这里做成可视化步骤条 -->
    <div class="qc-flow">
      <div class="qc-flow-head">
        <b>重大问题处理流程</b>
        <span>一般问题跳过「审批」直接进入整改；重大问题审批通过才可整改，退回须补充后重新提交</span>
      </div>
      <el-steps :active="2" align-center finish-status="success" process-status="process" simple>
        <el-step title="登记问题" description="质控发现并定级" />
        <el-step title="重大问题审批" description="质控管理员通过 / 退回" />
        <el-step title="责任人整改" description="提交整改回复与佐证" />
        <el-step title="质控复核" description="确认完成 / 退回继续整改" />
        <el-step title="关闭归档" description="自动生成质控报告" />
      </el-steps>
    </div>

    <div class="project-table-toolbar quality-toolbar">
      <div class="project-table-toolbar-left">
        <strong>整改跟踪</strong>
        <span>共 {{ rows.length }} 条待闭环问题</span>
        <el-tag v-if="taskFilter" type="warning" effect="plain" size="small" closable @close="clearTaskFilter">
          仅看任务 {{ taskFilter }}
        </el-tag>
      </div>
      <div class="project-table-toolbar-right">
        <el-button type="primary" :icon="Download" @click="exportTrack">导出</el-button>
      </div>
    </div>

    <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
      <el-input v-model="draft.keyword" clearable placeholder="质控编号 / 问题 / 责任人" :prefix-icon="Search" style="width: 220px" />
      <el-select v-if="searchOpen" v-model="draft.level" clearable placeholder="问题等级" style="width: 130px">
        <el-option v-for="i in qualityLevelOptions" :key="i" :label="i" :value="i" />
      </el-select>
    </SearchPanel>

    <TableScrollRegion class="list-table-scroll" label="质控整改跟踪表格">
      <el-table data-ctms-table-id="aa88287b-1" :data="pagedRows" border stripe height="100%" size="small" class="project-display-table" empty-text="当前没有待闭环的质控问题">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="taskNo" label="质控编号" width="118" />
        <el-table-column label="等级" width="78" align="center">
          <template #default="s">
            <el-tag v-if="s.row.displayLevel" :type="levelType(s.row.displayLevel)" effect="plain" size="small">{{ s.row.displayLevel }}</el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <!-- 来源列：稽查发现项在这里的操作不一样（不能就地整改），必须能一眼看出为什么 -->
        <el-table-column label="来源" width="100" align="center">
          <template #default="s">
            <el-tag
              :type="s.row.source === 'checklist' ? 'primary' : s.row.source === 'sdv' ? 'warning' : s.row.source === 'audit' ? 'danger' : 'info'"
              effect="plain"
              size="small"
            >{{ s.row.sourceLabel }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="issueContent" label="问题描述" min-width="200" show-overflow-tooltip />
        <el-table-column prop="owner" label="整改责任人" width="96" />
        <el-table-column prop="dueDate" label="完成期限" width="98" />
        <el-table-column label="审批" width="136">
          <template #default="s">
            <div v-if="s.row.approveBy" class="qc-approve">
              <span>{{ s.row.approveBy }} · {{ s.row.approveDecision }}</span>
              <el-tooltip :content="s.row.approveComment || '无审批意见'" placement="top" :show-after="200">
                <em>{{ s.row.approveAt }}</em>
              </el-tooltip>
            </div>
            <span v-else class="qc-approve-none">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="response" label="整改回复" min-width="180" show-overflow-tooltip>
          <template #default="s">{{ s.row.response || '尚未回复' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="84" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="statusType(s.row.status)" effect="plain" size="small">{{ s.row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="s">
            <span class="qc-action-object" :title="`${s.row.taskNo} · ${s.row.issueContent || '问题未填写'}`">{{ s.row.taskNo }} · {{ s.row.issueContent || '问题未填写' }}</span>
            <el-button type="primary" text   :aria-label="`查看 ${s.row.taskNo} ${s.row.issueContent || '问题'}`" @click="emit('view-detail', s.row)">查看</el-button>
            <!--
              ⚠️ 稽查发现项**不能在通用整改入口就地处理**：
                  「回复问题」只写一段文本、不写 CAPA（根因/纠正/预防），
                  「问题跟踪」还能直接把状态置「已关闭」——等于绕过 CAPA 与有效性验证，
                  把「验证人不得是 CAPA 责任人」这条独立性约束废掉。
                  ⇒ 改为把用户送到稽查工作台（那边才有完整 CAPA 与验证）。
            -->
            <template v-if="s.row.source === 'audit'">
              <el-tooltip content="稽查发现项须在稽查工作台完成 CAPA（根因/纠正/预防）并通过有效性验证，不能在通用整改入口直接关闭" placement="top" :show-after="200">
                <el-button type="primary" text   @click="focusAudit(s.row.taskNo)">去稽查工作台</el-button>
              </el-tooltip>
            </template>
            <!-- 重大问题走审批工作流：待审批→审批通过进整改 / 已退回→补充后重新提交 -->
            <template v-else-if="s.row.status === '待审批'">
              <el-tooltip content="重大问题须审批：审批通过进入整改流程，退回则补充材料后重新提交" placement="top" :show-after="200">
                <el-button type="primary" text v-if="permitted('track')"   @click="openApprove(s.row)">审批通过 / 退回</el-button>
              </el-tooltip>
            </template>
            <template v-else-if="s.row.status === '已退回'">
              <el-tooltip content="重大问题被退回，请补充材料后重新提交审批" placement="top" :show-after="200">
                <el-button type="primary" text v-if="permitted('reply')"   @click="resubmitIssue(s.row)">重新提交审批</el-button>
              </el-tooltip>
            </template>
            <template v-else>
              <el-tooltip content="整改责任人提交整改回复与佐证说明（只针对这一条问题）" placement="top" :show-after="200">
                <el-button type="primary" text v-if="permitted('reply')"   @click="openReply(s.row)">回复问题</el-button>
              </el-tooltip>
              <el-tooltip content="质控管理员复核整改结果：确认完成则关闭该问题，未完成则退回继续整改" placement="top" :show-after="200">
                <el-button type="primary" text v-if="permitted('track')"   @click="openTrack(s.row)">问题跟踪</el-button>
              </el-tooltip>
            </template>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="整改跟踪">
      <el-pagination v-model:current-page="currentPage" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="rows.length" layout="total, sizes, prev, pager, next, jumper" small background />
    </PaginationScrollRegion>

    <QualityReplyDialog v-model="replyVisible" :record="selected" :available="validIssue('reply')" @save="handleReplySave" />
    <QualityTrackDialog v-model="trackVisible" :record="selected" :available="validIssue('track')" @save="handleTrackSave" />
    <QualityApproveDialog v-model="approveVisible" :record="selected" :available="approveContextValid()" @save="handleApproveSave" />
  </PageFrame>
</template>

<style scoped>
.qc-flow { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 16px 4px; margin-bottom: 10px; }
.qc-flow-head { display: flex; align-items: baseline; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.qc-flow-head b { font-size: 13px; color: #24242d; }
.qc-flow-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-approve span { display: block; font-size: 12px; color: #24242d; }
.qc-approve em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-approve-none { color: #b4b7be; }
.qc-track-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin-bottom: 10px; }
.qc-track-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 10px 12px; }
.qc-track-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.qc-track-kpi b { display: block; margin-top: 5px; font-size: 20px; color: #24242d; }
.qc-track-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.qc-track-kpi.warn b { color: #d69e00; }
.qc-track-kpi.danger b { color: #a01838; }
.qc-track-kpi.ok b { color: var(--el-color-success); }
.qc-note {
  padding: 11px 13px; margin-bottom: 10px; border-radius: 6px;
  background: #f0f6ff; border: 1px solid #d9e8f8; color: #45607d;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.qc-action-object { display: none; }
@media (max-width: 767px) {
  .qc-action-object { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; }
}
@media (max-width: 1440px) {
  .qc-flow :deep(.el-steps--simple) { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 8px; padding: 10px 12px; }
  .qc-flow :deep(.el-step.is-simple) { min-width: 0; max-width: none !important; }
  .qc-flow :deep(.el-step.is-simple .el-step__main) { min-width: 0; }
  .qc-flow :deep(.el-step.is-simple .el-step__title) { max-width: none; font-size: 12px; line-height: 1.4; word-break: normal; }
  .qc-flow :deep(.el-step.is-simple .el-step__arrow) { display: none; }
}
@media (max-width: 767px) {
  .qc-flow :deep(.el-steps--simple) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
