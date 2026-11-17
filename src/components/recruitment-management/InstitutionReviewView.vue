<script setup>
import InterviewEvidencePanel from '../project-management/common/InterviewEvidencePanel.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { uniqueApprovalRecord, approvalRecordContextValid } from '../../utils/approvalRecordContext.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { Plus, Download, Search } from '@element-plus/icons-vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'
import ApprovalDocDialog from '../common/ApprovalDocDialog.vue'
import SubmissionMaterialsPanel from './SubmissionMaterialsPanel.vue'
import { institutionReviewRows } from '../../data/startupApprovals.js'
/** 台账抽到 data/startupApprovals.js —— 启动准备页读同一份做批件门槛判定 */
const mockRows = institutionReviewRows
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'

const { projectNo, validScope } = useStartupScope()
const projectRecords = computed(() => validScope.value ? institutionReviewRows.value.filter(row => row.projectNo === projectNo.value) : [])
const { role } = useRoleManagement()
const detailAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'institution-review' }))
const writeAllowed = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.institution-review.edit'))
const validateApprovalAction = () => writeAllowed.value && !!activeRow.value && uniqueApprovalRecord(projectRecords.value, projectNo.value, activeRow.value.id) === activeRow.value
const { open: detailOpen, active: activeRow, show: openDetail, close: closeDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-institution', projectRecords, detailAllowed)
const keyword = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'institution-review'])), { keyword })
const route = useRoute(), router = useRouter()
const createVisible = computed(() => route.query.detail === 'startup-institution-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, allowed]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && allowed) createContext.value = { projectNo: projectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value)
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-institution-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 提交审查申请表单字段 */
const createFields = [
  { key: 'docName', label: '文件名称', required: true, placeholder: '如：伦理修正案_V1.1.pdf' },
  { key: 'type', label: '审查类型', type: 'select', required: true, options: ['机构立项', '研究者资质备案', 'GCP证书', '机构合同审查', '机构结题审查'] },
  { key: 'submitDate', label: '提交日期', type: 'date', required: true },
  { key: 'reviewer', label: '受理机构', type: 'select', required: true, options: ['伦理委员会', '机构办公室', '药物临床试验机构', '国家药监局'] },
  { key: 'remark', label: '说明', type: 'textarea', span: 24 }
]

/** 提交审查申请：进入「审查中」，受理后更新审查结论 */
function saveInstitution(payload) {
  if (!createVisible.value || !createCurrent.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  let id = Date.now()
  while (mockRows.value.some(row => row.id === id)) id++
  mockRows.value.push({
    id,
    projectNo: projectNo.value,
    docName: payload.docName,
    type: payload.type,
    submitDate: payload.submitDate,
    reviewDate: '',
    status: '审查中',
    reviewer: payload.reviewer,
    remark: payload.remark || '已提交，待受理'
  })
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`「${payload.docName}」已提交，状态为「审查中」`)
}



/* ---------- 批件登记（2026-10-27） ---------- */
const approvalVisible = computed(() => route.query.detail === 'startup-institution-approval')
const approvalRow = ref(null)
const approvalForm = ref(null)
let approvalContext = null
let approvalIdentity = ''
watch([approvalVisible, () => route.fullPath, writeAllowed, projectRecords], ([open, path, allowed, rows]) => {
  if (!open) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null; return }
  if (approvalIdentity && approvalIdentity !== path) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null }
  const id = route.query.record
  const row = typeof id === 'string' ? uniqueApprovalRecord(rows, projectNo.value, id) : null
  if (!approvalIdentity && allowed && row) {
    approvalIdentity = path
    approvalRow.value = row
    approvalContext = { projectNo: projectNo.value, role: role.value, id: row.id, snapshot: JSON.stringify(row), inheritedSnapshot: JSON.stringify(null) }
  }
}, { immediate: true, flush: 'sync' })
const approvalCurrent = computed(() => approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: approvalRow.value, context: approvalContext, inherited: null }))
function closeApprovalDoc() {
  if (!approvalVisible.value) return
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
function openApprovalDoc(row) {
  if (!writeAllowed.value || uniqueApprovalRecord(projectRecords.value, projectNo.value, row?.id) !== row) return ElMessage.warning('记录不存在、编号不唯一或当前角色无权操作')
  router.push({ query: { ...route.query, detail: 'startup-institution-approval', record: String(row.id) } })
}

function saveApprovalDoc(p) {
  const r = approvalRow.value
  if (!approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: r, context: approvalContext, inherited: null })) return ElMessage.warning('项目、权限、记录或继承批件已变化，请重新打开')
  Object.assign(r, {
    approvalName: p.approvalName,
    approvalNo: p.approvalNo,
    issuer: p.issuer,
    approvalDate: p.approvalDate,
    validTo: p.validTo,
    approvalFile: p.fileName
  })
  r.status = '已通过'
  if (!r.reviewDate) r.reviewDate = p.approvalDate
  approvalForm.value?.markBaseline()
  closeApprovalDoc()
  ElMessage.success(`批件 ${p.approvalNo} 已登记`)
}

