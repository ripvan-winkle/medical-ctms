<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { computed, onMounted, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { nowText } from '../../utils/datetime.js'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Plus, Stamp, DocumentChecked, Document, UploadFilled, Delete } from '@element-plus/icons-vue'
import { getReviewStageChecklist } from '../../data/projectTypeConfig.js'
import DocumentPreviewDialog from '../common/DocumentPreviewDialog.vue'
import VersionHistoryDialog from './dialogs/VersionHistoryDialog.vue'
import { pushVersion, versionsOf } from '../../data/versioning.js'
import ApprovalFlowDiagram from './dialogs/ApprovalFlowDiagram.vue'
import { INTENTION_CONCLUSIONS, INTENTION_SOURCES } from '../../data/projectManagement.js'
import { getExecutableNodes, findDefinition } from '../../data/flowableStore.js'
import flowableApi from '../../api/flowableApi.js'
import { holdRoleSwitch } from '../../utils/roleSwitchLock.js'
import { approvalRoleLabel } from '../../utils/approvalRoleLabel.js'
import { flowableGroups } from '../../data/flowableWorkflow.js'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { currentAccount } from '../../data/platformManagement.js'

const props = defineProps({
  rows: { type: Array, default: () => [] },
  allowed: { type: Boolean, default: true },
  canEdit: { type: Boolean, default: true },
  canStartApplication: { type: Boolean, default: true }
})

const emit = defineEmits(['create', 'evaluate', 'start-application'])
const route = useRoute()
const router = useRouter()

const keyword = ref('')
const status = ref('')
const sourceFilter = ref('')
const statusOptions = ['待机构评估', '已通过', '补充资料', '不通过']

const filteredRows = computed(() => {
  const key = keyword.value.trim().toLowerCase()
  return props.rows.filter((item) => {
    const matchKeyword = !key || [
      item.id,
      item.projectName,
      item.sponsor,
      item.projectType,
      item.projectSubType,
      item.pi,
      item.department,
      item.contact
    ].some((value) => String(value || '').toLowerCase().includes(key))
    const matchStatus = !status.value || item.status === status.value
    const matchSource = !sourceFilter.value || item.source === sourceFilter.value
    return matchKeyword && matchStatus && matchSource
  })
})

const { currentPage, pageSize, pagedRows, total } = useListPagination(filteredRows)
const { role } = useRoleManagement()
useRoleListState(role, JSON.stringify([currentAccount, 'hospital', 'project', 'intention']), { keyword, status, sourceFilter, currentPage, pageSize }, total)

function statusType(value) {
  if (value === '已通过') return 'success'
  if (value === '待机构评估' || value === '补充资料') return 'warning'
  if (value === '不通过') return 'danger'
  return 'info'
}

/* ---------- 概览指标 ---------- */
const stats = computed(() => {
  const list = props.rows
  const passed = list.filter(r => r.status === '已通过').length
  const rejected = list.filter(r => r.status === '不通过').length
  const decided = passed + rejected
  return {
    total: list.length,
    evaluating: list.filter(r => r.status === '待机构评估').length,
    supplement: list.filter(r => r.status === '补充资料').length,
    passed,
    rejected,
    passRate: decided ? Math.round((passed / decided) * 100) : 0
  }
})

/* ---------- 材料评审：由 Flowable 引擎驱动 ---------- */
/**
 * 流程定义 CTMS_IntentEvaluation：
 *   申办方提交评审 → 机构办形式审查 → 专业科室评估 → 药物/器械管理员评估（并行）→ 机构办综合结论
 * 评估动作调用 POST /runtime/tasks/{id}?action=complete 推进流程
 */
const PROCESS_KEY = 'CTMS_IntentEvaluation'
const instanceMap = reactive({})   // 评审ID → 流程实例
const taskMap = reactive({})       // 评审ID → 当前任务
const historyMap = reactive({})    // 评审ID → 审批历史（HistoricTaskInstance）

/** 结论 → 引擎 outcome（terminate 表示结论性否定，流程直接结束） */
const conclusionToOutcome = { 已通过: 'approve', 补充资料: 'supplement', 不通过: 'terminate' }

/**
 * 本业务走的流程定义 —— 直接读「流程配置」维护的共享流程（data/flowableStore.js）。
 * 在流程配置里调整节点 / 部署新版本后，这里立即同步，二者不会再各说各话。
 */
const processDef = computed(() => findDefinition(PROCESS_KEY))

/** 该流程的用户任务节点（用于流程图） */
const flowNodes = computed(() => getExecutableNodes(PROCESS_KEY))

async function refreshInstance(intentionId) {
  const instance = instanceMap[intentionId]
  if (!instance) return
  const [insRes, taskRes, hisRes] = await Promise.all([
    flowableApi.listHistoricProcessInstances({}),
    flowableApi.listTasks({ processInstanceId: instance.id }),
    flowableApi.listHistoricTasks({ processInstanceId: instance.id })
  ])
  const fresh = insRes.data.find(i => i.id === instance.id)
  if (fresh) instanceMap[intentionId] = fresh
  taskMap[intentionId] = taskRes.data[0] || null
  historyMap[intentionId] = hisRes.data
}

/** 确保每条评审都有流程实例；已终态评审把流程走完，保证状态与引擎一致 */
async function ensureProcesses() {
  for (const row of props.rows) {
    if (instanceMap[row.id]) continue
    try {
      instanceMap[row.id] = await flowableApi.startProcess({
        processDefinitionKey: PROCESS_KEY,
        businessKey: row.id,
        businessName: row.projectName,
        variables: { initiator: row.contactName || '申办方', department: row.department }
      })
      await refreshInstance(row.id)

      if (row.status === '已通过' || row.status === '不通过') {
        const outcome = row.status === '已通过' ? 'approve' : 'terminate'
        let guard = 0
        while (instanceMap[row.id].state === 'RUNNING' && taskMap[row.id] && guard++ < 12) {
          await flowableApi.completeTask(taskMap[row.id].id, {
            outcome,
            comment: row.opinion || '',
            assignee: row.evaluator || '孙老师（机构办）'
          })
          await refreshInstance(row.id)
        }
      }
    } catch (e) {
      // 单条失败不影响其他评审
    }
  }
}
onMounted(ensureProcesses)
watch(() => props.rows.length, ensureProcesses)

