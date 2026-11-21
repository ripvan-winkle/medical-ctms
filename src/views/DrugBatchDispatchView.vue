<script setup>
import PageBackButton from '../components/common/PageBackButton.vue'
import PageFrame from '../components/common/PageFrame.vue'
import PageHeader from '../components/common/PageHeader.vue'
import { useFilterDraft } from '../composables/useFilterDraft.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useInitialView } from '../composables/useInitialView.js'
import { useFormLeaveGuard } from '../composables/useFormLeaveGuard.js'
import { useRoleManagement } from '../composables/useRoleManagement.js'
import { useRoleListState } from '../composables/useRoleListState.js'
import { useMenuAccess, isMenuViewAccessible, useRetainedMenu } from '../composables/useMenuAccess.js'
import { ElMessage } from 'element-plus'
import { Search, Plus, Box, Money } from '@element-plus/icons-vue'
import { drugInventoryRows } from '../data/drugManagement.js'
import { logDrugAudit } from '../data/drugAudit.js'
import { applyHospitalDrugBatch, drugBatchOptionKey, hospitalBatchVisits, hospitalBatchVersionFingerprint, prepareHospitalDrugBatch } from '../utils/hospitalDrugBatchPlan.js'
import { subjectRows } from '../data/subjectManagement.js'
import { currentAccount } from '../data/platformManagement.js'
import { hospitalDrugMenuGroups as menuGroups } from '../data/sidebarMenus.js'
import { canEdit } from '../data/roleMenuMatrix.js'
import { schedules as visitSchedules, versions as visitVersions } from '../composables/useVisitManagement.js'
import { nowText } from '../utils/datetime.js'
import ModuleSecondaryMenu from '../components/common/ModuleSecondaryMenu.vue'
import TableScrollRegion from '../components/common/TableScrollRegion.vue'
import DrugFlowView from '../components/drug-management/views/DrugFlowView.vue'
import StrategySourcesDemo from '../components/drug-management/views/StrategySourcesDemo.vue'
import HospitalInventoryWarningDemo from '../components/drug-management/views/HospitalInventoryWarningDemo.vue'

/**
 * 全院药品批量发放（项目外顶级模块）
 *
 * 与「药品管理」内部的按项目发放不同，这里是**跨项目**视图：
 * 一张表列出所有在研项目的药品批次（含「所属项目」列），
 * 药品管理员可勾选多个批次，对同一个筛选号 / 访视做一次批量发放。
 */
const rows = ref(drugInventoryRows)

const keyword = ref('')
const projectFilter = ref('')
const selectedRows = ref([])
const batchTable = ref(null)
const route = useRoute(), router = useRouter()
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital-drug-dispatch']), { keyword, projectFilter })
watch(role, () => {
  batchTable.value?.clearSelection()
  selectedRows.value = []
}, { flush: 'sync' })
const strategyVisible = computed(() => route.query.detail === 'strategy-demo' || (Array.isArray(route.query.detail) && route.query.detail.includes('strategy-demo')))
function openStrategy() { const { k15filter, k15project, k15spec, ...query } = route.query; router.push({ query: { ...query, detail: 'strategy-demo' } }) }
const batchVisible = computed(() => route.query.detail === 'drug-batch-dispatch')
const batchRows = computed(() => {
  const raw = route.query.batch
  const ids = Array.isArray(raw) ? raw : raw ? [raw] : []
  if (!ids.length || new Set(ids).size !== ids.length) return null
  const resolved = ids.map(id => rows.value.filter(row => row.id != null && String(row.id) === String(id)))
  return resolved.every(matches => matches.length === 1) ? resolved.map(matches => matches[0]) : null
})
const form = ref({ screenNos: [], visits: [], qty: 1 })
const showBatchDetails = ref(false)
const { markBaseline } = useFormLeaveGuard(() => form.value, () => batchVisible.value, () => {})
const canDispense = computed(() => canEdit('drug-batch.overview', role.value))
const batchContext = ref(null)
let batchIdentity = ''
watch([batchVisible, () => route.fullPath, batchRows, canDispense], ([open, path, batches, permitted]) => {
  if (!open) { batchIdentity = ''; batchContext.value = null; return }
  if (batchIdentity && batchIdentity !== path) { batchIdentity = ''; batchContext.value = null }
  if (batchIdentity || !batches || !permitted) return
  batchIdentity = path
  batchContext.value = { role: role.value, snapshot: JSON.stringify(batches), versions: hospitalBatchVersionFingerprint(batches, visitVersions.value) }
  form.value = { screenNos: [], visits: [], qty: 1 }; showBatchDetails.value = false; markBaseline()
}, { immediate: true, flush: 'sync' })
const batchAllowed = computed(() => !!batchContext.value && canDispense.value && !!batchRows.value && batchContext.value.role === role.value && batchContext.value.snapshot === JSON.stringify(batchRows.value) && batchContext.value.versions === hospitalBatchVersionFingerprint(batchRows.value, visitVersions.value))
function closeBatch() { const { detail, record, tab, mode, batch, ...query } = route.query; router.replace({ query }) }

