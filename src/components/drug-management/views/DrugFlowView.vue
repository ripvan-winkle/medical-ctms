<script setup>
import PageBackButton from '../../common/PageBackButton.vue'
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import { useFilterDraft } from '../../../composables/useFilterDraft.js'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, ref, reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { inventoryForScope, inventoryBatchForScope } from '../../../utils/drugScope.js'
import { validateDrugDispense, validateStockRemoval } from '../../../utils/drugDispenseValidation.js'
import { drugDispenseRemark, drugRecoveryRemark } from '../../../utils/drugLogDisplay.js'
import { validateDrugRecovery } from '../../../utils/drugRecoveryValidation.js'
import { validateDrugDeliveryIdentity, applyDrugDeliveryReview } from '../../../utils/drugDeliveryReview.js'
import { nowText } from '../../../utils/datetime.js'
import { downloadCsv } from '../../../utils/csvExport.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, Download } from '@element-plus/icons-vue'
import { drugInventoryRows, drugReturnRows, drugDeliveryRows, DRUG_FLOW_TYPES, applyDispense, applyRecover, applyReturn, applyIsolate } from '../../../data/drugManagement.js'
import { logDrugAudit } from '../../../data/drugAudit.js'
import { disposeIsolatedDrug } from '../../../composables/useDrugDisposal.js'
import { useWorkspaceProject } from '../../../composables/useWorkspaceProject.js'
import { projectRows } from '../../../data/projectManagement.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
import DrugReceiveDialog from '../dialogs/DrugReceiveDialog.vue'
import DrugIssueDialog from '../dialogs/DrugIssueDialog.vue'
import DrugRecoverDialog from '../dialogs/DrugRecoverDialog.vue'
import DrugReturnDialog from '../dialogs/DrugReturnDialog.vue'
import DrugIsolateDialog from '../dialogs/DrugIsolateDialog.vue'
import DrugIsolateDisposeDialog from '../dialogs/DrugIsolateDisposeDialog.vue'

const props = defineProps({
  /** receive | dispense | recover | return | isolate */
  flowKey: { type: String, default: 'receive' },
  /** 限定项目（项目内药品管理传当前项目；全院药品管理不传 = 跨项目） */
  projectNo: { type: String, default: '' },
  projectValid: { type: Boolean, default: true },
  retainedProjectNo: { type: String, default: '' }
})

const { currentProject } = useWorkspaceProject()
const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()

/**
 * 生效的项目范围
 * · 项目内药品管理：显式 prop 或工作区当前项目 ⇒ 只看本项目
 * · 全院药品管理（项目外）：两者都为空 ⇒ 跨项目
 */
const scopeNo = computed(() => props.projectNo || currentProject.value?.projectNo || '')
const projectScope = computed(() => route.params.projectId || props.projectNo ? scopeNo.value : null)
const editorProjectNo = computed(() => !props.projectValid && route.params.projectId ? props.retainedProjectNo : projectScope.value)
const receiveOpen = computed(() => props.flowKey === 'receive' && route.query.detail === 'drug-receive-create')
const issueOpen = computed(() => props.flowKey === 'dispense' && route.query.detail === 'drug-issue')
const issueBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const operationComponents = { recover: DrugRecoverDialog, return: DrugReturnDialog, isolate: DrugIsolateDialog }
const operationOpen = computed(() => !!operationComponents[props.flowKey] && route.query.detail === `drug-${props.flowKey}`)
const operationBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const disposeOpen = computed(() => props.flowKey === 'isolate' && route.query.detail === 'drug-isolate-dispose')
const disposeBatch = computed(() => inventoryBatchForScope(drugInventoryRows, editorProjectNo.value, route.query.record))
const canEditFlow = computed(() => (defaultRolePermissionKeys[role.value] || []).includes(`drug.${props.flowKey}.edit`))
// 登记和审核均遵循药品接收页面的编辑权限。
const canCreateDelivery = canEditFlow
const receiveForm = ref(null)
const receiveContext = ref(null)
const receiveAccess = computed(() => canCreateDelivery.value && props.projectValid && (projectScope.value === null || (!!projectScope.value && projectRows.filter(p => p.projectNo === projectScope.value).length === 1 && keepItem(role.value, 'drug', { key: 'receive' }))))
watch([receiveOpen, receiveAccess], ([open, allowed]) => {
  if (!open) receiveContext.value = null
  else if (!receiveContext.value && allowed) receiveContext.value = { projectNo: projectScope.value, role: role.value }
}, { immediate: true, flush: 'sync' })
const canReceive = computed(() => !!receiveContext.value && receiveAccess.value && receiveContext.value.projectNo === projectScope.value && receiveContext.value.role === role.value)
const canReviewDelivery = computed(() => canEditFlow.value && props.projectValid && (projectScope.value === null || (!!projectScope.value && projectRows.filter(p => p.projectNo === projectScope.value).length === 1)))
const operationContext = ref(null)
let operationIdentity = ''
watch([issueOpen, operationOpen, disposeOpen, () => route.fullPath, canEditFlow, projectScope, () => props.projectValid, issueBatch, operationBatch, disposeBatch], ([issue, operation, dispose, path, allowed, scope]) => {
  if (!issue && !operation && !dispose) { operationIdentity = ''; operationContext.value = null; return }
  if (operationIdentity && operationIdentity !== path) { operationIdentity = ''; operationContext.value = null }
  const batch = issue ? issueBatch.value : operation ? operationBatch.value : disposeBatch.value
  if (!operationIdentity && allowed && props.projectValid && batch) { operationIdentity = path; operationContext.value = { role: role.value, scope, batch } }
}, { immediate: true, flush: 'sync' })
const operationAllowed = computed(() => {
  const batch = issueOpen.value ? issueBatch.value : operationOpen.value ? operationBatch.value : disposeBatch.value
  return !!operationContext.value && canEditFlow.value && props.projectValid && operationContext.value.role === role.value && operationContext.value.scope === projectScope.value && batch === operationContext.value.batch
})
function closeReceive() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }
function closeIssue() { const { detail, record, tab, mode, ...query } = route.query; router.replace({ query }) }

