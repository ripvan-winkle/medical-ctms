<script setup>
import InterviewEvidencePanel from '../project-management/common/InterviewEvidencePanel.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { downloadCsv } from '../../utils/csvExport.js'
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStartupScope } from '../../composables/useStartupScope.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { keepItem } from '../../composables/useMenuAccess.js'
import { startupContractsForProject, addStartupContract } from '../../data/startupContracts.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Download, Search, Link } from '@element-plus/icons-vue'
import EngineApprovalPanel from '../common/EngineApprovalPanel.vue'
import CreateRecordPage from '../common/CreateRecordPage.vue'

const keyword = ref('')
const route = useRoute()
const router = useRouter()
const { projectNo, validScope } = useStartupScope()
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectNo.value, 'startup', 'contract-budget'])), { keyword })
const allowed = computed(() => validScope.value && keepItem(role.value, 'startup', { key: 'contract-budget' }))
const writeAllowed = computed(() => allowed.value && (defaultRolePermissionKeys[role.value] || []).includes('startup.contract-budget.edit'))
const projectContracts = computed(() => allowed.value ? startupContractsForProject(projectNo.value) : [])
const detailOpen = computed(() => route.query.detail === 'startup-contract')
const active = computed(() => {
  const matches = detailOpen.value && typeof route.query.record === 'string' && route.query.record ? projectContracts.value.filter(row => String(row.id) === route.query.record) : []
  return matches.length === 1 ? matches[0] : null
})
const approvalPanel = ref(null)
const contractIdentityValid = computed(() => !!active.value?.contractNo && projectContracts.value.filter(row => row.contractNo === active.value.contractNo).length === 1)
const validateApprovalAction = () => writeAllowed.value && !!active.value && contractIdentityValid.value
const createVisible = computed(() => route.query.detail === 'startup-contract-create')
const createForm = ref(null)
const createContext = ref(null)
watch([createVisible, writeAllowed], ([open, permitted]) => {
  if (!open) createContext.value = null
  else if (!createContext.value && permitted) createContext.value = { projectNo: projectNo.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const createCurrent = computed(() => !!createContext.value && writeAllowed.value && createContext.value.projectNo === projectNo.value && createContext.value.role === role.value)
function openCreate() { if (writeAllowed.value) router.push({ query: { ...route.query, detail: 'startup-contract-create' } }) }
function closeCreate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 新建合同表单字段 */
const createFields = [
  { key: 'contractNo', label: '合同编号', required: true, placeholder: '如：CTR-2026-002' },
  { key: 'name', label: '合同名称', required: true },
  { key: 'type', label: '合同类型', type: 'select', required: true, options: ['主合同', '补充协议', '三方协议', '保密协议'] },
  { key: 'amount', label: '合同金额（元）', type: 'number', required: true, tip: '金额仅保存在当前会话' },
  { key: 'counterparty', label: '对方单位', required: true },
  { key: 'signDate', label: '签订日期', type: 'date' },
  { key: 'endDate', label: '到期日期', type: 'date' },
  { key: 'remark', label: '备注', type: 'textarea', span: 24 }
]

/** 新建合同：法务与财务审核通过后合同方生效 */
function saveContract(payload) {
  if (!createVisible.value || !createCurrent.value) return ElMessage.warning('项目或权限已变化，请重新打开')
  const result = addStartupContract(projectNo.value, payload)
  if (result.error) return ElMessage.warning(result.error)
  createForm.value?.markBaseline()
  closeCreate()
  ElMessage.success(`合同「${payload.name}」已创建，状态为「待生效」，待法务与财务审核`)
}



const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return projectContracts.value
  return projectContracts.value.filter(r => [r.contractNo, r.name, r.counterparty, r.status].some(v => String(v || '').toLowerCase().includes(k)))
})

function statusType(s) {
  return s === '生效中' ? 'success' : (s === '待签署' ? 'warning' : 'info')
}

const totalAmount = computed(() => projectContracts.value.reduce((sum, row) => sum + (Number(String(row.amount || '').replace(/[^0-9.-]/g, '')) || 0), 0))
function openDetail(row) {
  if (!projectContracts.value.includes(row)) return
  router.push({ query: { ...route.query, detail: 'startup-contract', record: String(row.id) } })
}
function closeDetail() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
const removeGuard = router.beforeEach(async (to, from) => {
  if (from.query.detail !== 'startup-contract' || to.fullPath === from.fullPath) return true
  if (approvalPanel.value?.submitting) { ElMessage.warning('审批正在处理，请稍候'); return false }
  if (!approvalPanel.value?.isDirty) return true
  try { await ElMessageBox.confirm('审批内容尚未保存，离开后将丢失。', '确认离开', { closeOnHashChange: false, type: 'warning', confirmButtonText: '离开', cancelButtonText: '继续编辑' }); return true } catch { return false }
})
function beforeUnload(event) { if (approvalPanel.value?.isDirty || approvalPanel.value?.submitting) { event.preventDefault(); event.returnValue = '' } }
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => { removeGuard(); window.removeEventListener('beforeunload', beforeUnload) })
function exportContracts() {
  if (!allowed.value) return ElMessage.warning('当前项目无法确认或无权访问')
  const header = ['合同编号', '合同名称', '类型', '金额', '签署日期', '到期日期', '状态', '对方单位']
  downloadCsv(`${projectNo.value}_合同台账.csv`, header, filtered.value.map(row => [row.contractNo, row.name, row.type, row.amount, row.signDate, row.endDate, row.status, row.counterparty]))
  ElMessage.success(`已导出 ${filtered.value.length} 条合同`)
}

