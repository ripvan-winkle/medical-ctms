<script setup>
import TableRowActions from '../../common/TableRowActions.js'
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { computed, reactive, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { validateDrugDispense, validateStockRemoval } from '../../../utils/drugDispenseValidation.js'
import { validateDrugRecovery } from '../../../utils/drugRecoveryValidation.js'
import { nowText } from '../../../utils/datetime.js'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { drugInventoryRows, applyDispense, applyRecover, applyReturn, applyIsolate } from '../../../data/drugManagement.js'
import { drugDispenseRemark, drugRecoveryRemark } from '../../../utils/drugLogDisplay.js'
import DrugIssueDialog from '../dialogs/DrugIssueDialog.vue'
import DrugRecoverDialog from '../dialogs/DrugRecoverDialog.vue'
import DrugReturnDialog from '../dialogs/DrugReturnDialog.vue'
import DrugIsolateDialog from '../dialogs/DrugIsolateDialog.vue'
import SearchPanel from '../../common/SearchPanel.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { downloadCsv } from '../../../utils/csvExport.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'

const props = defineProps({ projectValid: { type: Boolean, default: true }, retainedProjectNo: { type: String, default: '' } })

/**
 * 筛选两段式（对齐规范 p6 的显式提交）：面板改 draft，点「查询」才写进 applied
 */
const EMPTY_FILTER = { keyword: '', status: '', project: '' }
const applied = reactive({ ...EMPTY_FILTER })
const draft = reactive({ ...EMPTY_FILTER })
const searchOpen = ref(true)

function applyFilter() { Object.assign(applied, draft) }
function resetFilter() {
  Object.assign(draft, EMPTY_FILTER)
  Object.assign(applied, EMPTY_FILTER)
}

const { projectNo: workspaceProjectNo } = useWorkspaceProject()
const route = useRoute(), router = useRouter()
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, String(route.params.projectId || ''), 'drug', 'inventory']), {
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`applied.${key}`, toRef(applied, key)])),
  ...Object.fromEntries(Object.keys(EMPTY_FILTER).map(key => [`draft.${key}`, toRef(draft, key)])),
  searchOpen
})
const ownerPath = route.path
const inventoryActive = computed(() => route.path === ownerPath && route.query.view === 'inventory')
const issueOpen = computed(() => inventoryActive.value && route.query.detail === 'drug-issue')
const editorProjectNo = computed(() => props.projectValid ? workspaceProjectNo.value : props.retainedProjectNo)
const issueBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const operationComponents = { recover: DrugRecoverDialog, return: DrugReturnDialog, isolate: DrugIsolateDialog }
const operationType = computed(() => inventoryActive.value ? (['recover', 'return', 'isolate'].find(key => route.query.detail === `drug-${key}`) || '') : '')
const operationBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const mayOperate = kind => (defaultRolePermissionKeys[role.value] || []).includes(`drug.${kind === 'issue' ? 'dispense' : kind}.edit`)
const activeOperation = computed(() => issueOpen.value ? 'issue' : operationType.value)
const operationContext = ref(null)
let operationIdentity = ''
watch([activeOperation, () => route.fullPath, role, workspaceProjectNo, () => props.projectValid, issueBatch, operationBatch], ([kind, path, currentRole, projectNo, valid, issueSource, operationSource]) => {
  if (!kind) { operationIdentity = ''; operationContext.value = null; return }
  if (operationIdentity && operationIdentity !== path) { operationIdentity = ''; operationContext.value = null }
  const batch = kind === 'issue' ? issueSource : operationSource
  if (!operationIdentity && valid && mayOperate(kind) && batch) { operationIdentity = path; operationContext.value = { kind, role: currentRole, projectNo, batch } }
}, { immediate: true, flush: 'sync' })
const operationAllowed = computed(() => !!operationContext.value && props.projectValid && activeOperation.value === operationContext.value.kind && mayOperate(activeOperation.value) && role.value === operationContext.value.role && workspaceProjectNo.value === operationContext.value.projectNo && (issueOpen.value ? issueBatch.value : operationBatch.value) === operationContext.value.batch)
function closeIssue() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
const scopedRows = computed(() => inventoryForScope(drugInventoryRows, workspaceProjectNo.value))
const emit = defineEmits(['view-detail'])