/** 接收弹窗用的项目对象（项目内直接带上；全院不传 ⇒ 弹窗里自己选） */
const scopedProject = computed(() => {
  if (!scopeNo.value) return currentProject.value
  const p = projectRows.find(x => x.projectNo === scopeNo.value)
  if (p) return { projectNo: p.projectNo, projectName: p.name, shortName: p.shortName || p.name, name: p.name }
  return currentProject.value
})

const config = computed(() => DRUG_FLOW_TYPES.find(t => t.key === props.flowKey) || DRUG_FLOW_TYPES[0])

const keyword = ref('')
const projectFilter = ref('')
useRoleListState(role, computed(() => JSON.stringify([currentAccount, projectScope.value, 'drug-flow', props.flowKey])), { keyword, projectFilter })
/** drugInventoryRows 是普通数组，push / unshift 后不会自动触发 computed —— 用 tick 强制重算 */
const refreshTick = ref(0)

/**
 * 可选批次（登记时指定要操作的批次）
 *
 * 🔴 退回 / 发放只应选**还有可用库存**的批次 —— 可用 0 的批次退不了、也发不了；
 *    回收 / 隔离是按批次操作，不按可用库存过滤。
 * 选项按「入库状态」分组、并标出可用数量，操作员一眼能看出为什么能选/不能选。
 */
const batchPool = computed(() => {
  const all = inventoryForScope(drugInventoryRows, projectScope.value)
  if (props.flowKey === 'dispense' || props.flowKey === 'return') {
    return all.filter(r => (r.availableQty || 0) > 0)
  }
  return all
})

const batchGroups = computed(() => {
  const map = new Map()
  batchPool.value.forEach(r => {
    const status = (r.statuses && r.statuses.length ? r.statuses : ['正常']).join(' / ')
    if (!map.has(status)) map.set(status, [])
    map.get(status).push({
      id: r.id,
      label: `${r.drug} ${r.spec} / ${r.batch} · 可用 ${r.availableQty}`,
      row: r
    })
  })
  return [...map.entries()].map(([status, items]) => ({ status, items }))
})

const selectedBatchId = ref(batchPool.value[0]?.id ?? null)
/** 上下文变化时重新选择批次，避免沿用其他角色或项目的操作目标。 */
watch([role, projectScope, () => props.flowKey], () => {
  selectedBatchId.value = batchPool.value[0]?.id ?? null
}, { flush: 'sync' })
const selectedBatch = computed(() => inventoryBatchForScope(drugInventoryRows, projectScope.value, selectedBatchId.value))
watch(batchPool, rows => { if (!rows.some(row => row.id === selectedBatchId.value)) selectedBatchId.value = rows[0]?.id ?? null }, { immediate: true })

