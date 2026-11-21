<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { hasUniqueMeetingProject } from '../../../utils/meetingScope.js'
import { projectRows } from '../../../data/projectManagement.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { validateStockRemoval } from '../../../utils/drugDispenseValidation.js'
import { Warning, CircleCheck } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { drugInventoryRows, applyIsolate } from '../../../data/drugManagement.js'
import { disposeIsolatedDrug } from '../../../composables/useDrugDisposal.js'
import DrugIsolateDisposeDialog from '../dialogs/DrugIsolateDisposeDialog.vue'
import DrugIsolateDialog from '../dialogs/DrugIsolateDialog.vue'
const props = defineProps({ projectValid: { type: Boolean, default: true }, retainedProjectNo: { type: String, default: '' } })

/** 基准日（Mock 固定，避免每次渲染结果漂移） */
/**
 * 「今天」必须取真实日期（2026-10-27 修）
 * 原来写死 '2026-09-18'，导致种子数据里 2026-10-20 过期的批次永远判不出来，
 * 「超期 / 超期未隔离」两类预警在演示里一条都不会出现。
 */
const TODAY = new Date().toISOString().slice(0, 10)
/** 兜底阈值：批次未单独设置临期天数时使用 */
const NEAR_DAYS = 90

function daysBetween(a, b) {
  return Math.round((new Date(b) - new Date(a)) / 86400000)
}

/**
 * 预警由库存批次派生，分四类：
 *  · 超期 —— 有效期已过，必须立即隔离并退回/销毁
 *  · 近效期 —— 90 天内到期，需优先使用或申请换批
 *  · 低库存 —— 可用量低于库存下限，需及时补货
 *  · 隔离待处置 —— 已有隔离数量，等待申办方确认
 */
const { projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
const refreshTick = ref(0)
const warnings = computed(() => {
  refreshTick.value // 处置后强制重算（drugInventoryRows 是普通数组，改字段不会自动触发）
  const list = []
  inventoryForScope(drugInventoryRows, workspaceProjectNo.value).forEach(r => {
    const days = r.expireDate && r.expireDate !== '—' ? daysBetween(TODAY, r.expireDate) : null
    if (days !== null && days < 0) {
      /**
       * 超期要分两种（2026-10-27）：
       *  · 已隔离 —— 正常处置中
       *  · **超期但仍有可发数量且没隔离** —— 过期药还能发出去，这是合规红线，必须单列并升级
       */
      const stillAvailable = (r.availableQty || 0) > 0 && (r.isolatedQty || 0) === 0
      list.push({
        level: '高',
        kind: stillAvailable ? '超期未隔离' : '超期',
        row: r,
        detail: stillAvailable
          ? `有效期 ${r.expireDate} 已过期 ${Math.abs(days)} 天，仍有 ${r.availableQty} 瓶/支处于可发放状态`
          : `有效期 ${r.expireDate} 已过期 ${Math.abs(days)} 天`,
        advice: stillAvailable ? '立即隔离该批次并锁定发放，避免过期药发给试验参与者' : '联系申办方安排退回或销毁'
      })
    } else if (days !== null && days <= (r.expireWarnDays || NEAR_DAYS)) {
      // 临期阈值取自批次（入库时由递送单填写），未设置则回落 90 天
      const warnDays = r.expireWarnDays || NEAR_DAYS
      list.push({ level: '中', kind: '近效期', row: r, detail: `有效期 ${r.expireDate}，剩余 ${days} 天（预警阈值 ${warnDays} 天）`, advice: '优先发放使用；如无法用完，提前申请换批' })
    }
    if ((r.availableQty || 0) === 0) {
      // 零库存 = 断药，单列（比"低于下限"严重一档）
      list.push({
        level: '高',
        kind: '零库存',
        row: r,
        detail: `可用 0，该批次已无法发放${r.minStock ? `（下限 ${r.minStock}）` : ''}`,
        advice: '立即确认是否还有其它可用批次；无则紧急补货，否则影响在组受试者给药'
      })
    } else if (r.availableQty < r.minStock) {
      list.push({ level: '中', kind: '低库存', row: r, detail: `可用 ${r.availableQty} 低于下限 ${r.minStock}`, advice: '提交补货申请，避免影响试验参与者给药' })
    }
    if (r.isolatedQty > 0) {
      list.push({ level: '中', kind: '隔离待处置', row: r, detail: `隔离 ${r.isolatedQty} 瓶/支`, advice: '跟进申办方确认结果，确认后处置并留痕' })
    }
  })
  const order = { 高: 0, 中: 1, 低: 2 }
  return list.sort((a, b) => order[a.level] - order[b.level])
})

const kindFilter = ref('')
const { role } = useRoleManagement()
useRoleListState(role, computed(() => JSON.stringify([currentAccount, workspaceProjectNo.value, 'drug-warning'])), { kindFilter })
const kinds = computed(() => [...new Set(warnings.value.map(w => w.kind))])
const filtered = computed(() => warnings.value.filter(w => !kindFilter.value || w.kind === kindFilter.value))

const kpis = computed(() => ({
  total: warnings.value.length,
  high: warnings.value.filter(w => w.level === '高').length,
  mid: warnings.value.filter(w => w.level === '中').length,
  kinds: kinds.value.length
}))

function levelType(l) {
  return l === '高' ? 'danger' : (l === '中' ? 'warning' : 'info')
}

/* ---------- 隔离待处置：处置 ---------- */

/* ---------- 超期未隔离：直接隔离（2026-10-27） ---------- */
const route = useRoute(), router = useRouter()
const isolateOpen = computed(() => route.query.detail === 'drug-isolate')
const editorProjectNo = computed(() => disposeAccess.value ? workspaceProjectNo.value : (props.retainedProjectNo || workspaceProjectNo.value))
const isolateBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const disposeOpen = computed(() => route.query.detail === 'drug-isolate-dispose')
const disposeBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const disposeAccess = computed(() => (defaultRolePermissionKeys[role.value] || []).includes('drug.isolate.edit') && props.projectValid && hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value) && keepItem(role.value, 'drug', { key: 'warning' }))
const disposeContext = shallowRef(null)
let operationIdentity = ''
watch([isolateOpen, disposeOpen, () => route.fullPath, disposeAccess, isolateBatch, disposeBatch], ([isolate, dispose, path, allowed]) => {
  if (!isolate && !dispose) { operationIdentity = ''; disposeContext.value = null; return }
  if (operationIdentity && operationIdentity !== path) { operationIdentity = ''; disposeContext.value = null }
  const batch = isolate ? isolateBatch.value : disposeBatch.value
  if (!operationIdentity && allowed && batch) {
    operationIdentity = path
    disposeContext.value = { role: role.value, projectNo: workspaceProjectNo.value, batch, snapshot: JSON.stringify(batch) }
  }
}, { immediate: true, flush: 'sync' })
const disposeAllowed = computed(() => {
  const batch = isolateOpen.value ? isolateBatch.value : disposeBatch.value
  return !!disposeContext.value && disposeAccess.value && role.value === disposeContext.value.role && workspaceProjectNo.value === disposeContext.value.projectNo && batch === disposeContext.value.batch && JSON.stringify(batch) === disposeContext.value.snapshot
})
function closeIsolate() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

