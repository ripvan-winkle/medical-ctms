<script setup>
import InterviewEvidencePanel from '../project-management/common/InterviewEvidencePanel.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, ref, watch } from 'vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { uniqueApprovalRecord, approvalRecordContextValid } from '../../utils/approvalRecordContext.js'
import { useRoutedApprovalDetail } from '../../composables/useRoutedApprovalDetail.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { Plus, Download, Search, Stamp } from '@element-plus/icons-vue'
import EthicsSubmitDialog from './dialogs/EthicsSubmitDialog.vue'
import ApprovalDocDialog from '../common/ApprovalDocDialog.vue'
import SubmissionMaterialsPanel from './SubmissionMaterialsPanel.vue'
import { ethicsReviewRows } from '../../data/startupApprovals.js'
import { ethicsTypeConfig } from '../../data/reviewMaterials.js'
/** 台账抽到 data/startupApprovals.js —— 启动准备页读同一份做批件门槛判定 */
const mockRows = ethicsReviewRows
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import { dayText } from '../../utils/datetime.js'

const { projectNo, validScope } = useStartupScope()
const projectRecords = computed(() => validScope.value ? ethicsReviewRows.value.filter(row => row.projectNo === projectNo.value) : [])
const { role } = useRoleManagement()
const detailAllowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'ethics-review' }))
const writeAllowed = computed(() => detailAllowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.ethics-review.edit'))
const validateApprovalAction = () => writeAllowed.value && !!active.value && uniqueApprovalRecord(projectRecords.value, projectNo.value, active.value.id) === active.value
const { open: detailOpen, active: active, show: openApproval, close: closeDetail, panel: approvalPanel } = useRoutedApprovalDetail('startup-ethics', projectRecords, detailAllowed)
const keyword = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'ethics-review'])), { keyword })
const route = useRoute(), router = useRouter()
const createVisible = computed(() => route.query.detail === 'startup-ethics-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, allowed]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && allowed) createContext.value = { projectNo: projectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value)
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-ethics-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const committeeOptions = ['肿瘤专科伦理委员会', '机构伦理委员会', '中心伦理委员会']

/** 引擎驱动的审批流程抽屉 */


/**
 * 提交伦理申请：进入「审查中」，待伦理委员会审查后更新结论
 * 一次提交可含多份材料（批量上传）⇒ 记录里存完整 files，文档名取首份 + 「等 N 份」
 */
function saveEthics(payload) {
  if (!createVisible.value || !createCurrent.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  // 新弹窗分两段：referenced = 引用的立项资料，files = 本次新增材料
  const referenced = Array.isArray(payload.referenced) ? payload.referenced : []
  const newOnes = Array.isArray(payload.files) ? payload.files : []
  const files = [
    ...referenced.map(f => ({ name: f.name, size: f.size || 0, type: '', category: f.category || '', fromReference: true })),
    ...newOnes.map(f => ({ name: f.name, size: f.size || 0, type: f.type || '', fromReference: false }))
  ]
  const names = files.map(f => f.name).filter(Boolean)
  /**
   * 文件来源留痕（2026-10-27）
   * 送审材料由申办方/CRA 提供、经 CRC 递交 ⇒ 记 source + uploadedBy + uploadedAt，
   * 审计时能回答"这份材料谁给的、谁传的、什么时候传的"。
   */
  const stamped = files.map(f => ({
    ...f,
    source: '申办方 / CRA',
    uploadedBy: '当前用户（CRC）',
    uploadedAt: nowTextSafe()
  }))
  const primary = names[0] || '伦理申请材料'
  const docName = names.length > 1 ? `${primary} 等 ${names.length} 份` : primary
  let id = Date.now()
  while (mockRows.value.some(row => row.id === id)) id++
  mockRows.value.push({
    id,
    projectNo: projectNo.value,
    docName,
    files: stamped,
    type: payload.type,
    submitDate: payload.submitDate,
    reviewDate: '',
    status: '审查中',
    committee: payload.committee,
    remark: payload.remark || '已提交，待伦理委员会审查',
    meeting: ''
  })
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`伦理申请已提交（${names.length} 份材料），状态为「审查中」`)
}

/** 伦理审查单号（Flowable businessKey），真实系统由机构统一编号规则生成 */

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return projectRecords.value
  return projectRecords.value.filter(r => [r.docName, r.type, r.status, r.committee].some(v => String(v || '').toLowerCase().includes(k)))
})
function exportRecords() {
  if (!detailAllowed.value || !filtered.value.length) return ElMessage.warning('当前项目无可导出的伦理审查记录')
  downloadCsv('伦理审查记录.csv', ['项目编号', '文档名称', '类型', '提交日期', '审查日期', '状态', '伦理委员会', '批件编号', '有效期', '备注'], filtered.value.map(r => [projectNo.value, r.docName, r.type, r.submitDate, r.reviewDate, r.status, r.committee, r.approvalNo, r.validTo, r.remark]))
  ElMessage.success(`已导出 ${filtered.value.length} 条伦理审查记录`)
}

