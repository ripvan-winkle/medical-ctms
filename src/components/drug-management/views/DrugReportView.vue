<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount } from '../../../data/platformManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { projectRows } from '../../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { logDrugAudit } from '../../../data/drugAudit.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { nowText } from '../../../utils/datetime.js'
import { downloadCsv } from '../../../utils/csvExport.js'
import { ElMessage } from 'element-plus'
import { Search, UploadFilled, Download } from '@element-plus/icons-vue'
import { drugInventoryRows } from '../../../data/drugManagement.js'
import DrugReportDialog from '../dialogs/DrugReportDialog.vue'
import DocumentPreviewDialog from '../../common/DocumentPreviewDialog.vue'

const { projectId, projectNo } = useWorkspaceProject()
const { role } = useRoleManagement()
const route = useRoute(), router = useRouter()
const allowed = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, projectNo.value) && keepItem(role.value, 'drug', { key: 'report' }))
const scopedRows = computed(() => allowed.value ? inventoryForScope(drugInventoryRows, projectNo.value) : [])
const keyword = ref('')
const typeFilter = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'drug-reports'])), { keyword, typeFilter })
const selectedBatchId = ref(null)
watch(scopedRows, rows => { if (!rows.some(row => row.id === selectedBatchId.value)) selectedBatchId.value = rows[0]?.id ?? null }, { immediate: true })
const uploadVisible = computed(() => route.query.detail === 'drug-report-upload')
const uploadBatch = computed(() => allowed.value ? inventoryBatchForScope(drugInventoryRows, projectNo.value, route.query.record) : null)
const uploadContext = shallowRef(null)
const reportEditor = ref(null)
watch([uploadVisible, () => route.query.record], ([open]) => {
  uploadContext.value = open && uploadBatch.value ? { role: role.value, projectNo: projectNo.value, batch: uploadBatch.value, snapshot: JSON.stringify(uploadBatch.value) } : null
}, { immediate: true, flush: 'sync' })
const uploadAllowed = computed(() => !!uploadContext.value && allowed.value && role.value === uploadContext.value.role && projectNo.value === uploadContext.value.projectNo && uploadBatch.value === uploadContext.value.batch && JSON.stringify(uploadBatch.value) === uploadContext.value.snapshot)
function closeUpload() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const previewVisible = ref(false)
const previewRow = ref(null)
watch([role, projectNo], () => {
  selectedBatchId.value = scopedRows.value[0]?.id ?? null
  previewVisible.value = false
  previewRow.value = null
}, { flush: 'sync' })

function openPreview(row) {
  previewRow.value = row
  previewVisible.value = true
}

/** 下载报告文件（真实系统由后端签发带时效的下载链接） */
function downloadReport(row) {
  ElMessage.info(`演示数据未包含 ${row.fileName} 的实际文件，无法下载`)
}

/** 把各批次的 reports 摊平成报告台账 */
const rows = computed(() => scopedRows.value.flatMap(r =>
  (r.reports || []).map((rep, i) => ({
    id: `${r.batch}-${i}`,
    batch: r.batch,
    drug: r.drug,
    spec: r.spec,
    projectName: r.projectName,
    type: rep.type,
    fileName: rep.fileName,
    date: rep.date,
    conclusion: rep.conclusion,
    uploadedBy: rep.uploadedBy || '药品管理员',
    uploadedAt: rep.uploadedAt || rep.date,
    remark: rep.remark || '—'
  }))
).sort((a, b) => String(b.date).localeCompare(String(a.date))))

const types = computed(() => [...new Set(rows.value.map(r => r.type))])

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return rows.value.filter(r => {
    if (typeFilter.value && r.type !== typeFilter.value) return false
    if (k && ![r.fileName, r.batch, r.drug, r.projectName, r.remark].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})
function exportReports() {
  if (!filtered.value.length) return ElMessage.warning('当前筛选范围没有报告记录')
  downloadCsv('药品质检报告清单.csv', ['报告类型', '文件名称', '药品', '规格', '批号', '所属项目', '报告日期', '结论', '上传人', '上传时间', '说明'], filtered.value.map(r => [r.type, r.fileName, r.drug, r.spec, r.batch, r.projectName, r.date, r.conclusion, r.uploadedBy, r.uploadedAt, r.remark]))
  ElMessage.success(`已导出 ${filtered.value.length} 条报告记录`)
}

const kpis = computed(() => ({
  total: rows.value.length,
  qualified: rows.value.filter(r => r.conclusion === '合格').length,
  pending: rows.value.filter(r => r.conclusion !== '合格').length,
  batches: new Set(rows.value.map(r => r.batch)).size
}))

const selectedBatch = computed(() => allowed.value ? inventoryBatchForScope(drugInventoryRows, projectNo.value, selectedBatchId.value) : null)

function conclusionType(v) {
  if (v === '合格') return 'success'
  if (v && (v.includes('异常') || v.includes('待确认'))) return 'warning'
  return 'info'
}
function upload() {
  if (!selectedBatch.value) return ElMessage.warning('请先选择批次')
  router.push({ query: { ...route.query, detail: 'drug-report-upload', record: String(selectedBatch.value.id) } })
}
function onSave(payload) {
  const b = uploadBatch.value
  if (!uploadAllowed.value || !b) return ElMessage.warning('项目、角色或批次已变化，请重新打开')
  if (!['药检报告', '运输温度报告', '偏差说明'].includes(payload.type) || !['合格', '异常待确认', '待确认'].includes(payload.conclusion) || !payload.date || !String(payload.fileName || '').trim()) return ElMessage.warning('请填写完整的报告信息并选择文件')
  b.reports = b.reports || []
  b.reports.push({
    type: payload.type,
    fileName: payload.fileName || 'uploaded_report.pdf',
    date: payload.date,
    conclusion: payload.conclusion,
    uploadedBy: '药品管理员',
    uploadedAt: nowText(),
    remark: payload.remark || ''
  })
  logDrugAudit({ projectNo: b.projectNo, role: role.value, action: '质检报告上传', target: `批次 ${b.batch} / ${payload.fileName}`, detail: `${payload.type} · ${payload.conclusion}` })
  reportEditor.value?.markBaseline()
  closeUpload()
  ElMessage.success('报告已上传')
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, typeFilter })
</script>