/** 退回走独立数据源，其余从各批次的 logs 派生；有项目范围时只保留本项目 */
const rows = computed(() => {
  refreshTick.value
  let list
  if (props.flowKey === 'return') {
    list = drugReturnRows
  } else {
    list = drugInventoryRows.flatMap(r => (r.logs || [])
      .filter(l => l.type === config.value.logType)
      .map((l, i) => ({
        id: `${r.batch}-${config.value.logType}-${i}`,
        batch: r.batch,
        drug: r.drug,
        spec: r.spec,
        projectNo: r.projectNo,
        projectName: r.projectName,
        type: l.type,
        qty: l.qty,
        time: l.time,
        operator: l.operator,
        receiver: l.receiver || '',
        remark: l.remark,
        codes: l.codes,
        location: r.location
      })))
  }
  if (projectScope.value !== null) list = list.filter(r => r.projectNo === projectScope.value)
  return list
})

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  return rows.value.filter(r => {
    if (projectFilter.value && r.projectNo !== projectFilter.value) return false
    if (k && ![r.batch, r.drug, r.spec, r.remark, r.reason, r.referenceNo, r.operator, r.projectName].some(v => String(v || '').toLowerCase().includes(k))) return false
    return true
  })
})
function exportFlow() {
  if (!filtered.value.length) return ElMessage.warning('当前筛选范围没有流转记录')
  downloadCsv(`${config.value.title}记录.csv`, ['时间', '药品', '规格', '批号', '项目编号', '所属项目', '数量', '药品编号', '操作人', '收货方', '库存位置', '记录编号', '说明', '处理方式', '状态'], filtered.value.map(r => [r.time, r.drug, r.spec, r.batch, r.projectNo, r.projectName, r.qty, Array.isArray(r.codes) ? r.codes.join('、') : '', r.operator, r.receiver, r.location, r.referenceNo || '', r.remark || r.reason, r.type, r.status]))
  ElMessage.success(`已导出 ${filtered.value.length} 条流转记录`)
}

const projects = computed(() => [...new Set(rows.value.map(r => r.projectNo))].filter(Boolean))

const kpis = computed(() => {
  const list = rows.value
  return {
    count: list.length,
    qty: list.reduce((s, r) => s + (Number(r.qty) || 0), 0),
    batches: new Set(list.map(r => r.batch)).size,
    last: list.length ? list.map(r => r.time).sort().slice(-1)[0] : '—'
  }
})

const dialogTitle = computed(() => config.value.title)

function openDialog() {
  if (props.flowKey !== 'receive' && !canEditFlow.value) return ElMessage.warning('当前角色无权登记药品流转')
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  if (props.flowKey === 'receive') {
    if (!receiveAccess.value) return ElMessage.warning('当前项目或角色无权登记递送单')
    router.push({ query: { ...route.query, detail: 'drug-receive-create' } })
    return
  }
  if (!selectedBatch.value) {
    ElMessage.warning(props.flowKey === 'return' ? '请先选择要退回的批次' : '请先在工具栏选择要操作的批次')
    return
  }
  const detail = props.flowKey === 'dispense' ? 'drug-issue' : `drug-${props.flowKey}`
  router.push({ query: { ...route.query, detail, record: String(selectedBatch.value.id) } })
}