function openIsolate(w) {
  if (!disposeAccess.value || !w.row || inventoryBatchForScope(drugInventoryRows, workspaceProjectNo.value, w.row.id) !== w.row) return ElMessage.warning('药品批次不存在、编号不唯一或当前角色无权访问')
  router.push({ query: { ...route.query, detail: 'drug-isolate', record: String(w.row.id) } })
}

/** 隔离后：可用量转入隔离量，预警随之从「超期未隔离」变成「超期 / 隔离待处置」 */
function handleIsolateSave(payload, done) {
  const batch = inventoryBatchForScope(drugInventoryRows, workspaceProjectNo.value, payload.batchId)
  if (!isolateOpen.value || !disposeAllowed.value || !batch) return ElMessage.warning('项目、角色或批次已变化，请恢复原上下文')
  const error = validateStockRemoval(batch, payload)
  if (error) return ElMessage.warning(error)
  const qty = Number(payload.qty)
  const codes = applyIsolate(batch, payload, new Date().toISOString().slice(0, 16).replace('T', ' '))
  batch.statuses = [...new Set([...(batch.statuses || []), '已隔离'])]
  batch.logs = batch.logs || []
  batch.logs.push({
    type: '隔离',
    time: new Date().toISOString().slice(0, 16).replace('T', ' '),
    qty,
    operator: '药品管理员',
    remark: `预警页直接隔离：${payload.reason || '超期未隔离'}${payload.location ? ` · ${payload.location}` : ''}`,
    codes: codes.length ? codes : undefined
  })
  done?.(true)
  closeIsolate()
  refreshTick.value += 1
  ElMessage.success(`已隔离 ${qty} 瓶/支（${payload.reason || '超期未隔离'}），该批次已不可发放`)
}
function openDispose(w) {
  if (!disposeAccess.value || !w.row || inventoryBatchForScope(drugInventoryRows, workspaceProjectNo.value, w.row.id) !== w.row) return ElMessage.warning('药品批次不存在、编号不唯一或当前角色无权访问')
  router.push({ query: { ...route.query, detail: 'drug-isolate-dispose', record: String(w.row.id) } })
}

function onDispose(payload, done) {
  const b = disposeBatch.value
  if (!disposeAllowed.value || !b) return ElMessage.warning('项目、角色或批次已变化，请重新打开')
  // 处置逻辑与「药品隔离」页共用（composables/useDrugDisposal）
  const res = disposeIsolatedDrug(b, payload)
  if (!res) return ElMessage.warning('隔离数量、编码或处置信息已变化，请重新核对')
  refreshTick.value++
  done?.(true)
  closeIsolate()
  ElMessage.success(`已处置 ${res.qty} 瓶/支（${payload.type}）`)
}
</script>