</script>

<template>
  <div class="contract-root">
    <InterviewEvidencePanel v-if="allowed && projectNo === 'CTMS-2026-001'" inline :project-no="projectNo" />
  <div v-show="!detailOpen && !createVisible" class="startup-page">
    <el-alert :type="allowed ? 'info' : 'warning'" :title="allowed ? '旧会话合同台账仅显示当前项目；未归属历史记录不显示。上方合成主线单独引用财务会话主合同。' : '当前项目无法确认或无权访问。'" :closable="false" show-icon />
    <div class="page-header">
      <div class="page-title">
        <span class="breadcrumb">
          <span>启动管理</span><span class="sep">/</span>
          <span class="current">合同与预算</span>
        </span>
        <h2>合同与预算</h2>
        <p class="page-desc">管理临床试验相关合同、经费预算及签署审批；合同须经法务与财务审核并双方签署后生效</p>
      </div>
      <div class="page-actions">
        <el-button @click="exportContracts"><el-icon><Download /></el-icon>导出</el-button>
        <el-button v-if="writeAllowed" type="primary" @click="openCreate"><el-icon><Plus /></el-icon>新建合同</el-button>
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-card"><div class="stat-label">合同总数</div><div class="stat-value">{{ projectContracts.length }}</div></div>
      <div class="stat-card"><div class="stat-label">生效中</div><div class="stat-value success">{{ projectContracts.filter(row => row.status === '生效中').length }}</div></div>
      <div class="stat-card"><div class="stat-label">待签署</div><div class="stat-value warning">{{ projectContracts.filter(row => row.status === '待签署').length }}</div></div>
      <div class="stat-card"><div class="stat-label">合同总金额</div><div class="stat-value">¥ {{ totalAmount.toLocaleString('zh-CN') }}</div></div>
    </div>

    <div class="file-section">
      <div class="section-header">
        <span class="section-title">合同列表</span>
        <el-input v-model="keyword" clearable placeholder="搜索合同" :prefix-icon="Search" style="width:200px" />
      </div>
      <TableScrollRegion label="合同与预算">
      <el-table data-ctms-table-id="623a670d-1" :data="filtered" border stripe size="small" class="project-display-table">
        <el-table-column prop="contractNo" label="合同编号" width="140" />
        <el-table-column prop="name" label="合同名称" min-width="200" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="amount" label="金额" width="120" />
        <el-table-column prop="signDate" label="签署日期" width="110"><template #default="{ row }">{{ row.signDate || '未登记' }}</template></el-table-column>
        <el-table-column prop="endDate" label="到期日期" width="110"><template #default="{ row }">{{ row.endDate || '未登记' }}</template></el-table-column>
        <el-table-column prop="counterparty" label="对方单位" width="140" />
        <el-table-column label="状态" width="100" fixed="right">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" text   @click="openDetail(row)">审批流程</el-button>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>
    </div>

  </div>
    <section v-if="detailOpen" class="contract-detail-page">
      <header><el-button link type="primary" @click="closeDetail">← 返回合同列表</el-button><h1>合同审批流程</h1></header>
      <template v-if="active">
        <div class="cb-head">
          <el-icon class="cb-ic"><Link /></el-icon>
          <div>
            <strong>{{ active.name }}</strong>
            <span>{{ active.type }} · 对方单位 {{ active.counterparty }}</span>
          </div>
          <el-tag :type="statusType(active.status)" effect="plain" size="small">{{ active.status }}</el-tag>
        </div>
        <div class="cb-kv">
          <span class="k">合同编号</span><span class="v">{{ active.contractNo }}</span>
          <span class="k">合同金额</span><span class="v">{{ active.amount }}</span>
          <span class="k">预算</span><span class="v">{{ active.budget }}</span>
          <span class="k">法务审核</span><span class="v">{{ active.legal }}</span>
          <span class="k">财务审核</span><span class="v">{{ active.finance }}</span>
          <span class="k">签署 / 到期</span><span class="v">{{ active.signDate || '未登记' }} ~ {{ active.endDate || '未登记' }}</span>
        </div>
        <div class="cb-block-title">审批流程</div>
        <el-alert v-if="!contractIdentityValid" title="合同编号缺失或不唯一，审批操作不可用。" type="warning" :closable="false" />
        <EngineApprovalPanel
          :actionable="writeAllowed && contractIdentityValid" :validate-action="validateApprovalAction"
          ref="approvalPanel"
          process-definition-key="CTMS_ContractApproval"
          :business-key="`${projectNo}:${active.contractNo}`"
          :business-name="active.name || ''"
          :record="active"
          :summary-fields="['type', 'amount', 'counterparty', 'signDate', 'endDate', 'status']"
        />
        <div class="cb-note">
          合同签署是<b>中心启动的前置条件</b>；未完成法务与财务审核并双方签署的合同不得据以开展研究。
        </div>
      </template>
      <el-empty v-if="!active" description="合同不存在、所属项目不匹配或当前角色无权访问" />
    </section>

    <CreateRecordPage v-if="createVisible" :key="projectNo" ref="createForm" :model-value="true" :available="createCurrent" :unavailable-text="createContext ? '项目或角色已变化，草稿已保留；恢复原上下文后可继续，或返回并重新打开。' : '当前项目不存在或无权操作'" title="新建合同" intro="合同创建后进入待生效，需法务与财务审核；此处为会话模拟，不会同步财务台账。" :fields="createFields" confirm-text="创建合同" @update:model-value="closeCreate" @save="saveContract" />
  </div>