/**
 * 受试者下拉（可多选）
 * 全院视图是跨项目的，所以选项必须带项目前缀，否则不同项目的同名筛选号分不清。
 */
const batchProjects = computed(() => new Set((batchRows.value || []).map(row => row.projectNo)))
function projectLabel(projectNo, projectName) {
  const name = projectName || (batchRows.value || []).find(row => row.projectNo === projectNo)?.projectName
  return name ? `${projectNo} · ${name}` : projectNo
}
const currentVisits = computed(() => hospitalBatchVisits(visitSchedules.value, visitVersions.value))
const subjectOptions = computed(() => subjectRows.filter(s => batchProjects.value.has(s.projectNo) && s.screenNo).map(s => ({
  value: drugBatchOptionKey(s.projectNo, s.screenNo),
  label: `${projectLabel(s.projectNo, s.projectName)} · ${s.screenNo} ${s.name || ''}`.trim(),
  projectNo: s.projectNo
})))

/** 访视下拉（可多选）：取自访视计划，同样带项目前缀 */
const visitOptions = computed(() => {
  const seen = new Set()
  const out = []
  currentVisits.value.forEach(v => {
    if (!batchProjects.value.has(v.projectNo) || !v.visitName) return
    const key = drugBatchOptionKey(v.projectNo, v.visitName)
    if (seen.has(key)) return
    seen.add(key)
    out.push({
      value: key,
      label: `${projectLabel(v.projectNo, v.projectName)} · ${v.visitName}`,
      projectNo: v.projectNo
    })
  })
  return out.sort((a, b) => a.label.localeCompare(b.label))
})
const batchPreview = computed(() => {
  if (!batchAllowed.value || !form.value.screenNos.length || !form.value.visits.length) return null
  const result = prepareHospitalDrugBatch(batchRows.value, subjectRows, currentVisits.value, form.value.screenNos, form.value.visits, form.value.qty)
  if (result.error) return result
  return { ...result, totalQty: result.operations.reduce((sum, item) => sum + item.payload.qty, 0), batches: batchRows.value.map(batch => {
    const operations = result.operations.filter(item => item.batch === batch)
    return { id: batch.id, label: `${projectLabel(batch.projectNo, batch.projectName)} · ${batch.drug} · ${batch.batch}`, count: operations.length, qty: operations.reduce((sum, item) => sum + item.payload.qty, 0), available: batch.availableQty }
  }) }
})

const projectOptions = computed(() => [...new Set(rows.value.map(r => r.projectName))].sort())

const filteredRows = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return rows.value.filter(r => {
    const matchK = !k || [r.drug, r.spec, r.batch, r.projectName, r.location].some(v => String(v || '').toLowerCase().includes(k))
    const matchP = !projectFilter.value || r.projectName === projectFilter.value
    return matchK && matchP
  })
})

const totalAvailable = computed(() => filteredRows.value.reduce((s, r) => s + r.availableQty, 0))
const lowStockCount = computed(() => filteredRows.value.filter(r => r.availableQty <= r.minStock).length)

function onSelectionChange(val) { selectedRows.value = val }

function openBatch() {
  if (!canDispense.value) return ElMessage.warning('当前角色无权批量发药')
  if (!selectedRows.value.length) { ElMessage.warning('请先在表格中勾选要发放的药品批次'); return }
  const ids = selectedRows.value.map(row => String(row.id))
  if (ids.some(id => !id || id === 'undefined' || id === 'null') || new Set(ids).size !== ids.length || ids.some(id => rows.value.filter(row => String(row.id) === id).length !== 1)) return ElMessage.warning('批次编号为空或不唯一，请先核对')
  router.push({ query: { ...route.query, detail: 'drug-batch-dispatch', batch: ids } })
}