const statusOptions = ['正常', '低库存', '近效期', '已隔离']

const filtered = computed(() => {
  const k = applied.keyword.trim().toLowerCase()
  return scopedRows.value.filter(r => {
    if (applied.project && r.projectNo !== applied.project) return false
    if (applied.status && !(r.statuses || []).includes(applied.status)) return false
    if (k && ![r.drug, r.spec, r.batch, r.location, r.randomCode, r.projectName].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})
function exportInventory() {
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法导出库存')
  if (!filtered.value.length) return ElMessage.warning('当前筛选范围没有库存记录')
  downloadCsv('药品库存台账.csv', ['药品', '规格', '批号', '项目编号', '所属项目', '库存位置', '有效期', '随机编码区间', '可用库存', '累计接收', '隔离', '已回收', '库存下限', '状态'], filtered.value.map(r => [r.drug, r.spec, r.batch, r.projectNo, r.projectName, r.location, r.expireDate, r.randomCode, r.availableQty, r.totalQty, r.isolatedQty, r.recoveredQty, r.minStock, (r.statuses || []).join(' / ')]))
  ElMessage.success(`已导出 ${filtered.value.length} 条库存记录`)
}

const projects = computed(() => [...new Set(scopedRows.value.map(r => r.projectNo))])

const kpis = computed(() => ({
  batches: scopedRows.value.length,
  available: scopedRows.value.reduce((s, r) => s + r.availableQty, 0),
  isolated: scopedRows.value.reduce((s, r) => s + r.isolatedQty, 0),
  recovered: scopedRows.value.reduce((s, r) => s + r.recoveredQty, 0),
  low: scopedRows.value.filter(r => r.availableQty < r.minStock).length
}))

function statusType(v) {
  if (v === '正常') return 'success'
  if (v === '近效期') return 'warning'
  return 'danger'
}
function stockRate(r) {
  return r.totalQty ? Math.round((r.availableQty / r.totalQty) * 100) : 0
}
function rateColor(r) {
  if (r.availableQty < r.minStock) return '#f56c6c'
  const p = stockRate(r)
  return p < 30 ? '#e6a23c' : '#2f6bed'
}

/* 操作 */

function open(row, kind) {
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  if (['issue', 'recover', 'return', 'isolate'].includes(kind)) {
    if (!mayOperate(kind)) return ElMessage.warning('当前角色无权执行此操作')
    if (inventoryBatchForScope(drugInventoryRows, workspaceProjectNo.value, row.id) !== row) return ElMessage.warning('药品批次不存在或编号不唯一')
    router.push({ query: { ...route.query, detail: `drug-${kind}`, record: String(row.id) } })
    return
  }
  if (kind === 'detail') emit('view-detail', row)
}
function applyOp(kind, payload, done) {
  if (!operationAllowed.value || activeOperation.value !== kind) return ElMessage.warning('项目或角色已变化，请恢复原上下文')
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  const r = inventoryBatchForScope(drugInventoryRows, workspaceProjectNo.value, payload.batchId)
  if (!r) return ElMessage.warning('药品批次不属于当前项目或已不存在')
  if (kind === 'issue') {
    const error = validateDrugDispense(r, payload)
    if (error) return ElMessage.warning(error)
  }
  if (['return', 'isolate'].includes(kind)) {
    const error = validateStockRemoval(r, payload)
    if (error) return ElMessage.warning(error)
  }
  if (kind === 'recover') {
    const error = validateDrugRecovery(r, payload)
    if (error) return ElMessage.warning(error)
  }
  const time = nowText()
  r.logs = r.logs || []
  if (kind === 'issue') {
    const codes = applyDispense(r, payload, time)
    r.logs.push({ type: '发放', time, qty: codes.length || payload.qty, operator: '药品管理员', remark: drugDispenseRemark(payload, codes), codes: codes.length ? codes : undefined })
  } else if (kind === 'recover') {
    const codes = applyRecover(r, payload, time)
    const qty = (payload.drugQty || 0) + (payload.emptyQty || 0)
    r.logs.push({ type: '回收', time, qty, operator: '药品管理员', remark: drugRecoveryRemark(payload, codes), codes: codes.length ? codes : undefined })
  } else if (kind === 'isolate') {
    const codes = applyIsolate(r, payload, time)
    const codeLabel = codes.length ? ` · 编码 ${codes.join('、')}` : ''
    r.statuses = [...new Set([...(r.statuses || []), '已隔离'])]
    r.logs.push({ type: '隔离', time, qty: payload.qty, operator: '药品管理员', remark: `${payload.tag} / ${payload.reason} / 位置：${payload.location || '—'}${codeLabel}`, codes: codes.length ? codes : undefined })
  } else if (kind === 'return') {
    const codes = applyReturn(r, payload, time)
    const codeLabel = codes.length ? ` · 编码 ${codes.join('、')}` : ''
    r.logs.push({ type: payload.type === '特殊药品销毁' ? '销毁' : '退回', time, qty: payload.qty, operator: '药品管理员', remark: `${payload.referenceNo || ''} / ${payload.reason}${codeLabel}`, codes: codes.length ? codes : undefined })
  }
  done?.(true)
  closeIssue()
  ElMessage.success('操作已完成并写入流转记录')
}
</script>

<template>
  <PageFrame v-show="!issueOpen && !operationType" class="drug-inv-view">
    <PageHeader title="药品库存" />
    <div class="di-kpis">
      <div class="di-kpi"><span>库存批次</span><b>{{ kpis.batches }}<em>个</em></b></div>
      <div class="di-kpi ok"><span>可用总量</span><b>{{ kpis.available }}<em>瓶/支</em></b></div>
      <div class="di-kpi danger"><span>隔离总量</span><b>{{ kpis.isolated }}<em>瓶/支</em></b></div>
      <div class="di-kpi"><span>已回收</span><b>{{ kpis.recovered }}<em>瓶/支</em></b></div>
      <div class="di-kpi warn"><span>低于库存下限</span><b>{{ kpis.low }}<em>个批次</em></b></div>
    </div>

    <div class="di-card">
      <div class="di-toolbar">
        <strong>库存明细</strong>
        <span class="di-count">共 {{ filtered.length }} 个批次</span>
        <div class="di-spacer"></div>
        <el-button :icon="Download" @click="exportInventory">导出</el-button>
      </div>

      <SearchPanel v-model:open="searchOpen" @query="applyFilter" @reset="resetFilter">
        <el-input v-model="draft.keyword" clearable placeholder="药品 / 批号 / 随机编码 / 位置" :prefix-icon="Search" style="width: 220px" />
        <el-select v-if="searchOpen" v-model="draft.project" clearable placeholder="项目" style="width: 150px">
          <el-option v-for="p in projects" :key="p" :label="p" :value="p" />
        </el-select>
        <el-select v-if="searchOpen" v-model="draft.status" clearable placeholder="库存状态" style="width: 130px">
          <el-option v-for="s in statusOptions" :key="s" :label="s" :value="s" />
        </el-select>
      </SearchPanel>

      <TableScrollRegion label="药品库存明细表">
      <el-table data-ctms-table-id="231cb8c1-1" :data="filtered" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 320px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="drug" label="药品" width="100" />
        <el-table-column prop="spec" label="规格" width="95" />
        <el-table-column prop="batch" label="批号" width="115" />
        <el-table-column prop="projectName" label="所属项目" min-width="150" show-overflow-tooltip />
        <el-table-column prop="location" label="库存位置" width="125" />
        <el-table-column prop="expireDate" label="有效期" width="110" align="center" />
        <el-table-column prop="randomCode" label="随机编码区间" width="180" show-overflow-tooltip />
        <el-table-column label="编码追踪" width="140" align="center">
          <template #default="scope">
            <span v-if="!scope.row.codes" class="df-dash">无编码</span>
            <span v-else><b>{{ scope.row.codes.filter(c => c.status === '在库').length }}</b> / {{ scope.row.codes.length }} 在库</span>
          </template>
        </el-table-column>
        <el-table-column label="隔离 / 回收" width="110" align="center">
          <template #default="scope">{{ scope.row.isolatedQty }} / {{ scope.row.recoveredQty }}</template>
        </el-table-column>
        <el-table-column label="下限" width="70" align="center">
          <template #default="scope">{{ scope.row.minStock }}</template>
        </el-table-column>
        <el-table-column label="库存" width="170" fixed="right">
          <template #default="scope">
            <div class="di-stock">
              <el-progress :percentage="stockRate(scope.row)" :stroke-width="6" :show-text="false" :color="rateColor(scope.row)" />
              <span>{{ scope.row.availableQty }} / {{ scope.row.totalQty }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="150" align="center" fixed="right">
          <template #default="scope">
            <el-tag v-for="s in scope.row.statuses" :key="s" :type="statusType(s)" effect="plain" size="small" class="di-tag">{{ s }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="290" align="center" fixed="right">
          <template #default="scope">
            <!-- 5 个按钮必须一行排开：用 flex 不换行，避免 el-button 默认 margin-left 把行挤断 -->
            <span class="di-action-object">{{ scope.row.drug }} · {{ scope.row.batch }}</span>
            <div class="row-ops">
              <TableRowActions><el-button type="primary" text   size="small" :aria-label="`查看 ${scope.row.drug} 批号 ${scope.row.batch}`" @click="open(scope.row, 'detail')">详情</el-button>
              <el-button type="primary" text   size="small" :aria-label="`发放 ${scope.row.drug} 批号 ${scope.row.batch}`" :disabled="scope.row.availableQty <= 0" v-if="mayOperate('issue')" @click="open(scope.row, 'issue')">发放</el-button>
              <el-button type="primary" text   size="small" :aria-label="`回收 ${scope.row.drug} 批号 ${scope.row.batch}`" v-if="mayOperate('recover')" @click="open(scope.row, 'recover')">回收</el-button>
              <el-button type="primary" text   size="small" :aria-label="`隔离 ${scope.row.drug} 批号 ${scope.row.batch}`" :disabled="scope.row.availableQty <= 0" v-if="mayOperate('isolate')" @click="open(scope.row, 'isolate')">隔离</el-button>
              <el-button type="primary" text   size="small" :aria-label="`退回 ${scope.row.drug} 批号 ${scope.row.batch}`" :disabled="scope.row.availableQty <= 0" v-if="mayOperate('return')" @click="open(scope.row, 'return')">退回</el-button></TableRowActions>
            </div>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </PageFrame>
  <DrugIssueDialog v-if="issueOpen && operationContext" :key="String(route.query.record)" :model-value="true" :available="operationAllowed" :project-no="editorProjectNo" :drug="operationContext.batch" @update:model-value="closeIssue" @save="(p, done) => applyOp('issue', p, done)" />
  <PageFrame kind="workspace" v-else-if="issueOpen" class="drug-issue-unavailable">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIssue">返回库存</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
  <component :is="operationComponents[operationType]" v-if="operationType && operationContext" :key="route.fullPath" :model-value="true" :available="operationAllowed" :project-no="editorProjectNo" :drug="operationContext.batch" @update:model-value="closeIssue" @save="(p, done) => applyOp(operationType, p, done)" />
  <PageFrame kind="workspace" v-else-if="operationType" class="drug-issue-unavailable">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIssue">返回库存</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
</template>

<style scoped>
.row-ops { display: flex; align-items: center; justify-content: center; gap: 8px; white-space: nowrap; }
.row-ops :deep(.el-button + .el-button) { margin-left: 0; }
.di-action-object { display: none; }

.drug-inv-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.di-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; }
.di-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.di-kpi.ok b { color: var(--ctms-success); }
.di-kpi.warn b { color: var(--ctms-warning); }
.di-kpi.danger b { color: var(--ctms-danger); }
.di-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.di-kpi b { display: block; margin-top: 6px; font-size: 21px; color: #24242d; }
.di-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.di-card { flex-shrink: 0; background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.di-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; flex-wrap: wrap; }
.di-toolbar strong { font-size: 13px; color: #24242d; }
.di-count { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.di-spacer { flex: 1; }
.di-stock { display: flex; align-items: center; gap: 8px; }
.di-stock span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; }
.di-tag { margin-right: 4px; }

@media (max-width: 1280px) { .di-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .di-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } .di-action-object { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); overflow-wrap: anywhere; } .row-ops { flex-wrap: wrap; white-space: normal; } }
</style>