function onSave(payload, done) {
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  const b = inventoryBatchForScope(drugInventoryRows, projectScope.value, payload.batchId)
  const time = nowText()
  /**
   * 接收（入库）：登记的「药品递送单」先进入待审核，不立即入库。
   * 机构药物管理员在下方「药品递送单」面板审核通过后，才写入库存（见 approveDelivery）。
   */
  if (props.flowKey === 'receive') {
    if (!receiveOpen.value || !canReceive.value || projectRows.filter(p => p.projectNo === payload.projectNo).length !== 1) return ElMessage.warning('项目或角色已变化，请重新打开递送单')
    if (projectScope.value !== null && (!projectScope.value || payload.projectNo !== projectScope.value)) return ElMessage.warning('项目上下文无效，无法保存递送单')
    let id = Date.now()
    while (drugDeliveryRows.some(row => row.id === `DL-${id}`)) id++
    drugDeliveryRows.unshift({
      id: `DL-${id}`,
      deliveryNo: payload.deliveryNo,
      projectNo: payload.projectNo,
      projectName: payload.projectName,
      carrier: payload.carrier,
      tempRecord: payload.tempRecord,
      eta: payload.eta,
      deliverer: payload.deliverer,
      createdAt: time,
      status: '待审核',
      reviewer: '', reviewTime: '', reviewRemark: '',
      items: payload.items
    })
    logDrugAudit({
      projectNo: payload.projectNo,
      action: '药品递送单提交',
      target: `${payload.deliveryNo} / ${payload.items.length} 个批号`,
      detail: `登记递送人 ${payload.deliverer} 的药品递送（承运 ${payload.carrier}，运输温度 ${payload.tempRecord}），待机构药物管理员审核入库`,
      operator: currentAccount,
      role: role.value
    })
    refreshTick.value++
    receiveForm.value?.markSaved()
    closeReceive()
    ElMessage.success('已提交，待机构药物管理员审核入库')
    return
  }
  if (!operationAllowed.value || !(issueOpen.value || operationOpen.value)) return ElMessage.warning('项目或角色已变化，请恢复原上下文')
  if (!b) return ElMessage.warning('药品批次不属于当前范围或已不存在')
  if (props.flowKey === 'dispense') {
    const error = validateDrugDispense(b, payload)
    if (error) return ElMessage.warning(error)
  }
  if (['return', 'isolate'].includes(props.flowKey)) {
    const error = validateStockRemoval(b, payload)
    if (error) return ElMessage.warning(error)
  }
  if (props.flowKey === 'recover') {
    const error = validateDrugRecovery(b, payload)
    if (error) return ElMessage.warning(error)
  }
  if (props.flowKey === 'return') {
    const codes = b ? applyReturn(b, payload, time) : []
    drugReturnRows.unshift({
      id: `RT-${Date.now()}`,
      batch: b?.batch || '—', drug: b?.drug || '—', spec: b?.spec || '—',
      projectNo: b?.projectNo || '—', projectName: b?.projectName || '—',
      type: payload.type, qty: payload.qty, referenceNo: payload.referenceNo || '—',
      reason: payload.reason, operator: '药品管理员', time, status: '已交接',
      codes: codes.length ? codes : undefined
    })
  } else if (props.flowKey === 'recover') {
    // 回收：剩余药品回到可用（编码从「已发放」转回「在库」）；空包装不涉及编码
    // 数量同步由 applyRecover 统一处理（recoveredQty / availableQty），此处只登记日志
    const codes = b ? applyRecover(b, payload, time) : []
    const qty = (payload.drugQty || 0) + (payload.emptyQty || 0)
    if (b) {
      b.logs = b.logs || []
      b.logs.push({
        type: '回收', time, qty, operator: '药品管理员',
        remark: drugRecoveryRemark(payload, codes),
        codes: codes.length ? codes : undefined
      })
    }
  } else if (props.flowKey === 'isolate') {
    // 隔离：逐条关联药品编号（若有编码）；数量同步由 applyIsolate 统一处理
    const codes = b ? applyIsolate(b, payload, time) : []
    const codeLabel = codes.length ? ` · 编码 ${codes.join('、')}` : ''
    if (b) {
      b.statuses = [...new Set([...(b.statuses || []), '已隔离'])]
      b.logs = b.logs || []
      b.logs.push({
        type: '隔离', time, qty: payload.qty, operator: '药品管理员',
        remark: `${payload.tag} / ${payload.reason} / 位置：${payload.location || '—'}${codeLabel}`,
        codes: codes.length ? codes : undefined
      })
    }
  } else if (b) {
    // 发放：扣减可用库存并（若有编码）将指定药品编号标记为「已发放」
    const codes = applyDispense(b, payload, time)
    b.logs = b.logs || []
    b.logs.push({
      type: config.value.logType,
      time,
      qty: codes.length || payload.qty || payload.drugQty || 0,
      operator: '药品管理员',
      remark: drugDispenseRemark(payload, codes),
      codes: codes.length ? codes : undefined
    })
  }
  refreshTick.value++
  done?.(true)
  if (props.flowKey === 'dispense' || operationOpen.value) closeIssue()
  ElMessage.success(`${dialogTitle.value}已登记`)
}

/* ---------- 隔离处置（作用在批次**当前**隔离量上，不是某条日志的 qty） ---------- */
/** 该日志所属批次的当前隔离量（日志是历史，批次才是现状） */
function batchForLog(row) {
  const matches = inventoryForScope(drugInventoryRows, projectScope.value).filter(r => r.batch === row.batch && r.projectNo === row.projectNo && r.drug === row.drug && r.spec === row.spec)
  return matches.length === 1 && inventoryBatchForScope(drugInventoryRows, projectScope.value, matches[0].id) === matches[0] ? matches[0] : null
}
function currentIsolated(row) {
  const b = batchForLog(row)
  return b ? (b.isolatedQty || 0) : 0
}

function openDispose(row) {
  if (!canEditFlow.value) return ElMessage.warning('当前角色无权处置隔离药品')
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  const b = batchForLog(row)
  if (!b || (b.isolatedQty || 0) <= 0) {
    ElMessage.warning('该批次当前没有待处置的隔离量')
    return
  }
  router.push({ query: { ...route.query, detail: 'drug-isolate-dispose', record: String(b.id) } })
}

function onDispose(payload, done) {
  if (!disposeOpen.value || !operationAllowed.value) return ElMessage.warning('项目或角色已变化，请恢复原上下文')
  if (!props.projectValid) return ElMessage.warning('项目上下文无效，无法操作药品')
  const b = disposeBatch.value
  if (!b) return ElMessage.warning('药品批次不存在或不属于当前范围')
  const res = disposeIsolatedDrug(b, payload)
  if (!res) return ElMessage.warning('隔离数量、编码或处置信息已变化，请重新核对')
  refreshTick.value++
  done?.(true)
  closeIssue()
  ElMessage.success(`已处置 ${res.qty} 瓶/支（${payload.type}）`)
}