/* ---------- 评审材料（材料评审阶段上传，立项后带入项目） ----------
 * 材料 = 该项目「资料清单」里勾了「材料评审阶段」的条目 ——
 * 不再有「材料类型」这一层，上传界面直接把该项目的应传文档列出来。
 * 清单在「资料清单模板」里按项目类型维护（含「是否必传」）。
 */
const materialVisible = computed(() => detailVisible.value && route.query.mode === 'materials')
const materialRow = computed(() => materialVisible.value ? activeRow.value : null)

/** 该项目应传的评审文档（按项目类型 / 子类型取清单） */
const reviewDocs = computed(() => {
  const r = materialRow.value
  if (!r) return []
  return getReviewStageChecklist(r.projectType || '药物临床试验', r.projectSubType || '')
})

function materialsOf(row) {
  return row?.materials || []
}
/** 某清单条目在该行是否已上传 */
function materialOfItem(row, key) {
  return materialsOf(row).find(m => m.key === key)
}
/** 还缺哪些必传文档 */
function missingRequired(row) {
  return getReviewStageChecklist(row?.projectType || '药物临床试验', row?.projectSubType || '')
    .filter(i => i.required && !materialOfItem(row, i.key))
}
/** 应传 / 已传 / 必传 统计 */
function reviewProgress(row) {
  const docs = getReviewStageChecklist(row?.projectType || '药物临床试验', row?.projectSubType || '')
  return {
    total: docs.length,
    done: docs.filter(i => materialOfItem(row, i.key)).length,
    required: docs.filter(i => i.required).length
  }
}

/* ---------- 材料版本历史 ---------- */
const materialVersionVisible = computed(() => detailVisible.value && route.query.mode === 'material-history')
const materialVersionRow = computed(() => {
  const key = route.query.fileTarget
  if (!materialVersionVisible.value || !activeRow.value || typeof key !== 'string' || !key) return null
  const matches = (activeRow.value.materials || []).filter(item => String(item.key) === key)
  return matches.length === 1 ? matches[0] : null
})
function openMaterialVersions(row) {
  if (!props.allowed || !activeRow.value || row?.key == null || String(row.key) === '' || (activeRow.value.materials || []).filter(item => String(item.key) === String(row.key)).length !== 1 || !(activeRow.value.materials || []).includes(row)) return ElMessage.warning('材料不存在或编号不唯一')
  const origin = evalVisible.value ? 'evaluate' : materialVisible.value ? 'materials' : 'detail'
  router.push({ query: { ...route.query, mode: 'material-history', tab: `history-${origin}`, fileTarget: String(row.key) } })
}
function closeMaterialVersions() {
  const { mode, tab, fileTarget, ...query } = route.query
  const origin = ['history-evaluate', 'history-materials'].includes(tab) ? tab.slice('history-'.length) : ''
  router.replace({ query: { ...query, ...(origin ? { mode: origin } : {}) } })
}
function validMaterialVersion(row) {
  return props.allowed && props.canEdit && !!activeRow.value && materialVersionRow.value === row && (activeRow.value.materials || []).filter(item => item.key === row?.key).length === 1 && (activeRow.value.materials || []).includes(row)
}

/* ---------- 上传材料的在线查看 ---------- */
const materialPreviewVisible = ref(false)
const materialPreviewRow = ref(null)
/** 打开材料预览（复用全站统一的文档预览弹窗） */
function openMaterialPreview(row) {
  materialPreviewRow.value = row
  materialPreviewVisible.value = true
}

function openMaterial(row) {
  if (!props.allowed || !props.canEdit || row !== activeRow.value) return
  router.push({ query: { ...route.query, mode: 'materials' } })
}
function closeMaterial() { const { mode, ...query } = route.query; router.replace({ query }) }