/* ---------- 批件登记（2026-10-27） ---------- */
const approvalVisible = computed(() => route.query.detail === 'startup-ethics-approval')
const approvalRow = ref(null)
const approvalForm = ref(null)
let approvalContext = null
let approvalIdentity = ''

/**
 * 修正案 / 年度跟踪审查的批件**继承原批件有效期**（不重新起算）
 * 找该项目最近一条已登记批件的记录作为继承来源（排除当前行）
 */
const inheritedApproval = computed(() => {
  const row = approvalRow.value
  if (!row) return null
  const conf = ethicsTypeConfig(row.type)
  if (!conf?.inheritValidTo) return null
  return projectRecords.value
    .filter(r => r !== row && r.approvalNo && r.validTo && r.validTo !== '—')
    .sort((a, b) => String(b.approvalDate || '').localeCompare(String(a.approvalDate || '')))[0] || null
})

watch([approvalVisible, () => route.fullPath, writeAllowed, projectRecords], ([open, path, allowed, rows]) => {
  if (!open) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null; return }
  if (approvalIdentity && approvalIdentity !== path) { approvalIdentity = ''; approvalContext = null; approvalRow.value = null }
  const id = route.query.record
  const row = typeof id === 'string' ? uniqueApprovalRecord(rows, projectNo.value, id) : null
  if (!approvalIdentity && allowed && row) {
    approvalIdentity = path
    approvalRow.value = row
    approvalContext = { projectNo: projectNo.value, role: role.value, id: row.id, snapshot: JSON.stringify(row), inheritedSnapshot: JSON.stringify(inheritedApproval.value) }
  }
}, { immediate: true, flush: 'sync' })
const approvalCurrent = computed(() => approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: approvalRow.value, context: approvalContext, inherited: inheritedApproval.value }))
function closeApprovalDoc() {
  if (!approvalVisible.value) return
  const { detail, record, tab, mode, ...query } = route.query
  router.replace({ query })
}
function openApprovalDoc(row) {
  if (!writeAllowed.value || uniqueApprovalRecord(projectRecords.value, projectNo.value, row?.id) !== row) return ElMessage.warning('记录不存在、编号不唯一或当前角色无权操作')
  router.push({ query: { ...route.query, detail: 'startup-ethics-approval', record: String(row.id) } })
}