/** 批件有效期状态：过期 / 90 天内到期 / 正常 */
function validToState(row) {
  if (!row?.validTo) return ''
  const d = new Date(row.validTo + 'T00:00:00')
  const now = new Date(); now.setHours(0, 0, 0, 0)
  const days = Math.round((d - now) / 86400000)
  if (days < 0) return 'expired'
  if (days <= 90) return 'soon'
  return 'ok'
}

/** 导出审查台账（CSV） */
function exportRows() {
  const header = ['文件名称', '审查类型', '提交日期', '审查日期', '状态', '受理机构', '备注']
  const body = filtered.value.map(r => [r.docName, r.type, r.submitDate || '-', r.reviewDate || '-', r.status, r.reviewer, r.remark || ''])
  downloadCsv('机构审查台账.csv', header, body)
  ElMessage.success(`已导出 ${filtered.value.length} 条审查记录`)
}

/** 关键词筛选（原先表格直接绑定 mockRows，搜索框实际未生效） */
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return projectRecords.value
  return projectRecords.value.filter(r => [r.docName, r.type, r.status, r.reviewer, r.remark].some(v => String(v || '').toLowerCase().includes(k)))
})
</script>

<template>
  <div class="startup-detail-root">
    <InterviewEvidencePanel v-if="detailAllowed && projectNo === 'CTMS-2026-001'" inline :project-no="projectNo" />
  <div v-show="!detailOpen && !createVisible && !approvalVisible" class="startup-page">
    <el-alert :type="validScope ? 'info' : 'warning'" :title="validScope ? '仅显示明确归属当前项目的审查记录；历史未归属记录不显示。' : '当前项目无法唯一确认。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb">
          <span>启动管理</span><span class="sep">/</span>
          <span class="current">机构审查</span>
        </span>
        <h2>机构审查</h2>
        <p class="page-desc">管理机构立项审批、GCP 合规审查及伦理递交进度</p>
      </div>
      <div class="page-actions">
        <el-button @click="exportRows"><el-icon><Download /></el-icon>导出</el-button>
        <el-button type="primary" v-if="writeAllowed" @click="openCreate"><el-icon><Plus /></el-icon>提交申请</el-button>
      </div>
    </div>
    <SubmissionMaterialsPanel />

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">审查记录</span>
        <el-input v-model="keyword" clearable placeholder="搜索文档" :prefix-icon="Search" style="width:200px" />
      </div>
      <TableScrollRegion label="机构审查记录">
      <el-table data-ctms-table-id="e9df54e4-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="docName" label="文档名称" width="220" fixed="left" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="submitDate" label="提交日期" width="110" />
        <el-table-column prop="reviewDate" label="审查日期" width="110"><template #default="{ row }">{{ row.reviewDate || '待审查' }}</template></el-table-column>
        <el-table-column prop="reviewer" label="审查人" width="120" />
        <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100" fixed="right">
          <template #default="{ row }">
            <el-tag :type="row.status==='已通过'?'success':row.status==='审查中'?'warning':'info'" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="批件" width="190" fixed="right">
          <template #default="{ row }">
            <template v-if="row.approvalNo">
              <div class="apd-no">{{ row.approvalNo }}</div>
              <el-tag v-if="row.validTo" size="small" effect="plain" :type="validToState(row) === 'expired' ? 'danger' : validToState(row) === 'soon' ? 'warning' : 'success'">
                有效期至 {{ row.validTo }}
              </el-tag>
              <span v-else class="apd-none">未填有效期</span>
            </template>
            <span v-else class="apd-none">未登记</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="scope">
            <span class="startup-action-context">{{ scope.row.docName }} · 记录 {{ scope.row.no || scope.row.id }}</span>
            <el-button type="primary" text   :aria-label="`查看机构审查 ${scope.row.docName}（记录 ${scope.row.no || scope.row.id}）`" @click="openDetail(scope.row)">详情</el-button>
            <el-button type="primary" text   v-if="writeAllowed" :aria-label="`登记机构审查 ${scope.row.docName}（记录 ${scope.row.no || scope.row.id}）的批件`" @click="openApprovalDoc(scope.row)">批件登记</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>





  </div>
    <ApprovalDocDialog v-if="approvalVisible && approvalRow" ref="approvalForm" page :model-value="true" :available="approvalCurrent" :record="approvalRow" scope="机构" issuer-key="reviewer" @update:model-value="closeApprovalDoc" @save="saveApprovalDoc" />
    <section v-else-if="approvalVisible" class="startup-detail-page"><el-button link type="primary" @click="closeApprovalDoc">← 返回审查列表</el-button><el-empty description="记录不存在、编号不唯一或当前角色无权操作" /></section>
    <CreateRecordPage v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :unavailable-text="createContext ? '项目或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="提交审查申请" intro="提交后进入审查中状态，由受理机构出具审查意见。" :fields="createFields" confirm-text="提交申请" @update:model-value="closeCreate" @save="saveInstitution" />
    <section v-if="detailOpen" class="startup-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回审查列表</el-button><h1>机构审查详情</h1></header>
      <template v-if="activeRow">
      <el-descriptions v-if="activeRow" :column="1" border size="small">
        <el-descriptions-item label="文件名称">{{ activeRow.docName }}</el-descriptions-item>
        <el-descriptions-item label="审查类型">{{ activeRow.type }}</el-descriptions-item>
        <el-descriptions-item label="提交日期">{{ activeRow.submitDate || '未提交' }}</el-descriptions-item>
        <el-descriptions-item label="审查日期">{{ activeRow.reviewDate || '待审查' }}</el-descriptions-item>
        <el-descriptions-item label="审查状态">
          <el-tag :type="activeRow.status === '已通过' ? 'success' : activeRow.status === '审查中' ? 'warning' : 'info'" effect="plain" size="small">{{ activeRow.status }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="受理机构">{{ activeRow.reviewer }}</el-descriptions-item>
        <el-descriptions-item label="备注">{{ activeRow.remark || '—' }}</el-descriptions-item>
      </el-descriptions>
      <div style="margin-top:16px">
        <EngineApprovalPanel :actionable="writeAllowed" :validate-action="validateApprovalAction" ref="approvalPanel"
          process-definition-key="CTMS_InstitutionReview"
          :business-key="`${projectNo}:${activeRow.no || activeRow.id}`"
          :business-name="activeRow?.docName || ''"
          :record="activeRow"
          :summary-fields="['type', 'reviewer', 'submitDate', 'reviewDate', 'status', 'remark']"
        />
      </div>
      </template>
      <el-empty v-else description="审查记录不存在、所属项目不匹配或无权访问" />
    </section>
  </div>
</template>

<style scoped>
.startup-detail-root { height: 100%; min-height: 0; }
.startup-detail-page { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.startup-detail-page h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
@media (max-width: 767px) { .startup-detail-page { padding: 12px; } }
.apd-no { font-size: 12.5px; color: #24242d; font-weight: 600; margin-bottom: 2px; }
.apd-none { font-size: 12px; color: #b4b7be; }
.startup-page { display: flex; flex-direction: column; gap: 16px; padding: 16px; background: transparent; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
@media (max-width: 767px) {
  .startup-page { padding: 12px; }
  .page-header { flex-direction: column; gap: 12px; padding: 16px; }
  .page-title { min-width: 0; }
  .page-actions { flex-wrap: wrap; }
  .page-actions :deep(.el-button + .el-button) { margin-left: 0; }
  .section-header { align-items: flex-start; flex-wrap: wrap; gap: 8px; }
}
</style>