<template>
  <PageFrame v-show="!isolateOpen && !disposeOpen" class="drug-warn-view">
    <PageHeader title="药品预警与隔离" />
    <div class="dw-kpis">
      <div class="dw-kpi warn"><span>预警总数</span><b>{{ kpis.total }}<em>条</em></b></div>
      <div class="dw-kpi danger"><span>高风险</span><b>{{ kpis.high }}<em>条</em></b></div>
      <div class="dw-kpi"><span>中风险</span><b>{{ kpis.mid }}<em>条</em></b></div>
      <div class="dw-kpi"><span>预警类型</span><b>{{ kpis.kinds }}<em>类</em></b></div>
    </div>

    <div class="dw-card">
      <div class="dw-toolbar">
        <el-icon class="dw-ic"><Warning /></el-icon>
        <strong>药品预警清单</strong>
        <span class="dw-desc">由库存批次实时派生：超期 / 近效期（按各批次预警天数）/ 低于库存下限 / 隔离待处置</span>
        <div class="dw-spacer"></div>
        <el-select v-model="kindFilter" clearable placeholder="预警类型" style="width: 150px">
          <el-option v-for="k in kinds" :key="k" :label="k" :value="k" />
        </el-select>
      </div>

      <TableScrollRegion label="药品预警">
      <el-table data-ctms-table-id="e8dcc524-1" :data="filtered" border stripe size="small" class="project-display-table" empty-text="暂无预警" max-height="max(240px, calc(100vh - 320px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column label="级别" width="80" align="center" fixed="left">
          <template #default="scope"><el-tag :type="levelType(scope.row.level)" effect="plain" size="small">{{ scope.row.level }}</el-tag></template>
        </el-table-column>
        <el-table-column label="药品" width="150" fixed="left">
          <template #default="scope">{{ scope.row.row.drug }} {{ scope.row.row.spec }}</template>
        </el-table-column>
        <el-table-column label="批号" width="115" fixed="left">
          <template #default="scope">{{ scope.row.row.batch }}</template>
        </el-table-column>
        <el-table-column label="类型" width="120" align="center">
          <template #default="scope"><el-tag effect="plain" size="small" type="info">{{ scope.row.kind }}</el-tag></template>
        </el-table-column>
        <el-table-column label="所属项目" min-width="150" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.row.projectName }}</template>
        </el-table-column>
        <el-table-column label="库存位置" width="125">
          <template #default="scope">{{ scope.row.row.location }}</template>
        </el-table-column>
        <el-table-column prop="detail" label="预警详情" min-width="240" show-overflow-tooltip />
        <el-table-column prop="advice" label="处理建议" width="260" fixed="right" show-overflow-tooltip />
        <el-table-column label="操作" width="90" fixed="right" align="center">
          <template #default="scope">
            <el-button type="primary" text v-if="disposeAccess && scope.row.kind === '隔离待处置'"   @click="openDispose(scope.row)">处置</el-button>
            <el-button type="primary" text v-else-if="disposeAccess && scope.row.kind === '超期未隔离'"   @click="openIsolate(scope.row)">隔离</el-button>
            <span v-else class="dw-dash">—</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="dw-note">
        <el-icon><CircleCheck /></el-icon>
        <span>依据 GCP 2020 第四十六条：试验用药品的供应、储存应保证质量；发现过期、破损或其他质量问题时应<b>立即隔离并记录</b>，不得用于试验参与者。</span>
      </div>
    </div>

  </PageFrame>
  <DrugIsolateDialog v-if="isolateOpen && disposeContext" :key="route.fullPath" :model-value="true" :available="disposeAllowed" :drug="disposeContext.batch" :project-no="editorProjectNo" @update:model-value="closeIsolate" @save="handleIsolateSave" />
  <PageFrame kind="workspace" v-else-if="isolateOpen" class="drug-operation-page">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIsolate">返回预警</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
  <DrugIsolateDisposeDialog v-if="disposeOpen && disposeContext" :key="route.fullPath" :model-value="true" :available="disposeAllowed" :drug="disposeContext.batch" :project-no="editorProjectNo" @update:model-value="closeIsolate" @save="onDispose" />
  <PageFrame kind="workspace" v-else-if="disposeOpen" class="drug-operation-page">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIsolate">返回预警</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
</template>

<style scoped>
.drug-warn-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.dw-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.dw-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.dw-kpi.warn b { color: var(--ctms-warning); }
.dw-kpi.danger b { color: var(--ctms-danger); }
.dw-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dw-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.dw-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }

.dw-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.dw-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; flex-wrap: wrap; }
.dw-toolbar strong { font-size: 13px; color: #24242d; }
.dw-ic { color: #d69e00; font-size: 16px; }
.dw-desc { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.dw-spacer { flex: 1; }
.dw-note { display: flex; gap: 8px; padding: 10px 13px; background: #f7f7f8; font-size: var(--ctms-fs-aux); color: #50505b; line-height: var(--ctms-lh-aux); }
.dw-note .el-icon { color: var(--el-color-success); margin-top: 2px; flex: 0 0 auto; }
.dw-dash { color: var(--ctms-text-4); }

@media (max-width: 1280px) { .dw-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .dw-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