/** 字节数 → 可读大小 */
function sizeText(bytes) {
  const b = Number(bytes) || 0
  if (!b) return '—'
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

/**
 * 为某个清单条目上传文件
 * 同一文档再次上传 = 该文档的新版本（版本号递增，历史版本保留）
 */
function uploadForItem(item, uploadFile) {
  const row = materialRow.value
  if (!row || !props.allowed || !props.canEdit || !item || reviewDocs.value.filter(doc => doc.key === item.key).length !== 1 || reviewDocs.value.find(doc => doc.key === item.key) !== item || (row.materials || []).filter(m => m.key === item.key).length > 1) return ElMessage.warning('权限、评审记录或材料清单已变化，请重新打开')
  const raw = uploadFile?.raw || {}
  const fileName = uploadFile?.name || raw.name || ''
  if (!fileName) return
  if (!row.materials) row.materials = []
  const file = {
    fileName,
    size: sizeText(uploadFile?.size || raw.size),
    uploader: row.contactName || '申办方',
    note: ''
  }
  const exist = row.materials.find(m => m.key === item.key)
  if (exist) {
    const v = pushVersion(exist, file)
    ElMessage.success(`「${item.name}」已上传新版本 ${v}；历史版本可在「版本历史」中查看`)
    return
  }
  row.materials.push({
    key: item.key,
    category: item.category,
    name: item.name,
    required: item.required,
    versions: []
  })
  pushVersion(row.materials[row.materials.length - 1], file)
  ElMessage.success(`「${item.name}」已上传（V1.0）`)
}

async function removeMaterial(row, item) {
  if (!props.allowed || !props.canEdit || row !== activeRow.value || !item || row.materials?.filter(m => m.key === item.key).length !== 1) return ElMessage.warning('材料不存在或编号不唯一')
  const snapshot = JSON.stringify(item)
  try { await ElMessageBox.confirm(`确认移除「${item.name}」及其版本记录？`, '移除材料', { type: 'warning', confirmButtonText: '移除', cancelButtonText: '取消' }) } catch { return }
  if (!props.allowed || !props.canEdit || row !== activeRow.value || row.materials?.filter(m => m.key === item.key).length !== 1 || !row.materials.includes(item) || JSON.stringify(item) !== snapshot) return ElMessage.warning('权限、评审记录或材料已变化，请重新确认')
  row.materials.splice(row.materials.indexOf(item), 1)
  ElMessage.success('已移除该材料')
}

/** 是否可发起立项：评审通过 且 必备材料齐备 */
function canStartApplication(row) {
  return row?.status === '已通过' && missingRequired(row).length === 0
}

/** 不可发起立项的原因（按钮 tooltip） */
function startBlockReason(row) {
  if (row?.status !== '已通过') return '材料评审通过后方可发起立项'
  const miss = missingRequired(row)
  if (miss.length) return `需先补齐必备材料：${miss.map(item => item.name).join('、')}`
  return ''
}

/* ---------- 评审详情与评估 ---------- */
const detailVisible = computed(() => route.path === '/project' && route.query.view === 'intention' && route.query.detail === 'intention-review')
const evalVisible = computed(() => detailVisible.value && route.query.mode === 'evaluate')
const evalContextActive = computed(() => evalVisible.value || (materialVersionVisible.value && route.query.tab === 'history-evaluate'))
const activeRow = computed(() => {
  const record = String(route.query.record || '')
  const matches = detailVisible.value && props.allowed && record ? props.rows.filter(row => String(row.id) === record) : []
  return matches.length === 1 ? matches[0] : null
})
function openDetail(row) {
  if (row?.id == null) return
  const { mode, tab, ...query } = route.query
  router.push({ query: { ...query, detail: 'intention-review', record: String(row.id) } })
}
function closeDetail() {
  const { detail, record, mode, tab, fileTarget, ...query } = route.query
  router.replace({ query })
}
function closeEvaluate() {
  const { mode, ...query } = route.query
  router.replace({ query })
}

/** 流程图：由节点定义 + 实例当前节点 + 审批历史推导 */
const evalSteps = computed(() => {
  const row = activeRow.value
  if (!row) return []
  const instance = instanceMap[row.id]
  const his = historyMap[row.id] || []
  const doneKeys = new Set(his.map(h => h.taskDefinitionKey))
  const currentId = instance?.currentActivityId
  const curIdx = flowNodes.value.findIndex(n => n.id === currentId)

  return flowNodes.value.map((n, i) => {
    let status = 'pending'
    if (doneKeys.has(n.id)) status = 'passed'
    else if (n.id === currentId && instance?.state === 'RUNNING') status = 'current'
    else if (curIdx >= 0 && i < curIdx) status = 'passed'
    const h = his.find(x => x.taskDefinitionKey === n.id)
    return {
      id: n.id,
      name: n.name,
      status,
      role: approvalRoleLabel(n, flowableGroups),
      mode: n.multiInstance ? '并行会签' : (n.type === 'serviceTask' ? '系统' : '串行'),
      approver: h?.assignee || '',
      time: h?.endTime || '',
      opinion: h?.comment || ''
    }
  })
})

/* ---------- 评估弹窗 ---------- */
const evalRow = computed(() => evalContextActive.value ? activeRow.value : null)
const evalBaseline = ref('')
const evalForm = reactive({ conclusion: '已通过', opinion: '', evaluator: '孙老师（机构办）' })
const submitting = ref(false)

/** 当前待处理节点（第 N / M 个） */
const currentNode = computed(() => {
  const row = evalRow.value
  if (!row) return null
  const t = taskMap[row.id]
  if (!t) return null
  const idx = flowNodes.value.findIndex(n => n.id === t.taskDefinitionKey)
  return { ...t, index: idx >= 0 ? idx + 1 : 0, total: flowNodes.value.length }
})

/** 指定评审的当前节点（详情抽屉只读展示用） */
function currentNodeOf(row) {
  if (!row) return null
  const t = taskMap[row.id]
  if (!t) return null
  const idx = flowNodes.value.findIndex(n => n.id === t.taskDefinitionKey)
  return { ...t, index: idx >= 0 ? idx + 1 : 0, total: flowNodes.value.length }
}

/** 详情抽屉的进度文案 */
function progressTextOf(row) {
  const c = currentNodeOf(row)
  if (!instanceMap[row.id]) return '流程信息加载中或不可用'
  if (!c) return instanceMap[row.id].state === 'COMPLETED' ? '流程已结束' : '暂无可处理节点'
  return `第 ${c.index} / ${c.total} 个节点 · ${c.name}`
}

function openEvaluate(row) {
  if (!props.canEdit || row?.id == null) return
  router.push({ query: { ...route.query, detail: 'intention-review', record: String(row.id), mode: 'evaluate' } })
}
watch(() => [route.path, route.query.detail, route.query.record, route.query.mode], () => {
  materialPreviewVisible.value = false
  materialPreviewRow.value = null
}, { immediate: true })
let initializedEvalRecord = '', initializedEvalRow = null, initializedEvalRole = ''
watch([evalContextActive, () => route.query.record, () => props.allowed, () => props.canEdit], () => {
  if (!evalContextActive.value) { evalBaseline.value = ''; initializedEvalRecord = ''; initializedEvalRow = null; initializedEvalRole = ''; return }
  if (!evalRow.value || !props.canEdit) return
  const identity = String(route.query.record || '')
  if (initializedEvalRecord === identity) return
  initializedEvalRecord = identity
  const row = evalRow.value
  initializedEvalRow = row
  initializedEvalRole = role.value
  Object.assign(evalForm, { conclusion: row.status === '不通过' ? '不通过' : (row.status === '补充资料' ? '补充资料' : '已通过'), opinion: '', evaluator: row.evaluator || '孙老师（机构办）' })
  evalBaseline.value = JSON.stringify(evalForm)
}, { immediate: true })
const evalEditable = computed(() => props.allowed && props.canEdit && !!initializedEvalRow && initializedEvalRow === evalRow.value && initializedEvalRole === role.value)
watch(() => props.allowed, allowed => {
  if (allowed) return
  materialPreviewVisible.value = false
  materialPreviewRow.value = null
})
const evalDirty = computed(() => evalContextActive.value && !!evalBaseline.value && JSON.stringify(evalForm) !== evalBaseline.value)
const removeEvalGuard = router.beforeEach(async (to, from) => {
  const isEvalContext = route => route.path === '/project' && route.query.view === 'intention' && route.query.detail === 'intention-review' && (route.query.mode === 'evaluate' || (route.query.mode === 'material-history' && route.query.tab === 'history-evaluate'))
  if (!isEvalContext(from)) return true
  const leaving = !isEvalContext(to) || to.query.record !== from.query.record
  if (!leaving) return true
  if (submitting.value) { ElMessage.warning('评估正在提交，请稍候'); return false }
  if (!evalDirty.value) return true
  try {
    await ElMessageBox.confirm('评估意见尚未提交，离开后修改将丢失。', '确认离开', { closeOnHashChange: false, confirmButtonText: '离开', cancelButtonText: '继续评估', type: 'warning' })
    return true
  } catch { return false }
})
function warnEvalUnload(event) {
  if (!evalDirty.value && !submitting.value) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', warnEvalUnload))
onBeforeUnmount(() => { removeEvalGuard(); window.removeEventListener('beforeunload', warnEvalUnload) })

async function submitEvaluate() {
  const row = evalRow.value
  if (!row || submitting.value) return
  if (row !== initializedEvalRow) return ElMessage.warning('评审记录已变化，请重新打开后提交')
  if (!evalEditable.value) return ElMessage.warning('角色或权限已变化，无法提交评估')
  if (evalForm.conclusion !== '已通过' && !evalForm.opinion.trim()) return
  const task = taskMap[row.id]
  if (!task) {
    ElMessage.warning('该评审当前没有待处理节点（流程可能已结束）')
    return
  }
  submitting.value = true
  const releaseRoleSwitch = holdRoleSwitch()
  try {
    const outcome = conclusionToOutcome[evalForm.conclusion] || 'approve'
    await flowableApi.completeTask(task.id, {
      outcome,
      comment: evalForm.opinion,
      assignee: evalForm.evaluator
    })
    await refreshInstance(row.id)

    // 同步业务状态（与引擎实例状态保持一致）
    const inst = instanceMap[row.id]
    if (evalForm.conclusion === '不通过') row.status = '不通过'
    else if (evalForm.conclusion === '补充资料') row.status = '补充资料'
    else row.status = inst?.state === 'COMPLETED' ? '已通过' : '待机构评估'

    row.evaluator = evalForm.evaluator
    row.evaluatedAt = nowText()
    if (evalForm.opinion.trim()) row.opinion = evalForm.opinion.trim()

    evalBaseline.value = JSON.stringify(evalForm)
    submitting.value = false
    closeDetail()
    ElMessage.success(
      row.status === '已通过'
        ? '评估通过，流程已结束，可发起立项申请'
        : (row.status === '不通过'
            ? '已判定不通过，流程终止'
            : '已提交，流程已流转至下一节点')
    )
  } catch (e) {
    ElMessage.error('评估失败：' + e.message)
  } finally {
    submitting.value = false
    releaseRoleSwitch()
  }
}

const conclusionMeta = computed(() => INTENTION_CONCLUSIONS.find(c => c.value === evalForm.conclusion) || INTENTION_CONCLUSIONS[0])

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ keyword, status, sourceFilter })
</script>