/* ---------- 药品递送单（入库前置：登记递送单 → 有权限的人员审核） ---------- */
const deliveries = computed(() => {
  let list = drugDeliveryRows
  if (projectScope.value !== null) list = list.filter(d => d.projectNo === projectScope.value)
  return [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
})
const pendingCount = computed(() => deliveries.value.filter(d => d.status === '待审核').length)

/** 递送单区整体收起 / 展开 */
const deliveriesCollapsed = ref(false)
/** 单张递送单明细展开状态（待审核默认展开） */
const expandedMap = reactive({})
function isExpanded(d) {
  return expandedMap[d.id] !== undefined ? expandedMap[d.id] : d.status === '待审核'
}
function toggleExpand(d) {
  expandedMap[d.id] = !isExpanded(d)
}

/** 机构药物管理员审核通过：逐条明细写入/累加库存，登记接收日志与审计，随货附件登记为批次报告 */
function approveDelivery(d) {
  const time = nowText()
  const review = applyDrugDeliveryReview(d, drugDeliveryRows, drugInventoryRows, projectScope.value, canReviewDelivery.value && projectRows.filter(p => p.projectNo === d.projectNo).length === 1, time)
  if (review.error) return ElMessage.warning(review.error)
  logDrugAudit({
    projectNo: d.projectNo, action: '药品接收',
    target: `${d.deliveryNo} / ${d.items.length} 个批号`,
    detail: `机构药物管理员审核通过并入库，合计 ${d.items.reduce((s, it) => s + Number(it.qty), 0)} 件；库存已同步更新`,
    operator: currentAccount, role: role.value
  })
  refreshTick.value++
  ElMessage.success('审核通过，药品已入库')
}

/** 退回递送单（资质不全 / 温控异常等），需填写原因 */
function rejectDelivery(d) {
  const scope = projectScope.value, openedRole = role.value, snapshot = JSON.stringify(d)
  const check = () => validateDrugDeliveryIdentity(d, drugDeliveryRows, projectScope.value, canReviewDelivery.value && projectRows.filter(p => p.projectNo === d.projectNo).length === 1)
  const initial = check()
  if (initial) return ElMessage.warning(initial)
  ElMessageBox.prompt('请填写退回原因（如资质不全、温控异常、包装破损等）', '退回递送单', {
    confirmButtonText: '确认退回', cancelButtonText: '取消', inputType: 'textarea',
    inputValidator: v => (v && v.trim()) || '退回原因不能为空'
  }).then(({ value }) => {
    if (scope !== projectScope.value || openedRole !== role.value || snapshot !== JSON.stringify(d) || check()) return ElMessage.warning('项目、角色或递送单已变化，请重新操作')
    d.status = '已退回'
    d.reviewer = '机构药物管理员'
    d.reviewTime = nowText()
    d.reviewRemark = value
    refreshTick.value++
    ElMessage.success('已退回该递送单')
  }).catch(() => {})
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, projectFilter })
</script>