/** 批件要素写回行（批件号/批准日期/有效期/发证机构/文件） */
function saveApprovalDoc(p) {
  const r = approvalRow.value
  if (!approvalRecordContextValid({ rows: projectRecords.value, projectNo: projectNo.value, role: role.value, allowed: writeAllowed.value, row: r, context: approvalContext, inherited: inheritedApproval.value })) return ElMessage.warning('项目、权限、记录或继承批件已变化，请重新打开')
  Object.assign(r, {
    approvalName: p.approvalName,
    approvalNo: p.approvalNo,
    issuer: p.issuer,
    approvalDate: p.approvalDate,
    validTo: p.validTo,
    approvalFile: p.fileName
  })
  // 有批件 ⇒ 该条审查即视为已批准（批件是审批产出物）
  r.status = '已批准'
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

/** 统一时间文本（避免 toLocaleString 产出斜杠） */
function nowTextSafe() {
  const d = new Date()
  const p2 = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`
}

function statusType(s) {
  return s === '已批准' ? 'success' : (s === '审查中' ? 'warning' : 'info')
}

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
          <span class="current">伦理审查</span>
        </span>
        <h2>伦理审查</h2>
        <p class="page-desc">管理伦理递交、批件、修正案及年度审查；审查通过后方可开展试验（人类遗传资源细则第八条）</p>
      </div>
      <div class="page-actions">
        <el-button @click="exportRecords"><el-icon><Download /></el-icon>导出</el-button>
        <el-button type="primary" v-if="writeAllowed" @click="openCreate"><el-icon><Plus /></el-icon>提交伦理申请</el-button>
      </div>
    </div>

    <SubmissionMaterialsPanel />

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">伦理审查记录</span>
        <el-input v-model="keyword" clearable placeholder="搜索文档" :prefix-icon="Search" style="width:200px" />
      </div>
      <TableScrollRegion label="伦理审查记录">
      <el-table data-ctms-table-id="4e264501-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="docName" label="文档名称" width="220" fixed="left" />
        <el-table-column prop="type" label="类型" width="110" />
        <el-table-column prop="submitDate" label="提交日期" width="110" />
        <el-table-column prop="reviewDate" label="审查日期" width="110"><template #default="{ row }">{{ row.reviewDate || '待审查' }}</template></el-table-column>
        <el-table-column prop="committee" label="伦理委员会" width="160" />
        <el-table-column prop="remark" label="备注" min-width="150" show-overflow-tooltip />
        <el-table-column label="状态" width="100" fixed="right">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ row.status }}</el-tag>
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
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <span class="startup-action-context">{{ row.docName }} · 记录 {{ row.no || row.id }}</span>
            <el-button type="primary" text   :aria-label="`查看伦理审查 ${row.docName}（记录 ${row.no || row.id}）的流程`" @click="openApproval(row)">审查流程</el-button>
            <el-button type="primary" text   v-if="writeAllowed" :aria-label="`登记伦理审查 ${row.docName}（记录 ${row.no || row.id}）的批件`" @click="openApprovalDoc(row)">批件登记</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>





    <div class="eth-note eth-page-note">
      伦理委员会须为<b>已在有关管理部门备案</b>的伦理（审查）委员会（细则第八条）；试验过程中方案修订、知情同意书变更须提交修正案审查。
    </div>

  </div>
    <ApprovalDocDialog v-if="approvalVisible && approvalRow" ref="approvalForm" page :model-value="true" :available="approvalCurrent" :record="approvalRow" scope="伦理" issuer-key="committee" :review-type="approvalRow.type || ''" :inherit-valid-to="inheritedApproval?.validTo || ''" :inherit-source="inheritedApproval?.approvalNo || ''" @update:model-value="closeApprovalDoc" @save="saveApprovalDoc" />
    <section v-else-if="approvalVisible" class="startup-detail-page"><el-button link type="primary" @click="closeApprovalDoc">← 返回审查列表</el-button><el-empty description="记录不存在、编号不唯一或当前角色无权操作" /></section>
    <EthicsSubmitDialog v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :context-lost="!!createContext" :committees="committeeOptions" @update:model-value="closeCreate" @save="saveEthics" />
    <section v-if="detailOpen" class="startup-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回伦理审查列表</el-button><h1>伦理审查审批流程</h1></header>
      <EngineApprovalPanel v-if="active" :actionable="writeAllowed" :validate-action="validateApprovalAction" ref="approvalPanel" process-definition-key="CTMS_EthicsReview" :business-key="`${projectNo}:${active.no || active.id}`" :business-name="active.docName || ''" :record="active" :summary-fields="['type', 'committee', 'submitDate', 'reviewDate', 'status', 'meeting']" />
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

.eth-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.eth-ic { font-size: 26px; color: #0066f2; }
.eth-head strong { font-size: 14px; color: #24242d; display: block; }
.eth-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.eth-head .el-tag { margin-left: auto; }
.eth-kv { display: grid; grid-template-columns: 88px 1fr; gap: 8px 12px; font-size: 12.5px; margin: 14px 0; }
.eth-kv .k { color: #898C95; }
.eth-kv .v { color: #24242d; }
.eth-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.eth-note { margin-top: 16px; padding: 10px 12px; border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7; }
.eth-page-note { margin-top: 14px; }
</style>