</template>

<style scoped>
.contract-root { height: 100%; min-height: 0; }
.contract-detail-page { height: 100%; overflow: auto; padding: 20px 24px; background: var(--ctms-page-bg); }
.contract-detail-page h1 { margin: 8px 0 18px; font-size: 24px; color: var(--ctms-text-1); }
@media (max-width: 767px) { .contract-detail-page { padding: 12px; } .page-header, .page-actions { flex-wrap: wrap; gap: 10px; } .stats-row { flex-wrap: wrap; } }
.startup-page { display: flex; flex-direction: column; gap: 16px; padding: 16px; background: transparent; min-height: 100%; }
.page-header { display: flex; align-items: flex-start; justify-content: space-between; background: #fff; border-radius: 8px; padding: 20px 24px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.breadcrumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #898C95; margin-bottom: 6px; }
.breadcrumb .sep { color: #b4b7be; }
.breadcrumb .current { color: #0066f2; }
.page-title h2 { font-size: var(--ctms-fs-page-title); font-weight: 600; margin: 0 0 4px; color: var(--ctms-text-1); }
.page-desc { font-size: 13px; color: #898C95; margin: 0; }
.page-actions { display: flex; gap: 10px; }
.stats-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
.stat-card { background: #fff; border-radius: 8px; padding: 16px 18px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
.stat-label { font-size: 12px; color: #898C95; margin-bottom: 6px; }
.stat-value { font-size: 22px; font-weight: 700; color: #24242d; }
.stat-value.success { color: #2a8018; }
.stat-value.warning { color: #d69e00; }
.section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.section-title { font-size: var(--ctms-fs-section-title); font-weight: 600; color: var(--ctms-text-1); }
.file-section { background: #fff; border-radius: 8px; padding: 16px 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }

.cb-head { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #e6e6e7; }
.cb-ic { font-size: 26px; color: #0066f2; }
.cb-head strong { font-size: 14px; color: #24242d; display: block; }
.cb-head span { display: block; font-size: 12px; color: #898C95; margin-top: 3px; }
.cb-head .el-tag { margin-left: auto; }
.cb-kv { display: grid; grid-template-columns: 90px 1fr; gap: 8px 12px; font-size: 12.5px; margin: 14px 0; }
.cb-kv .k { color: #898C95; }
.cb-kv .v { color: #24242d; }
.cb-block-title { font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.cb-note { margin-top: 16px; padding: 10px 12px; border-radius: 6px; background: #f0f6ff; color: #0066f2; font-size: 12px; line-height: 1.7; }

@media (max-width: 1280px) { .stats-row { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