<template>
  <PageFrame v-show="!receiveOpen && !issueOpen && !operationOpen && !disposeOpen" class="drug-flow-view">
    <PageHeader title="药品流转" />
    <!-- ① 药品递送单审核（仅接收页：登记递送单 → 审核入库） -->
    <section v-if="flowKey === 'receive'" class="df-section df-deliveries">
      <header class="df-section-head">
        <div class="df-sh-left">
          <span class="df-sh-index">①</span>
          <strong>药品递送单审核</strong>
          <span class="df-sh-sub">登记递送单 · 审核通过后方可入库</span>
        </div>
        <div class="df-sh-right">
          <el-badge :value="pendingCount" :hidden="!pendingCount" type="warning" />
          <el-button text size="small" @click="deliveriesCollapsed = !deliveriesCollapsed">
            {{ deliveriesCollapsed ? '展开' : '收起' }}
          </el-button>
        </div>
      </header>

      <div v-show="!deliveriesCollapsed" class="df-deliv-body">
        <el-empty v-if="!deliveries.length" description="暂无药品递送单，点击右上角「药品接收登记」发起" :image-size="64" />
        <div
          v-for="d in deliveries"
          :key="d.id"
          class="df-deliv-card"
          :class="d.status === '待审核' ? 'pending' : d.status === '已入库' ? 'done' : 'rejected'"
        >
          <div class="df-deliv-top">
            <div class="df-deliv-title">
              <span class="df-deliv-no">{{ d.deliveryNo }}</span>
              <el-tag size="small" :type="d.status === '待审核' ? 'warning' : d.status === '已入库' ? 'success' : 'info'">{{ d.status }}</el-tag>
            </div>
            <div class="df-deliv-ops">
              <template v-if="d.status === '待审核' && canReviewDelivery">
                <el-button type="success" size="small" @click="approveDelivery(d)">审核通过并入库</el-button>
                <el-button type="danger" size="small" plain @click="rejectDelivery(d)">退回</el-button>
              </template>
              <span v-else-if="d.status !== '待审核'" class="df-deliv-review">审核人：{{ d.reviewer }} · {{ d.reviewTime }}<template v-if="d.reviewRemark"> · 原因：{{ d.reviewRemark }}</template></span>
            </div>
          </div>

          <div class="df-deliv-meta">
            <span><i>项目</i>{{ d.projectName }}</span>
            <span><i>承运</i>{{ d.carrier }}</span>
            <span><i>运输温度</i>{{ d.tempRecord }}</span>
            <span><i>预计到货</i>{{ d.eta }}</span>
            <span><i>递送人</i>{{ d.deliverer }}</span>
            <span><i>提交时间</i>{{ d.createdAt }}</span>
          </div>

          <div class="df-deliv-detail">
            <div class="df-deliv-detail-head">
              <span>药品明细（{{ d.items.length }} 行）</span>
              <el-button text size="small" @click="toggleExpand(d)">{{ isExpanded(d) ? '收起明细' : '展开明细' }}</el-button>
            </div>
            <TableScrollRegion v-if="isExpanded(d)" :label="`递送单 ${d.deliveryNo} 药品明细`">
            <el-table data-ctms-table-id="1c17c5b4-1" :data-ctms-table-variant="String(d.id)" :data="d.items" border size="small" class="df-deliv-table">
              <el-table-column type="index" label="#" width="40" align="center" />
              <el-table-column prop="drug" label="药品" width="100" />
              <el-table-column prop="spec" label="规格" width="90" />
              <el-table-column prop="batch" label="批号" width="110" />
              <el-table-column prop="expireDate" label="有效期" width="110" align="center" />
              <el-table-column prop="unit" label="单位" width="64" align="center" />
              <el-table-column label="数量" width="96" align="right">
                <template #default="s">{{ s.row.qty }} {{ s.row.unit }}</template>
              </el-table-column>
              <el-table-column label="有编码" width="74" align="center">
                <template #default="s"><el-tag size="small" effect="plain" :type="s.row.hasCode ? 'primary' : 'info'">{{ s.row.hasCode ? '有' : '无' }}</el-tag></template>
              </el-table-column>
              <el-table-column label="随货附件" min-width="170" show-overflow-tooltip>
                <template #default="s">
                  <span v-if="!s.row.attachments || !s.row.attachments.length" class="df-dash">—</span>
                  <el-tag v-for="(a, ai) in (s.row.attachments || [])" :key="ai" size="small" effect="plain" class="df-att">{{ a.type }}</el-tag>
                </template>
              </el-table-column>
            </el-table>
            </TableScrollRegion>
          </div>
        </div>
      </div>
    </section>

    <!-- ② 接收 / 发放 / 回收 / 退回 / 隔离 记录 -->
    <section class="df-section">
      <header class="df-section-head">
        <div class="df-sh-left">
          <span class="df-sh-index" v-if="flowKey === 'receive'">②</span>
          <strong>{{ config.title }}</strong>
          <span class="df-sh-sub">{{ config.desc }}</span>
        </div>
      </header>

      <div class="df-kpis">
      <div class="df-kpi"><span>{{ config.title }}记录</span><b>{{ kpis.count }}<em>条</em></b></div>
      <div class="df-kpi"><span>累计数量</span><b>{{ kpis.qty }}<em>瓶/支</em></b></div>
      <div class="df-kpi"><span>涉及批次</span><b>{{ kpis.batches }}<em>个</em></b></div>
      <div class="df-kpi"><span>最近操作</span><b class="df-time">{{ kpis.last }}</b></div>
    </div>

    <div class="df-card">
      <div class="df-toolbar ctms-filter-strip">
        <div class="df-spacer"></div>
        <el-input v-model="tableFilterDraft.keyword" clearable :placeholder="flowKey === 'return' ? '批号 / 药品 / 记录编号 / 原因' : '批号 / 药品 / 备注'" :prefix-icon="Search" style="width: 190px" />
        <!-- 项目内已锁定当前项目 ⇒ 不再显示项目筛选；全院药品管理才显示 -->
        <el-select v-if="!scopeNo" v-model="tableFilterDraft.projectFilter" clearable placeholder="项目" style="width: 150px">
          <el-option v-for="p in projects" :key="p" :label="p" :value="p" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-select
          v-if="flowKey !== 'receive' && canEditFlow"
          v-model="selectedBatchId"
          :placeholder="flowKey === 'return' ? '选择退回批次' : '选择批次'"
          style="width: 290px"
        >
          <el-option-group v-for="g in batchGroups" :key="g.status" :label="g.status">
            <el-option v-for="b in g.items" :key="b.id" :label="b.label" :value="b.id" />
          </el-option-group>
        </el-select>
        <el-button v-if="flowKey === 'receive' ? canCreateDelivery : canEditFlow" type="primary" :icon="Plus" :disabled="flowKey !== 'receive' && !batchPool.length" @click="openDialog">{{ config.title }}登记</el-button>
        <el-button :icon="Download" @click="exportFlow">导出</el-button>
      </div>

      <TableScrollRegion label="药品流转记录">
      <el-table :key="flowKey" data-ctms-table-id="1c17c5b4-2" :data-ctms-table-variant="flowKey" :data="filtered" border stripe size="small" class="project-display-table" max-height="max(240px, calc(100vh - 320px))">
        <el-table-column type="index" label="序号" width="58" align="center" />
        <el-table-column prop="time" label="时间" width="160" />
        <el-table-column prop="drug" label="药品" width="110" fixed="left" />
        <el-table-column prop="batch" label="批号" width="120" fixed="left" />
        <el-table-column prop="projectName" label="所属项目" width="160" fixed="left" show-overflow-tooltip />
        <el-table-column prop="spec" label="规格" width="100" />
        <!-- 发放 / 回收 / 退回 / 隔离页：有编码药品逐条关联药品编号 -->
        <el-table-column v-if="['dispense','recover','return','isolate'].includes(flowKey)" label="药品编号" min-width="220" show-overflow-tooltip>
          <template #default="scope">
            <span v-if="scope.row.codes && scope.row.codes.length">{{ scope.row.codes.join('、') }}</span>
            <span v-else class="df-dash">无编码</span>
          </template>
        </el-table-column>
        <el-table-column prop="operator" label="操作人" width="120" />
        <el-table-column v-if="flowKey === 'receive'" label="收货方" width="130" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.receiver || '—' }}</template>
        </el-table-column>
        <el-table-column prop="location" label="库存位置" width="130" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.location || '—' }}</template>
        </el-table-column>
        <el-table-column v-if="flowKey === 'return'" prop="referenceNo" label="记录编号" min-width="150" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.referenceNo || '—' }}</template>
        </el-table-column>
        <el-table-column label="说明" min-width="260" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.remark || scope.row.reason || '—' }}</template>
        </el-table-column>
        <el-table-column label="数量" width="90" align="right" fixed="right">
          <template #default="scope">{{ scope.row.qty }} 瓶/支</template>
        </el-table-column>
        <!-- 隔离页：日志里的数量是「当时隔离了多少」，这里补一列「批次当前还剩多少」 -->
        <el-table-column v-if="flowKey === 'isolate'" label="当前隔离量" width="110" align="center" fixed="right">
          <template #default="scope">{{ currentIsolated(scope.row) }} 瓶/支</template>
        </el-table-column>
        <el-table-column v-if="flowKey === 'return'" label="处理方式" width="130" align="center" fixed="right">
          <template #default="scope">
            <el-tag size="small" effect="plain" :type="scope.row.type === '特殊药品销毁' ? 'danger' : 'warning'">{{ scope.row.type }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="flowKey === 'return'" label="状态" width="100" align="center" fixed="right">
          <template #default="scope">
            <el-tag size="small" effect="plain" :type="scope.row.status === '已交接' ? 'success' : (scope.row.status === '已销毁' ? 'info' : 'warning')">{{ scope.row.status }}</el-tag>
          </template>
        </el-table-column>
        <!-- 隔离页：当前仍有隔离量才可处置（日志是历史，处置落到批次现状） -->
        <el-table-column v-if="flowKey === 'isolate'" label="操作" width="90" fixed="right" align="center">
          <template #default="scope">
            <el-button type="primary" text v-if="currentIsolated(scope.row) > 0 && canEditFlow"   @click="openDispose(scope.row)">处置</el-button>
            <span v-else class="df-dash">{{ currentIsolated(scope.row) > 0 ? '待处置' : '已处置' }}</span>
          </template>
        </el-table-column>
      </el-table>
      </TableScrollRegion>

      <div class="df-note">
        <span v-if="flowKey === 'receive'">接收须核对：运输温度记录、药检报告（COA）、批号与随机编码、数量与包装完整性。</span>
        <span v-else-if="flowKey === 'dispense'">发放须关联随机号与访视计划；建议关联 HIS 处方号实现电子开药闭环。</span>
        <span v-else-if="flowKey === 'recover'">回收须核对试验参与者剩余药品与空包装数量，用于计算依从性。</span>
        <span v-else-if="flowKey === 'return'">依据 GCP 2020 第四十七条：退回与销毁应有记录，<b>销毁须经申办方书面同意</b>并留档。</span>
        <span v-else>隔离批次不得发放；须记录隔离原因与标签，等待申办方确认后处置。</span>
      </div>
    </div>
    </section>

    <!-- 登记弹窗 -->

    <!-- 隔离处置（与「药品预警」页共用同一弹窗与处置逻辑） -->
  </PageFrame>
  <DrugReceiveDialog v-if="receiveOpen && receiveContext" ref="receiveForm" :model-value="true" :project="scopedProject" :allowed="canReceive" @update:model-value="closeReceive" @save="onSave" />
  <PageFrame kind="workspace" v-else-if="receiveOpen" class="drug-receive-unavailable">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeReceive">返回药品接收</PageBackButton></template></PageHeader>
    <el-empty description="当前项目无法确认或当前角色无权登记递送单" />
  </PageFrame>
  <DrugIssueDialog v-if="issueOpen && operationContext" :key="String(route.query.record)" :model-value="true" :available="operationAllowed" :project-no="editorProjectNo" :drug="operationContext.batch" @update:model-value="closeIssue" @save="onSave" />
  <PageFrame kind="workspace" v-else-if="issueOpen" class="drug-receive-unavailable">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIssue">返回药品发放</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
  <component :is="operationComponents[flowKey]" v-if="operationOpen && operationContext" :key="route.fullPath" :model-value="true" :available="operationAllowed" :project-no="editorProjectNo" :drug="operationContext.batch" @update:model-value="closeIssue" @save="onSave" />
  <PageFrame kind="workspace" v-else-if="operationOpen" class="drug-receive-unavailable">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIssue">返回列表</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
  <DrugIsolateDisposeDialog v-if="disposeOpen && operationContext" :key="route.fullPath" :model-value="true" :available="operationAllowed" :project-no="editorProjectNo" :drug="operationContext.batch" @update:model-value="closeIssue" @save="onDispose" />
  <PageFrame kind="workspace" v-else-if="disposeOpen" class="drug-operation-page">
    <PageHeader title="操作不可用"><template #back><PageBackButton @click="closeIssue">返回列表</PageBackButton></template></PageHeader>
    <el-empty description="批次不存在、编号不唯一或不属于当前项目，或当前角色无权操作" />
  </PageFrame>
</template>

<style scoped>
.drug-flow-view { height: 100%; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.df-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; padding: 14px 16px 4px; }
.df-kpi { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px; }
.df-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.df-kpi b { display: block; margin-top: 6px; font-size: 22px; color: #24242d; }
.df-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 3px; font-weight: 400; }
.df-time { font-size: 14px !important; }

.df-card { background: #fff; border: none; border-top: 1px solid #eef0f2; border-radius: 0; overflow: hidden; }
.df-toolbar { display: flex; align-items: center; gap: 9px; padding: 10px 13px; border-bottom: 1px solid #e6e6e7; flex-wrap: wrap; }
.df-toolbar strong { font-size: 13px; color: #24242d; }
.df-desc { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.df-spacer { flex: 1; }
.df-note { padding: 10px 13px; background: #f7f7f8; font-size: var(--ctms-fs-aux); color: #50505b; line-height: var(--ctms-lh-aux); }
.df-dash { color: var(--ctms-text-4); }
.df-att { margin-right: 4px; }

/* 分区：① 递送单审核 / ② 接收记录 —— 用分区隔离两块内容，避免堆在一起 */
.df-section { background: #fff; border: 1px solid #e6e6e7; border-radius: 8px; overflow: hidden; flex-shrink: 0; }
.df-section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 16px; border-bottom: 1px solid #eef0f2; background: #fafbfc; }
.df-sh-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
.df-sh-index { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: #0066f2; color: #fff; font-size: 12px; font-weight: 600; flex-shrink: 0; }
.df-sh-left strong { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.df-sh-sub { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.df-sh-right { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }

.df-deliv-body { padding: 12px 16px; }
.df-deliv-card { border: 1px solid #e6e6e7; border-radius: 8px; margin-bottom: 12px; overflow: hidden; }
.df-deliv-card:last-child { margin-bottom: 0; }
.df-deliv-card.pending { border-color: #f0c97a; }
.df-deliv-card.done { border-color: #b7e0c2; }
.df-deliv-card.rejected { border-color: #e3c7c7; }
.df-deliv-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: #f7f8fa; border-bottom: 1px solid #eef0f2; flex-wrap: wrap; }
.df-deliv-title { display: flex; align-items: center; gap: 8px; }
.df-deliv-no { font-weight: 600; color: #24242d; font-size: 13px; }
.df-deliv-ops { display: flex; align-items: center; gap: 8px; }
.df-deliv-review { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.df-deliv-meta { display: flex; flex-wrap: wrap; gap: 6px 20px; padding: 10px 12px; background: #fff; border-bottom: 1px solid #f3f4f6; }
.df-deliv-meta span { font-size: 12px; color: #4a5568; }
.df-deliv-meta i { font-style: normal; color: #9aa3ad; margin-right: 5px; }
.df-deliv-detail-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; font-size: 12px; color: #6b7280; }
.df-deliv-table { border-radius: 0; }
.df-spacer { flex: 1; }

@media (max-width: 1280px) { .df-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .df-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