function confirmBatch() {
  if (!batchAllowed.value) return ElMessage.warning('角色、批次或访视版本已变化，请恢复原上下文或重新选择')
  const { screenNos, visits, qty } = form.value
  const time = nowText()
  const result = applyHospitalDrugBatch(batchRows.value, subjectRows, currentVisits.value, screenNos, visits, qty, time)
  if (result.error) return ElMessage.warning(result.error)
  for (const { batch, payload } of result.operations) logDrugAudit({ projectNo: batch.projectNo, role: role.value, action: '药品发放', target: `${payload.screenNo} / 批次 ${batch.batch}`, detail: `全院批量发放 / ${payload.visit} / ${payload.qty} 件` })
  markBaseline()
  closeBatch()
  selectedRows.value = []
  ElMessage.success(`已完成 ${result.operations.length} 笔发放`)
}

const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`

/* 二级菜单：发放（原全院批量发放）+ 从项目内迁移过来的 接收 / 回收 / 退回 / 隔离 */
const active = useInitialView('dispatch', ['dispatch', 'warning', 'receive', 'recover', 'return', 'isolate'])
function changeMenu(key) {
  if (key === active.value) return
  if (!batchVisible.value) { active.value = key; return }
  const { detail, record, tab, mode, batch, ...query } = route.query
  router.push({ query: { ...query, view: key } })
}
const visibleGroups = useMenuAccess(role, 'drug', menuGroups, {}, active)
const menuAccessible = computed(() => isMenuViewAccessible(active.value, menuGroups, visibleGroups))
const openedMenu = useRetainedMenu(active, menuAccessible)

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ projectFilter, keyword })
</script>

<template>
  <div class="platform-settings-shell drug-admin-shell">
    <ModuleSecondaryMenu title="全院药品管理" :groups="visibleGroups" :active-key="active" @change="changeMenu" />

    <div class="project-secondary-content">
      <el-empty v-if="!menuAccessible" description="当前角色无权访问此页面" />
      <div v-if="openedMenu === active" v-show="menuAccessible" :inert="!menuAccessible || undefined" class="drug-admin-content">
      <StrategySourcesDemo v-if="active === 'warning' && strategyVisible" />
      <HospitalInventoryWarningDemo v-else-if="active === 'warning'">
        <template #actions><el-button @click="openStrategy">查看合成策略来源</el-button></template>
      </HospitalInventoryWarningDemo>
      <PageFrame v-if="active === 'dispatch'" v-show="!batchVisible" class="drug-batch-panel">
    <PageHeader title="全院药品批次" />
        <div class="finance-overview-cards drug-batch-kpis">
      <div class="finance-overview-card">
        <span>在库批次</span>
        <b>{{ filteredRows.length }} 个</b>
        <small>覆盖 {{ projectOptions.length }} 个项目</small>
      </div>
      <div class="finance-overview-card">
        <span>可用总量</span>
        <b>{{ totalAvailable }}<em>瓶/支</em></b>
        <small>当前筛选范围内</small>
      </div>
      <div class="finance-overview-card danger">
        <span>低于库存下限</span>
        <b>{{ lowStockCount }} 个批次</b>
        <small>需关注补货</small>
      </div>
      <div class="finance-overview-card">
        <span>已勾选</span>
        <b :class="selectedRows.length ? 'pending-warn' : ''">{{ selectedRows.length }} 个批次</b>
        <small>用于批量发放</small>
      </div>
    </div>

    <div class="project-table-toolbar finance-toolbar">
      <div class="project-table-toolbar-left">
        <strong>药品批次总览</strong>
        <span>共 {{ filteredRows.length }} 个批次</span>
      </div>
      <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
        <el-select v-model="tableFilterDraft.projectFilter" clearable placeholder="所属项目" class="management-select">
          <el-option v-for="p in projectOptions" :key="p" :label="p" :value="p" />
        </el-select>
        <el-input v-model="tableFilterDraft.keyword" clearable placeholder="药品 / 批号 / 位置" class="management-search" :prefix-icon="Search" />
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button v-if="canDispense" type="primary" :icon="Plus" :disabled="!selectedRows.length" @click="openBatch">批量发药</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="全院药品批次表">
      <el-table ref="batchTable" data-ctms-table-id="d77e736e-1" :data="filteredRows" border stripe size="small" class="project-display-table finance-table" height="100%"
                @selection-change="onSelectionChange">
        <el-table-column type="selection" width="46" align="center" fixed="left">
          <template #default="scope"><el-checkbox :model-value="selectedRows.includes(scope.row)" @change="value => batchTable?.toggleRowSelection(scope.row, value)" @click.stop><span class="batch-selection-label">选择项目 {{ scope.row.projectNo }} 的药品 {{ scope.row.drug }}，规格 {{ scope.row.spec }}，批号 {{ scope.row.batch }}，可用库存 {{ scope.row.availableQty }}</span></el-checkbox></template>
        </el-table-column>
        <el-table-column prop="drug" label="药品名称" min-width="150" fixed="left" show-overflow-tooltip>
          <template #default="scope"><span>{{ scope.row.drug }}</span><span class="batch-mobile-identity">{{ scope.row.projectNo }} · {{ scope.row.spec }}<br>批号 {{ scope.row.batch }} · 可用 {{ scope.row.availableQty }}</span></template>
        </el-table-column>
        <el-table-column prop="spec" label="规格" width="110" />
        <el-table-column prop="projectName" label="所属项目" min-width="190" fixed="left" show-overflow-tooltip />
        <el-table-column prop="batch" label="批号" width="135" />
        <el-table-column prop="location" label="库存位置" width="125" />
        <el-table-column prop="isolatedQty" label="隔离数量" width="100" align="right" />
        <el-table-column label="可用库存" width="105" align="right" fixed="right">
          <template #default="scope"><b :class="scope.row.availableQty <= scope.row.minStock ? 'balance-negative' : ''">{{ scope.row.availableQty }}</b></template>
        </el-table-column>
        <el-table-column label="状态" width="110" fixed="right">
          <template #default="scope">
            <el-tag v-for="s in (scope.row.statuses||[])" :key="s" :type="s==='正常'?'success':s==='已隔离'?'danger':'warning'" effect="plain" size="small" style="margin-right:4px">{{ s }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>
      </PageFrame>

      <DrugFlowView v-else-if="active !== 'warning'" :flow-key="active" />

    <PageFrame kind="workspace" v-if="active === 'dispatch' && batchVisible" class="batch-dispatch-page">
      <PageHeader title="全院批量发放"><template #back><PageBackButton @click="closeBatch">返回批次列表</PageBackButton></template></PageHeader>
      <el-alert v-if="!batchAllowed" :title="!batchRows ? '批次不存在或不唯一' : batchContext ? '角色、批次或访视版本已变化，草稿已保留' : '当前角色无权批量发药'" type="warning" :closable="false" />
      <div v-show="batchAllowed">
      <el-alert type="info" :closable="false" show-icon style="margin-bottom:14px">
        <template #title>将对勾选的 {{ batchRows?.length || 0 }} 个批次按下方信息模拟发放；记录仅保存在当前会话。</template>
      </el-alert>
      <section class="batch-dispatch-preview" aria-label="已选批次">
        <strong>已选批次</strong>
        <ul><li v-for="batch in batchRows" :key="batch.id">{{ projectLabel(batch.projectNo, batch.projectName) }} · {{ batch.drug }} · {{ batch.batch }}（可用 {{ batch.availableQty }} 件）</li></ul>
      </section>
      <el-form label-width="110px">
        <el-form-item label="试验参与者" required>
          <el-select v-model="form.screenNos" multiple filterable collapse-tags collapse-tags-tooltip placeholder="选择试验参与者（可多选）" style="width:100%">
            <el-option v-for="o in subjectOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="访视" required>
          <el-select v-model="form.visits" multiple filterable collapse-tags collapse-tags-tooltip placeholder="选择访视（可多选）" style="width:100%">
            <el-option v-for="o in visitOptions" :key="o.value" :label="o.label" :value="o.value" />
          </el-select>
          <span v-if="!visitOptions.length" class="drug-batch-empty">所选批次的项目没有可用的唯一当前版本访视计划。</span>
        </el-form-item>
        <el-form-item label="发放数量" required>
          <el-input-number v-model="form.qty" :min="1" />
          <span class="drug-batch-hint">每位试验参与者在每个访视从每个所选批次各发放该数量；仅匹配同一项目，库存不足时不执行。</span>
        </el-form-item>
      </el-form>
      <el-alert v-if="batchPreview?.error" :title="batchPreview.error" type="warning" :closable="false" show-icon />
      <section v-else-if="batchPreview" class="batch-dispatch-preview" aria-label="发放预览">
        <strong>发放预览：共 {{ batchPreview.operations.length }} 笔，{{ batchPreview.totalQty }} 件</strong>
        <ul><li v-for="batch in batchPreview.batches" :key="batch.id">{{ batch.label }}：{{ batch.count }} 笔，共 {{ batch.qty }} 件（可用 {{ batch.available }} 件）</li></ul>
        <el-button link type="primary" :aria-expanded="showBatchDetails" @click="showBatchDetails = !showBatchDetails">{{ showBatchDetails ? '收起发放明细' : '查看发放明细' }}</el-button>
        <TableScrollRegion v-if="showBatchDetails" label="批量发放明细预览">
          <el-table data-ctms-table-id="hospital-batch-preview" :data="batchPreview.operations" border size="small" max-height="320">
            <el-table-column label="项目" min-width="150"><template #default="s">{{ s.row.batch.projectNo }}</template></el-table-column>
            <el-table-column label="药品 / 批次" min-width="190"><template #default="s">{{ s.row.batch.drug }} · {{ s.row.batch.batch }}</template></el-table-column>
            <el-table-column label="试验参与者" min-width="130"><template #default="s">{{ s.row.payload.screenNo }}</template></el-table-column>
            <el-table-column label="访视" min-width="120"><template #default="s">{{ s.row.payload.visit }}</template></el-table-column>
            <el-table-column label="数量（件）" width="110" align="right"><template #default="s">{{ s.row.payload.qty }}</template></el-table-column>
          </el-table>
        </TableScrollRegion>
      </section>
      <footer class="batch-dispatch-actions">
        <el-button @click="closeBatch">取消</el-button>
        <el-button type="primary" :icon="Box" @click="confirmBatch">确认批量发放</el-button>
      </footer>
      </div>
    </PageFrame>
      </div>
    </div>
  </div>
</template>

<style scoped>
.drug-admin-shell { height: 100%; }
.drug-admin-content { height: 100%; min-height: 0; }
.batch-dispatch-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.batch-dispatch-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.batch-dispatch-preview { margin: 12px 0; padding: 12px 16px; border: 1px solid var(--el-border-color-light); border-radius: 8px; color: var(--ctms-text-1); }
.batch-dispatch-preview ul { margin: 8px 0 0; padding-left: 20px; }
.batch-dispatch-preview li { overflow-wrap: anywhere; }
.batch-mobile-identity { display: none; }
.batch-selection-label { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
@media (max-width: 767px) { .batch-dispatch-page :deep(.el-form-item) { display: block; } .batch-dispatch-page :deep(.el-form-item__label) { width: auto !important; justify-content: flex-start; } .batch-dispatch-page :deep(.el-form-item__content) { margin-left: 0 !important; } .batch-mobile-identity { display: block; white-space: normal; overflow-wrap: anywhere; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); } }
.drug-batch-panel { height: 100%; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
.drug-batch-kpis { flex: 0 0 auto; grid-template-columns: repeat(4, minmax(0, 1fr)); overflow: visible; }
.drug-batch-kpis .finance-overview-card > b, .drug-batch-kpis .finance-overview-card > small { white-space: normal; overflow-wrap: anywhere; }
.drug-batch-panel .finance-toolbar { flex: 0 0 auto; }
.drug-batch-panel .list-table-scroll { flex: 1 1 auto; min-height: 0; }
.drug-batch-hint { margin-left: 10px; color: var(--ctms-text-2); font-size: 12px; }
.drug-batch-empty { color: var(--el-color-warning); font-size: 12px; }
@media (max-width: 767px) {
  .drug-batch-panel { overflow-y: auto; }
  .drug-batch-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .drug-batch-panel .list-table-scroll { flex: 0 0 300px; }
}
.balance-negative { color: #d64545 !important; }
.pending-warn { color: #d99a29 !important; }
</style>