<template>
  <PageFrame v-show="!detailVisible" class="project-table-wrap intention-table-wrap">
    <PageHeader title="材料评审" />
    <!-- 概览指标 -->
    <div class="intention-kpis">
      <el-card class="intention-kpi" shadow="never"><span>评审总数</span><b>{{ stats.total }}<em>项</em></b></el-card>
      <el-card class="intention-kpi warn" shadow="never"><span>待机构评估</span><b>{{ stats.evaluating }}<em>项</em></b></el-card>
      <el-card class="intention-kpi" shadow="never"><span>补充资料</span><b>{{ stats.supplement }}<em>项</em></b></el-card>
      <el-card class="intention-kpi ok" shadow="never"><span>评估通过</span><b>{{ stats.passed }}<em>项</em></b></el-card>
      <el-card class="intention-kpi danger" shadow="never"><span>不通过</span><b>{{ stats.rejected }}<em>项</em></b></el-card>
      <el-card class="intention-kpi" shadow="never"><span>评估通过率</span><b>{{ stats.passRate }}<em>%</em></b></el-card>
    </div>

    <div class="project-table-toolbar">
      <div class="project-table-toolbar-left">
        <strong>材料评审列表</strong>
        <span>共 {{ filteredRows.length }} 条</span>
      </div>

      <div class="project-table-toolbar-right ctms-filter-strip">
        <el-input
          v-model="tableFilterDraft.keyword"
          clearable
          placeholder="评审单号 / 项目名称 / 申办方 / PI"
          class="project-search-input"
          :prefix-icon="Search"
        />
        <el-select v-model="tableFilterDraft.status" clearable placeholder="评估状态" class="project-filter-select">
          <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
        </el-select>
        <el-select v-model="tableFilterDraft.sourceFilter" clearable placeholder="材料来源" class="project-filter-select">
          <el-option v-for="item in INTENTION_SOURCES" :key="item" :label="item" :value="item" />
        </el-select>
        <el-button type="primary" @click="confirmTableFilters">确定</el-button>
        <el-button v-if="canEdit" type="primary" :icon="Plus" @click="emit('create')">新建材料评审</el-button>
      </div>
    </div>

    <TableScrollRegion class="list-table-scroll" label="材料评审表格">
      <el-table data-ctms-table-id="f797c965-1"
        :data="pagedRows"
        border
        stripe
        height="100%"
        size="small"
        class="project-display-table"
      >
        <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
        <el-table-column prop="id" label="评审单号" width="145" fixed="left" />
        <el-table-column prop="projectName" label="拟开展项目" min-width="300" show-overflow-tooltip />
        <el-table-column prop="sponsor" label="申办方" min-width="170" show-overflow-tooltip />
        <el-table-column label="项目类型" width="210" show-overflow-tooltip>
          <template #default="scope">
            <div>{{ scope.row.projectType }}</div>
            <div class="project-type-subtext">{{ scope.row.projectSubType || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="来源" width="110" align="center">
          <template #default="scope">
            <el-tag size="small" effect="plain" type="info">{{ scope.row.source || '—' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="contact" label="联系人" width="160" show-overflow-tooltip />
        <el-table-column prop="pi" label="拟任 PI" width="95" />
        <el-table-column prop="department" label="专业科室" width="105" />
        <el-table-column label="计划入组" width="100" align="right">
          <template #default="scope">
            <span v-if="scope.row.plannedEnrollment">{{ scope.row.plannedEnrollment }} 例</span>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="submittedAt" label="提交时间" width="150" />
        <el-table-column label="评估人" width="150" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.evaluator || '—' }}</template>
        </el-table-column>
        <el-table-column prop="opinion" label="评估意见" min-width="220" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="110" fixed="right">
          <template #default="scope">
            <el-tag :type="statusType(scope.row.status)" effect="plain" size="small">
              {{ scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="scope">
            <el-button type="primary" text   size="small" @click="openDetail(scope.row)">材料与详情</el-button>
            <el-button type="primary" text v-if="canEdit"   size="small" @click="openEvaluate(scope.row)">评审</el-button>
            <el-tooltip v-if="props.canStartApplication"
              :disabled="canStartApplication(scope.row)"
              :content="startBlockReason(scope.row)"
              placement="top"
            >
              <span>
                <el-button type="primary" text


                  size="small"
                  :disabled="!canStartApplication(scope.row)"
                  @click="emit('start-application', scope.row)"
                >发起立项</el-button>
              </span>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </TableScrollRegion>

    <PaginationScrollRegion label="立项申请">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="filteredRows.length"
        layout="total, sizes, prev, pager, next, jumper"
        small
        background
      />
    </PaginationScrollRegion>

  </PageFrame>
  <PageFrame kind="workspace" v-if="detailVisible && !evalVisible && !materialVisible && !materialVersionVisible" class="intention-detail-page">
    <PageHeader :title="activeRow ? `材料评审详情 · ${activeRow.id}` : '材料评审详情'">
      <template #back><PageBackButton @click="closeDetail">返回材料评审列表</PageBackButton></template>
      <template #actions><el-button v-if="activeRow && canEdit" type="primary" @click="openEvaluate(activeRow)">进入评审</el-button></template>
    </PageHeader>
    <div v-if="activeRow" class="intention-detail-card">
        <div class="it-head">
          <div>
            <strong>{{ activeRow.projectName }}</strong>
            <span>{{ activeRow.sponsor }} · {{ activeRow.projectType }} / {{ activeRow.projectSubType }}</span>
          </div>
          <el-tag :type="statusType(activeRow.status)" effect="plain" size="small">{{ activeRow.status }}</el-tag>
        </div>

        <div class="it-block-title">评审登记信息</div>
        <div class="it-kv">
          <span class="k">评审单号</span><span class="v">{{ activeRow.id }}</span>
          <span class="k">材料来源</span><span class="v">{{ activeRow.source || '—' }}</span>
          <span class="k">联系人</span><span class="v">{{ activeRow.contact || '—' }}</span>
          <span class="k">拟任 PI</span><span class="v">{{ activeRow.pi || '—' }}</span>
          <span class="k">专业科室</span><span class="v">{{ activeRow.department || '—' }}</span>
          <span class="k">计划入组</span><span class="v">{{ activeRow.plannedEnrollment ? activeRow.plannedEnrollment + ' 例' : '—' }}</span>
          <span class="k">研究周期</span><span class="v">{{ activeRow.durationMonths ? activeRow.durationMonths + ' 个月' : '—' }}</span>
          <span class="k">经费预算</span><span class="v">{{ activeRow.budget || '—' }}</span>
          <span class="k">GCP 资质</span>
          <span class="v">
            <el-tag size="small" effect="plain" :type="activeRow.gcpCertified ? 'success' : 'warning'">
              {{ activeRow.gcpCertified ? '已具备' : '待补充' }}
            </el-tag>
          </span>
          <span class="k">提交时间</span><span class="v">{{ activeRow.submittedAt }}</span>
        </div>

        <!-- 评审材料：按该项目的资料清单（勾了「材料评审阶段」的条目）上传，立项后带入项目 -->
        <div class="it-block-title">
          <el-icon><Document /></el-icon>
          <span>评审材料</span>
          <em v-if="activeRow">应传 {{ reviewProgress(activeRow).total }} 项 · 已传 {{ reviewProgress(activeRow).done }} 项 · 必传 {{ reviewProgress(activeRow).required }} 项</em>
          <el-button v-if="canEdit" link type="primary" size="small" class="it-block-action" @click="openMaterial(activeRow)">
            <el-icon><UploadFilled /></el-icon>上传材料
          </el-button>
        </div>
        <TableScrollRegion label="评审材料">
        <el-table data-ctms-table-id="f797c965-2" :data="materialsOf(activeRow)" size="small" border class="it-material-table">
          <el-table-column prop="category" label="目录" width="104" show-overflow-tooltip />
          <el-table-column prop="name" label="文档名称" width="200" fixed="left" show-overflow-tooltip>
            <template #default="s">
              <span>{{ s.row.name }}</span><span v-if="s.row.required" class="required-mark"> *</span>
            </template>
          </el-table-column>
          <el-table-column prop="fileName" label="已上传文件" min-width="150" show-overflow-tooltip />
          <el-table-column prop="uploader" label="上传人" width="76" align="center" />
          <el-table-column prop="updatedAt" label="上传时间" width="140" align="center" />
          <el-table-column prop="version" label="版本" width="68" align="center" fixed="right" />
          <el-table-column label="操作" width="200" fixed="right">
            <template #default="scope">
              <el-button type="primary" text   size="small" @click="openMaterialPreview(scope.row)">在线查看</el-button>
              <el-button type="primary" text   size="small" @click="openMaterialVersions(scope.row)">
                版本<span v-if="versionsOf(scope.row).length > 1" class="ver-count">{{ versionsOf(scope.row).length }}</span>
              </el-button>
              <el-button type="primary" text v-if="canEdit"   size="small" @click="removeMaterial(activeRow, scope.row)">移除</el-button>
            </template>
          </el-table-column>
          <template #empty>尚未上传材料</template>
        </el-table>
        </TableScrollRegion>
        <el-alert v-if="activeRow && missingRequired(activeRow).length" type="warning" :closable="false" show-icon class="it-note">
          <template #title>立项前需补齐必传材料</template>
          <span>当前缺少：<b>{{ missingRequired(activeRow).map(i => i.name).join('、') }}</b> —— 材料齐备后方可发起立项申请。</span>
        </el-alert>

        <!-- 评审流程：由「流程配置」统一维护，此处只读 -->
        <div class="it-block-title">
          <el-icon><Stamp /></el-icon>
          <span>评审流程</span>
          <em>由「流程配置」统一维护，此处只读展示</em>
        </div>
        <div class="it-kv">
          <span class="k">流程名称</span><span class="v">{{ processDef?.name || '—' }}</span>
          <span class="k">流程版本</span><span class="v">{{ processDef ? 'V' + processDef.version : '—' }}</span>
          <span class="k">绑定 SOP</span><span class="v">{{ processDef?.sopVersion || '—' }}</span>
          <span class="k">节点总数</span><span class="v">{{ flowNodes.length }} 个</span>
          <span class="k">当前进度</span>
          <span class="v">{{ progressTextOf(activeRow) }}</span>
        </div>

        <div v-if="activeRow.opinion" class="it-opinion">
          <div class="it-opinion-head">
            <el-icon><DocumentChecked /></el-icon>
            <b>评估意见</b>
            <span>{{ activeRow.evaluator || '—' }} · {{ activeRow.evaluatedAt || '—' }}</span>
          </div>
          <p>{{ activeRow.opinion }}</p>
        </div>

        <el-alert type="info" :closable="false" show-icon class="it-note">
          <template #title>机构侧评估要点</template>
          <span>
            依据机构 SOP，材料评审阶段重点评估：<b>专业匹配度与病源</b>、<b>PI 及团队资质与人力</b>、
            <b>药物/器械管理能力</b>、<b>同期在研项目资源冲突</b>。结论为「通过」后方可发起立项申请。
          </span>
        </el-alert>
    </div>
    <el-empty v-else description="评审记录不存在或当前页面不可访问" />
  </PageFrame>

  <PageFrame kind="workspace" v-if="evalVisible" class="intention-detail-page">
    <PageHeader :title="evalRow ? `材料评估 · ${evalRow.id}` : '材料评估'">
      <template #back><PageBackButton @click="closeEvaluate">返回评审详情</PageBackButton></template>
      <template #actions><el-button v-if="evalEditable" :disabled="submitting" @click="closeEvaluate">取消</el-button><el-button v-if="evalEditable" type="primary" :loading="submitting" :disabled="!currentNode" @click="submitEvaluate">提交评估</el-button></template>
    </PageHeader>
    <div v-if="evalRow && evalEditable" class="intention-detail-card">
        <div class="it-eval-target">{{ evalRow.projectName }}<span>{{ evalRow.sponsor }} · {{ evalRow.department }} · PI {{ evalRow.pi }}</span></div>

        <!-- 评审依据：已上传材料（评审弹窗里必须能看到，否则「评审个啥」） -->
        <div class="it-eval-materials">
          <div class="it-eval-mat-head">
            <el-icon><Document /></el-icon>
            <strong>已上传材料</strong>
            <span>{{ materialsOf(evalRow).length }} 份</span>
            <el-tag v-if="missingRequired(evalRow).length" type="warning" effect="plain" size="small">
              还缺 {{ missingRequired(evalRow).length }} 项必备
            </el-tag>
            <el-tag v-else type="success" effect="plain" size="small">必备已齐</el-tag>
          </div>
          <TableScrollRegion v-if="materialsOf(evalRow).length" label="评审已上传材料">
          <el-table data-ctms-table-id="f797c965-3" :data="materialsOf(evalRow)" border size="small" class="project-display-table">
            <el-table-column type="index" label="序号" width="56" align="center" />
            <el-table-column prop="category" label="目录" width="118" show-overflow-tooltip />
            <el-table-column prop="name" label="文档名称" width="200" fixed="left" show-overflow-tooltip />
            <el-table-column prop="fileName" label="已上传文件" min-width="150" show-overflow-tooltip />
            <el-table-column prop="uploader" label="上传人" width="80" align="center" />
            <el-table-column prop="updatedAt" label="上传时间" width="140" align="center" />
            <el-table-column label="要求" width="78" align="center" fixed="right">
              <template #default="s">
                <el-tag :type="s.row.required ? 'danger' : 'info'" effect="plain" size="small">{{ s.row.required ? '必传' : '选传' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="version" label="版本" width="72" align="center" fixed="right" />
            <el-table-column label="操作" width="100" align="center" fixed="right">
              <template #default="s">
                <el-button type="primary" text   size="small" @click="openMaterialPreview(s.row)">在线查看</el-button>
                <el-button type="primary" text   size="small" @click="openMaterialVersions(s.row)">
                  版本<span v-if="versionsOf(s.row).length > 1" class="ver-count">{{ versionsOf(s.row).length }}</span>
                </el-button>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>
          <div v-else class="it-eval-mat-empty">
            尚未上传材料 —— 请先在「材料评审详情」里上传，评审才有依据
          </div>
          <div v-if="missingRequired(evalRow).length" class="it-eval-mat-missing">
            必传但缺失：<b>{{ missingRequired(evalRow).map(i => i.name).join('、') }}</b>
          </div>
        </div>

        <div v-if="currentNode" class="it-eval-node">
          <el-icon><Stamp /></el-icon>
          <span>当前节点：<b>{{ currentNode.name }}</b>（第 {{ currentNode.index }} / {{ currentNode.total }} 个）</span>
          <el-tooltip :content="`节点标识：${currentNode.taskDefinitionKey}`" placement="top">
            <span class="it-tech">节点标识</span>
          </el-tooltip>
          <el-tag v-if="currentNode.multiInstance" size="small" type="warning" effect="plain">会签</el-tag>
        </div>
        <div v-else class="it-eval-node done">
          <el-icon><DocumentChecked /></el-icon>
          <span>暂无可处理节点，请检查流程状态。</span>
        </div>

        <div class="it-block-title">
          <el-icon><Stamp /></el-icon>
          <span>流程进度</span>
          <em>{{ processDef?.name }} {{ processDef ? 'V' + processDef.version : '' }}（在「流程配置」中维护）</em>
        </div>
        <ApprovalFlowDiagram :steps="evalSteps" />

        <el-form label-position="top">
          <el-form-item label="评估结论">
            <el-radio-group v-model="evalForm.conclusion">
              <el-radio v-for="c in INTENTION_CONCLUSIONS" :key="c.value" :value="c.value">{{ c.label }}</el-radio>
            </el-radio-group>
            <div class="it-eval-desc">{{ conclusionMeta.desc }}</div>
          </el-form-item>
          <el-form-item label="评估意见" :required="evalForm.conclusion !== '已通过'">
            <el-input
              v-model="evalForm.opinion"
              type="textarea"
              :rows="3"
              :placeholder="evalForm.conclusion === '已通过' ? '如：科室病源充足，PI 具备相应研究经验，同意立项。' : '请说明退回或不通过的具体原因'"
            />
          </el-form-item>
          <el-form-item label="评估人">
            <el-input v-model="evalForm.evaluator" placeholder="如：孙老师（机构办）" />
          </el-form-item>
        </el-form>
        <el-alert type="warning" :closable="false" show-icon>
          <template #title>评估结论将驱动审批流推进</template>
          <span>
            「通过」→ 流程走完全部节点并开放「发起立项」；「退回补充资料」→ 形式审查节点标记驳回；
            「不通过」→ 机构办综合结论节点标记驳回。
          </span>
        </el-alert>
    </div>
    <el-empty v-else description="评审不存在或当前角色无权维护；已有草稿会保留，恢复原角色后可继续。" />
  </PageFrame>

    <!-- 材料版本历史：同一材料多次上传留痕 -->
    <PageFrame kind="workspace" v-if="materialVersionVisible" class="intention-detail-page">
      <PageHeader :title="`材料版本历史 · ${materialVersionRow?.name || '材料'}`">
        <template #back><PageBackButton @click="closeMaterialVersions">返回评审材料</PageBackButton></template>
      </PageHeader>
    <VersionHistoryDialog v-if="materialVersionRow"
      :key="`${String(route.query.record)}:${String(route.query.fileTarget)}`"
      page :model-value="true"
      :item="materialVersionRow"
      :title="materialVersionRow ? ((materialVersionRow.category || '材料') + ' · ' + materialVersionRow.name) : ''"
      :validate-action="validMaterialVersion"
      :allow-upload="canEdit" :allow-rollback="canEdit"
    />
    <el-empty v-else description="评审或材料不存在、编号不唯一或当前角色无权访问" />
    </PageFrame>

    <!-- 材料在线查看（复用全站统一的文档预览弹窗） -->
    <DocumentPreviewDialog
      v-model="materialPreviewVisible"
      :file-name="materialPreviewRow ? materialPreviewRow.fileName : ''"
      :meta="materialPreviewRow ? {
        '所在目录': materialPreviewRow.category || '—',
        '文件大小': materialPreviewRow.size || '—',
        '上传人': materialPreviewRow.uploader || '—',
        '上传时间': materialPreviewRow.uploadedAt || '—',
        '来源': '材料评审阶段上传 · 立项后自动带入项目立项资料'
      } : {}"
    />

    <!-- 上传评审材料：按项目类型列出应传文档 -->
    <PageFrame kind="workspace" v-if="materialVisible" class="intention-detail-page">
      <PageHeader title="上传评审材料">
        <template #back><PageBackButton @click="closeMaterial">返回评审详情</PageBackButton></template>
      </PageHeader>
      <template v-if="materialRow && canEdit">
      <div v-if="materialRow" class="it-up-head">
        <span class="it-up-proj">{{ materialRow.projectName }}</span>
        <span class="it-up-src">清单来源：{{ materialRow.projectType }}<template v-if="materialRow.projectSubType"> / {{ materialRow.projectSubType }}</template></span>
        <span class="it-up-stat">应传 {{ reviewProgress(materialRow).total }} 项 · 已传 {{ reviewProgress(materialRow).done }} 项 · 必传 {{ reviewProgress(materialRow).required }} 项</span>
      </div>
      <div class="it-up-tip">
        以下为该项目的应传文档（按「资料清单模板」里勾选的「材料评审阶段」生成）；当前仅登记文件元数据，不上传文件内容；
        同一文档可<b>多次上传</b>，会自动形成新版本并留痕。
      </div>
      <TableScrollRegion label="评审应传材料">
      <el-table data-ctms-table-id="f797c965-4" :data="reviewDocs" border size="small" class="project-display-table">
        <el-table-column type="index" label="序号" width="56" align="center" />
        <el-table-column prop="category" label="目录" width="118" show-overflow-tooltip />
        <el-table-column prop="name" label="文档名称" width="220" fixed="left" show-overflow-tooltip />
        <el-table-column label="要求" width="78" align="center" fixed="right">
          <template #default="s">
            <el-tag :type="s.row.required ? 'danger' : 'info'" effect="plain" size="small">{{ s.row.required ? '必传' : '选传' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="已上传" width="140" align="center" fixed="right">
          <template #default="s">
            <template v-if="materialOfItem(materialRow, s.row.key)">
              <el-tag type="success" effect="plain" size="small">{{ materialOfItem(materialRow, s.row.key).version }}</el-tag>
            </template>
            <span v-else class="it-up-none">—</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="170" align="center" fixed="right">
          <template #default="s">
            <el-upload action="#" :auto-upload="false" :show-file-list="false" :on-change="f => uploadForItem(s.row, f)">
              <el-button type="primary" text   size="small">
                {{ materialOfItem(materialRow, s.row.key) ? '上传新版本' : '上传' }}
              </el-button>
            </el-upload>
            <el-button type="primary" text
              v-if="materialOfItem(materialRow, s.row.key)"
                size="small"
              @click="openMaterialVersions(materialOfItem(materialRow, s.row.key))"
            >版本</el-button>
          </template>
        </el-table-column>
        <template #empty>该项目类型的资料清单里没有勾选「材料评审阶段」的文档</template>
      </el-table>
      </TableScrollRegion>
      <div class="intention-material-actions"><el-button type="primary" @click="closeMaterial">完成</el-button></div>
      </template>
      <el-empty v-else description="评审记录不存在、编号不唯一或当前页面不可访问" />
    </PageFrame>
</template>

<style scoped>
.intention-material-actions { display: flex; justify-content: flex-end; padding-top: 16px; }
.intention-detail-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
.intention-detail-card { padding: 20px; border: 1px solid var(--ctms-border); border-radius: var(--ctms-radius-card); background: #fff; }
@media (max-width: 767px) { .intention-detail-card { padding: var(--space-3); } .it-kv { grid-template-columns: 84px minmax(0, 1fr) !important; } .it-block-title, .it-opinion-head { flex-wrap: wrap; } }

.intention-kpis {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #dfe3e8;
  background: var(--color-bg);
}
.intention-kpi { min-width: 0; }
.intention-kpi.warn b { color: var(--ctms-warning); }
.intention-kpi.ok b { color: var(--ctms-success); }
.intention-kpi.danger b { color: var(--ctms-danger); }
.intention-kpi span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.intention-kpi b { display: block; margin-top: 5px; font-size: 20px; color: #24242d; }
.intention-kpi b em { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-left: 2px; font-weight: 400; }

.it-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid #e6e6e7; }
.it-head strong { font-size: 14px; color: #24242d; display: block; }
.it-head span { display: block; font-size: 12px; color: var(--ctms-text-2); margin-top: 4px; }
.it-block-title { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: #24242d; margin: 16px 0 10px; }
.it-block-title em { margin-left: auto; font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-weight: 400; color: var(--ctms-text-2); }
.it-kv { display: grid; grid-template-columns: 84px 1fr 84px 1fr; gap: 9px 12px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.it-kv .k { color: var(--ctms-text-2); }
.it-kv .v { color: #24242d; }
.it-opinion { margin-top: 16px; padding: 11px 13px; border-radius: 6px; background: #f7f7f8; border: 1px solid #e8edf5; }
.it-opinion-head { display: flex; align-items: center; gap: 6px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.it-opinion-head span { margin-left: auto; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.it-opinion p { margin: 8px 0 0; font-size: var(--ctms-fs-body); color: #50505b; line-height: var(--ctms-lh-body); }
.it-note { margin-top: 16px; }
.it-note span { font-size: 12px; line-height: 1.7; }

.it-eval-target { padding: 10px 12px; margin-bottom: 14px; border-radius: 6px; background: #f7f7f8; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.it-eval-target span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); margin-top: 4px; }
.it-eval-desc { font-size: var(--ctms-fs-aux); color: var(--ctms-text-2); line-height: var(--ctms-lh-aux); margin-top: 4px; }
.it-eval-node {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 10px 12px; margin-bottom: 14px; border-radius: 6px;
  background: #f0f6ff; color: #0066f2; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.it-eval-node.done { background: #f7f7f8; color: #50505b; }
.it-eval-node code { background: #fff; padding: 1px 6px; border-radius: 3px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); font-family: Menlo, Consolas, monospace; }
.it-tech { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); border-bottom: 1px dashed #c8cdd6; cursor: help; }
.it-material-table { margin-top: 6px; }
.it-block-action { margin-left: auto; }
.ver-count { display: inline-block; min-width: 15px; padding: 0 4px; margin-left: 2px; border-radius: 8px; background: #f0f6ff; color: #0066f2; font-size: var(--ctms-fs-aux); line-height: 15px; text-align: center; }

@media (max-width: 1280px) { .intention-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 767px) { .intention-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