<template>
  <PageFrame class="drug-rep-view">
    <PageHeader title="药品报告" />
    <div v-show="!uploadVisible" class="dr-list">
    <div class="dr-kpis">
      <div class="dr-kpi"><span>报告总数</span><b>{{ kpis.total }}<em>份</em></b></div>
      <div class="dr-kpi ok"><span>结论合格</span><b>{{ kpis.qualified }}<em>份</em></b></div>
      <div class="dr-kpi warn"><span>待确认 / 异常</span><b>{{ kpis.pending }}<em>份</em></b></div>
      <div class="dr-kpi"><span>覆盖批次</span><b>{{ kpis.batches }}<em>个</em></b></div>
    </div>

    <div class="dr-card">
      <div class="dr-toolbar ctms-filter-strip">
        <strong>质检与温度报告</strong>
        <span class="dr-desc">含药检报告（COA）、运输温度报告、偏差说明</span>
        <div class="dr-spacer"></div>
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="文件名 / 批号 / 药品" :prefix-icon="Search" style="width: 200px" />
        <el-select v-model="tableFilterDraft.typeFilter" clearable placeholder="报告类型" style="width: 150px">
          <el-option v-for="t in types" :key="t" :label="t" :value="t" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-select v-model="selectedBatchId" placeholder="选择批次" style="width: 210px">
          <el-option v-for="b in scopedRows" :key="b.id" :label="`${b.drug} ${b.spec} / ${b.batch}`" :value="b.id" />
        </el-select>
        <el-button type="primary" :icon="UploadFilled" @click="upload">上传报告</el-button>
        <el-button :icon="Download" @click="exportReports">导出</el-button>
      </div>

      <TableScrollRegion label="药品质检报告">
      <el-table data-ctms-table-id="44748c82-1" :data="filtered" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 320px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="type" label="报告类型" width="114" align="center" />
        <el-table-column prop="fileName" label="文件名称" width="190" fixed="left" show-overflow-tooltip />
        <el-table-column prop="drug" label="药品" width="100" />
        <el-table-column prop="batch" label="批号" width="115" />
        <el-table-column prop="projectName" label="所属项目" min-width="130" show-overflow-tooltip />
        <el-table-column prop="date" label="报告日期" width="110" align="center" />
        <el-table-column prop="uploadedBy" label="上传人" width="110" />
        <el-table-column prop="remark" label="说明" min-width="190" show-overflow-tooltip />
        <el-table-column label="结论" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag :type="conclusionType(scope.row.conclusion)" effect="plain" size="small">{{ scope.row.conclusion }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" align="center" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" @click="openPreview(scope.row)">预览</el-button>
            <el-button type="primary" text   size="small" @click="downloadReport(scope.row)">下载</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="dr-note">
        依据 GCP 2020 第四十六条：试验用药品应有<b>检验报告</b>；运输过程应有<b>温度记录</b>，出现偏差须评估对药品质量的影响并留档。
      </div>
    </div>

    </div>
    <DrugReportDialog v-if="uploadVisible" :key="String(route.query.record || '')" ref="reportEditor" :model-value="true" :available="uploadAllowed" :drug="uploadBatch" @update:model-value="closeUpload" @save="onSave" />

    <DocumentPreviewDialog
      v-model="previewVisible"
      :file-name="previewRow?.fileName || ''"
      :meta="previewRow ? { 报告类型: previewRow.type, 上传人: previewRow.uploadedBy, 上传时间: previewRow.uploadedAt, 说明: previewRow.remark } : {}"
    />
  </PageFrame>
</template>

<style scoped>
.drug-rep-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.dr-list { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
@media (max-width: 767px) { .dr-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; } }
.dr-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.dr-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.dr-kpi.ok b { color: var(--ctms-success); }
.dr-kpi.warn b { color: var(--ctms-warning); }
.dr-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dr-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.dr-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.dr-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.dr-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; flex-wrap: wrap; }
.dr-toolbar strong { font-size: 13px; color: #24242d; }
.dr-desc { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dr-spacer { flex: 1; }
.dr-note { padding: 10px 13px; background: #f7f7f8; font-size: var(--ctms-fs-aux); color: #50505b; line-height: var(--ctms-lh-aux); }
</style>
