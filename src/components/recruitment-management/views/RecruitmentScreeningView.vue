<script setup>
import PageFrame from '../../common/PageFrame.vue'
import PageHeader from '../../common/PageHeader.vue'
import PaginationScrollRegion from '../../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../../common/TableScrollRegion.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { MagicStick, Refresh, CircleCheck, CircleClose, Warning } from '@element-plus/icons-vue'
import { hisPatients, initialCriteriaGroups } from '../../../data/recruitmentManagement.js'
import RecruitDialog from '../dialogs/RecruitDialog.vue'
import { VideoPlay } from '@element-plus/icons-vue'
import { standaloneProtos as sharedProtos, defaultProtoId } from '../../../data/recruitmentProtocol.js'
import { projectRows } from '../../../data/projectManagement.js'
import { candidateInScope } from '../../../utils/recruitmentScope.js'
import { recommendCandidate, candidates } from '../../../composables/useRecruitmentCandidates.js'
import {
  aiStructuredFields,
  aiVerdict,
  verdictText,
  verdictTagType,
  CONCLUSION_META,
  setVerdictOverride,
  verdictReviewContext,
  clearVerdictOverride,
  setWaiver,
  clearWaiver
} from '../../../data/recruitmentAi.js'
import { useRecruitmentAudit } from '../../../composables/useRecruitmentAudit.js'
import { useRoleManagement } from '../../../composables/useRoleManagement.js'
import { maskNo } from '../../../utils/mask.js'
import { useListPagination } from '../../../composables/useListPagination.js'
import { useFormLeaveGuard } from '../../../composables/useFormLeaveGuard.js'
import { keepItem } from '../../../composables/useMenuAccess.js'
import { recruitmentMenuRoles } from '../../../data/sidebarMenus.js'
import { screeningOperationError } from '../../../utils/recruitmentScreeningContext.js'
import { isScreeningWithdrawn, markScreeningWithdrawn, clearScreeningWithdrawn } from '../../../utils/recruitmentScreeningSession.js'
import { useRoleListState } from '../../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../../data/platformManagement.js'
const emit = defineEmits(['open-evidence', 'open-prescreen'])

const logAudit = useRecruitmentAudit()
const { role } = useRoleManagement()
const who = () => ({ operator: '钱某', role: role.value || 'PI' })

const props = defineProps({
  projectNo: { type: String, default: 'CTMS-2026-001' },
  scopeValid: { type: Boolean, default: true },
  /** 项目外模式：先选方案 → 用该方案当前启用的纳排标准筛 */
  standalone: { type: Boolean, default: false }
})
const screeningEditable = computed(() => screeningAllowed() && (defaultRolePermissionKeys[role.value] || []).includes('recruitment.screening.edit'))
const withdrawn = patient => isScreeningWithdrawn(currentAccount, props.projectNo, props.standalone, patient.patientId)

const patients = ref(hisPatients.map(p => ({
  ...p,
  /** 队列：screening = 待筛 / transferred = 已转出 */
  queue: 'screening',
  /** 去向：recommended = 已推荐至招募审核（候选待审）/ excluded = 排除 */
  disposition: '',
  dispositionReason: '',
  dispositionAt: '',
  dispositionBy: ''
})))
const currentId = ref(hisPatients[0]?.patientId || '')
const verdictFilter = ref('')
const analyzing = ref(false)
/** 就诊类型筛选：全部 / 住院 / 门诊 */
const sourceFilter = ref('')
/** 豁免弹窗 */
const waiveVisible = ref(false)
const waiveRow = ref(null)
const waiveReason = ref('')
const { markBaseline: markWaive, close: closeWaive } = useFormLeaveGuard(() => waiveReason.value, () => waiveVisible.value, () => { waiveVisible.value = false })
const waiveContext = ref(null)

/** 队列切换：待筛 / 已转出 */
const queueFilter = ref('screening')
const queueCounts = computed(() => ({
  screening: patients.value.filter(p => (p.queue || 'screening') === 'screening').length,
  transferred: patients.value.filter(p => p.queue === 'transferred').length
}))



/** 低于下界：不进筛选工作台 */
function isBelowRange(p) {
  const v = verdictMap.value[p.patientId]
  return !!v && threshold.value.valid && v.pendingCount === 0 && v.score < threshold.value.low
}

/**
 * 硬性未满足：**不可豁免**的「未命中」
 *
 * 年龄、ICD-10 这类法规/方案硬性项（`waivable === false`）一旦不满足，符合度再高也不能入组。
 * 这类患者留在工作台只会让人以为「还能救」，因此直接自动排除。
 */
function hasHardFail(p) {
  const v = verdictMap.value[p.patientId]
  if (!v) return false
  return v.rows.some(r => r.verdict === 'no' && !r.waived && r.waivable === false)
}

/** 需要人工处理的项：待确认（→人工确认）或可豁免的未命中（→人工豁免） */
function needsManual(p) {
  const v = verdictMap.value[p.patientId]
  if (!v) return false
  return v.pendingCount > 0 || v.rows.some(r => r.verdict === 'no' && !r.waived && r.waivable !== false)
}

/** 达到最低阈值、但存在硬性未满足：自动排除（无论符合度多高） */
function isAutoExcluded(p) {
  return threshold.value.valid && !needsManual(p) && !isBelowRange(p) && hasHardFail(p)
}

/**
 * 高于上界、且**没有任何需要人工处理的项**：直接进入「待我审核」
 *
 * 只要还有待确认 / 可豁免的未命中，就必须留在工作台由人工确认或豁免 ——
 * 这也是「工作台里保留的到底是谁」的口径。
 */
function isAutoRecommended(p) {
  const v = verdictMap.value[p.patientId]
  if (!v) return false
  return threshold.value.valid && v.conclusion === 'pass' && v.pendingCount === 0 && v.score > threshold.value.high && !needsManual(p)
}

/** YYYY-MM-DD（本地时区） */
function dayText(d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * 患者数据里出现过的日期（`latestReport` 抽取时间 / `dispositionAt` 转出时间）
 * 用于推导「演示基准日」，见下。
 */
function dataDays() {
  return patients.value
    .flatMap(p => [p.latestReport, p.dispositionAt])
    .map(v => String(v || '').slice(0, 10))
    .filter(Boolean)
    .sort()
}

/**
 * **演示基准日** = 患者数据里最新的日期（当前数据为 2026-09-22）
 *
 * ⚠️ 不能用真实「今天」：mock 数据的日期是**写死的**（latestReport 最新 2026-09-22），
 *    而默认区间若取真实今天（2026-09-23），页面一打开就一条数据都没有 ——
 *    注意**日期筛选是照常生效的**，只是把全部数据都筛掉了，
 *    表现上很像「输入框有值但筛选没生效」。改成从数据自身推导，数据怎么改都不会再踩。
 */
const demoAnchorDay = () => {
  const days = dataDays()
  return days.length ? days[days.length - 1] : dayText()
}

/**
 * 时间段筛选：待筛按患者数据时间（抽取时间）；已转出按转出（推送）时间
 *
 * 默认取**数据覆盖的日期区间**（不是真实今天）—— 工作台是「当日待筛」的视角，
 * 打开就该看到数据；需要收窄时改区间即可（日期控件可清空 = 不按时间筛选）。
 */
const dateRange = ref((() => {
  const days = [...dataDays(), ...candidates.value
    .filter(c => candidateInScope(c, props.projectNo, props.standalone))
    .flatMap(c => [c.addedAt, c.reviewedAt])
    .map(value => String(value || '').slice(0, 10))
    .filter(Boolean)].sort()
  return days.length ? [days[0], days[days.length - 1]] : [dayText(), dayText()]
})())
useRoleListState(role, computed(() => JSON.stringify([currentAccount, props.standalone ? 'hospital' : props.projectNo, 'recruitment', 'screening'])), {
  queueFilter, sourceFilter, verdictFilter, dateRange, currentId
})
function inDateRange(p) {
  const r = dateRange.value
  if (!Array.isArray(r) || r.length !== 2 || !r[0] || !r[1]) return true
  const t = String((queueFilter.value === 'transferred' ? p.dispositionAt : p.latestReport) || '').slice(0, 10)
  if (!t) return false
  return t >= r[0] && t <= r[1]
}

/**
 * 当前队列里「会出现在列表里」的患者
 *
 * 只应用阈值分流，不应用就诊类型 / 时间段 —— 就诊类型的计数要按它来算，
 * 否则按钮上的数字会和列表里的行数对不上。
 */
const queueBase = computed(() => {
  let list = patients.value.filter(p => (p.queue || 'screening') === queueFilter.value)
  if (queueFilter.value === 'screening') {
    // 低于下界不展示；硬性未满足的自动排除；高于上界且无需人工处理的已自动推送
    list = list.filter(p => withdrawn(p) || (!isBelowRange(p) && (!screeningEditable.value || (!isAutoExcluded(p) && !isAutoRecommended(p)))))
  }
  return list
})

/** 当前队列 + 就诊类型 + 时间段过滤后的患者列表 */
const visiblePatients = computed(() => {
  let list = queueBase.value
  if (sourceFilter.value) list = list.filter(p => p.source === sourceFilter.value)
  list = list.filter(inDateRange)
  return list
})

/** 阈值自动分流的操作人标识（用于区分「系统自动排除」与人工排除） */
const AUTO_OPERATOR = '系统（阈值自动）'

/** 被阈值挡在工作台外的患者（供页头说明，避免用户以为患者丢了） */
const outsideCounts = computed(() => {
  const base = patients.value.filter(p => (p.queue || 'screening') === 'screening')
  // ⚠️ 自动推送/自动排除后 queue 已变成 transferred，所以按 disposition 统计，不能只看待筛队列
  return {
    below: base.filter(isBelowRange).length,
    excluded: patients.value.filter(p => p.disposition === 'excluded' && p.dispositionBy === AUTO_OPERATOR).length,
    auto: patients.value.filter(p => p.disposition === 'auto').length
  }
})

/**
 * 按阈值执行自动分流：**自动排除**硬性未满足的 + **自动推送**高分无需人工处理的
 *
 * 只在待筛队列里做，重复执行是安全的：
 * `recommendCandidate` 按 patientId 去重，排除也只处理仍在待筛队列的患者。
 */
function applyThresholdDisposition() {
  if (!screeningEditable.value || !activeGroup.value) return { excluded: 0, pushed: 0 }
  const v = verdictMap.value
  // ① 硬性未满足（不可豁免）→ 自动排除
  const excluded = patients.value.filter(p =>
    (p.queue || 'screening') === 'screening' && !withdrawn(p) && isAutoExcluded(p))
  excluded.forEach(p => {
    const hard = (v[p.patientId]?.rows || [])
      .filter(r => r.verdict === 'no' && !r.waived && r.waivable === false)
      .map(r => r.text)
    p.queue = 'transferred'
    p.disposition = 'excluded'
    p.dispositionReason = `存在不可豁免的硬性未满足：${hard.join('、')}`
    p.dispositionAt = nowText()
    p.dispositionBy = AUTO_OPERATOR
  })

  // ② 高于上界且无需人工处理 → 自动推送至待审核
  const eligible = patients.value.filter(p =>
    (p.queue || 'screening') === 'screening' && !withdrawn(p) && isAutoRecommended(p))
  const pushed = []
  eligible.forEach(p => {
    const candidate = recommendCandidate({
      patient: p,
      group: activeGroup.value,
      projectNo: props.projectNo,
      projectName: projectName.value,
      score: v[p.patientId].score,
      matchSummary: `符合度 ${v[p.patientId].score}% 且无未命中的硬性标准，按阈值自动进入待审核`,
      matchReasons: p.matchReasons || []
    })
    if (!candidate) return
    pushed.push(p)
    p.queue = 'transferred'
    p.disposition = 'auto'
    p.dispositionReason = `符合度 ${v[p.patientId].score}% 高于阈值上界 ${threshold.value.high}%，自动推送`
    p.dispositionAt = nowText()
    p.dispositionBy = AUTO_OPERATOR
  })

  if (excluded.length || pushed.length) {
    logAudit({
      ...who(),
      action: '阈值自动分流',
      target: `${props.standalone ? '全院' : props.projectNo} 患者筛选工作台`,
      detail: `匹配阈值 ${threshold.value.low}%~${threshold.value.high}%：自动排除 ${excluded.length} 人（硬性未满足）、自动推送 ${pushed.length} 人至待审核`
    })
  }
  return { excluded: excluded.length, pushed: pushed.length }
}

/** 当前队列按就诊类型的分布（已转出同样支持按门诊/住院筛选） */
const sourceCounts = computed(() => {
  const base = queueBase.value
  return {
    all: base.length,
    inpatient: base.filter(p => p.source === '住院').length,
    outpatient: base.filter(p => p.source === '门诊').length
  }
})

function setQueue(v) {
  queueFilter.value = v
  sourceFilter.value = ''
  verdictFilter.value = ''
  const list = visiblePatients.value
  if (list.length && !list.some(p => p.patientId === currentId.value)) {
    currentId.value = list[0].patientId
  }
}

/**
 * 当前时间文本：YYYY-MM-DD HH:mm
 *
 * ⚠️ 必须与 `latestReport` 同格式。原先用 `toLocaleString('zh-CN')` 产出「2026/9/22 11:45:00」，
 * 而 `inDateRange()` 是 `slice(0, 10)` 后与 'YYYY-MM-DD' 比字符串 —— 格式不一致导致
 * **自动推送的患者永远匹配不上日期筛选**。
 *
 * ⚠️ 日期部分用**演示基准日**而非真实今天：数据是写死的（2026-09-22），
 *    新转出的患者若落在真实今天，就与数据不在同一个「演示世界」里 ——
 *    切到「已转出」队列会因为日期超出区间而看不到刚转出的人。
 *    时分仍取真实时间，保留「刚操作完」的观感。
 */
function nowText() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${demoAnchorDay()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * 列表里展示的时间
 *
 * 待筛看**抽取时间**（HIS 数据什么时候进来的），已转出看**推送时间**（什么时候离开待筛队列）。
 * 两个时间语义不同，标签也分开写，避免用户以为是同一个字段。
 */
function timeOf(p) {
  return queueFilter.value === 'transferred'
    ? { label: '推送时间', value: p.dispositionAt || '—' }
    : { label: '抽取时间', value: p.latestReport || '—' }
}

/** 当前患者是否已判定完（可流转）—— 待确认的还没结论，不能流转 */
const canTransfer = computed(() => {
  const p = current.value
  if (!p || p.queue === 'transferred') return false
  return !!(verdict.value && verdict.value.conclusion !== 'pending')
})
/** 只有「符合」才能推荐至招募审核 */
const canEnroll = computed(() => canTransfer.value && verdict.value?.conclusion === 'pass')
/** 「不符合」只能排除（除非豁免掉全部不符合项、结论变为符合） */
const canExclude = computed(() => canTransfer.value && verdict.value?.conclusion === 'disq')

/** 流转后把选中项切到剩下的第一位 */
function afterTransfer() {
  const list = visiblePatients.value
  if (list.length && !list.some(x => x.patientId === currentId.value)) {
    currentId.value = list[0].patientId
  }
}

/** 推荐至招募审核 —— 写入共享候选列表（待审核），并移出待筛队列 */
function transferEnroll() {
  const p = current.value
  if (!screeningEditable.value || !p || !canEnroll.value) return
  const v = verdict.value
  // 写入候选列表 —— 这是「招募 → 试验参与者管理」链路的起点
  const candidate = recommendCandidate({
    patient: p,
    group: activeGroup.value,
    projectNo: props.projectNo,
    projectName: projectName.value,
    score: v?.score ?? 0,
    matchSummary: (p.matchReasons || []).join('；') || '结构化条件命中',
    matchReasons: p.matchReasons || []
  })
  if (!candidate) return ElMessage.warning('候选已审核或存在重复记录，请核对后再推荐')
  clearScreeningWithdrawn(currentAccount, props.projectNo, props.standalone, p.patientId)
  p.queue = 'transferred'
  p.disposition = 'recommended'
  p.dispositionReason = ''
  p.dispositionAt = nowText()
  p.dispositionBy = who().operator

  logAudit({
    ...who(),
    action: '推荐至招募审核',
    target: `${maskNo(p.patientId)} ${p.maskedName}`,
    detail: `判定结论「${CONCLUSION_META[v.conclusion].short}」，生成候选 ${candidate.candidateNo}，等待审核后转入试验参与者管理`
  })
  ElMessage.success(`已将 ${p.maskedName} 推荐至招募审核（候选 ${candidate.candidateNo}），待 PI 确认后转入试验参与者管理`)
  afterTransfer()
}

/** 排除弹窗 */
const excludeVisible = ref(false)
const excludeReason = ref('')
const { markBaseline: markExclude, close: closeExclude } = useFormLeaveGuard(() => excludeReason.value, () => excludeVisible.value, () => { excludeVisible.value = false })
const excludeContext = ref(null)

function screeningAllowed() {
  return props.scopeValid && keepItem(role.value, 'recruitment', { key: 'screening' }, recruitmentMenuRoles) && (props.standalone || (!!props.projectNo && projectRows.filter(project => project.projectNo === props.projectNo).length === 1))
}
function captureScreening(action, criterion = '') {
  if (!screeningEditable.value || !current.value || !activeGroup.value || !verdict.value) return null
  return { action, criterion, patientId: current.value.patientId, patientSnapshot: JSON.stringify(current.value), groupSnapshot: JSON.stringify(activeGroup.value), verdictSnapshot: JSON.stringify(verdict.value), role: role.value, projectNo: props.projectNo, standalone: props.standalone }
}
function operationError(context) {
  return screeningOperationError(context, { allowed: screeningEditable.value, role: role.value, projectNo: props.projectNo, standalone: props.standalone, patients: patients.value, current: current.value, group: activeGroup.value, verdict: verdict.value })
}
const excludeAllowed = computed(() => !operationError(excludeContext.value))
const waiveAllowed = computed(() => !operationError(waiveContext.value))

function openExclude() {
  excludeContext.value = captureScreening('exclude')
  if (operationError(excludeContext.value)) return ElMessage.warning('当前患者无法排除，请重新检查')
  excludeReason.value = ''
  excludeVisible.value = true
  markExclude()
}

function submitExclude() {
  const p = current.value
  const reason = String(excludeReason.value || '').trim()
  const error = operationError(excludeContext.value)
  if (error) return ElMessage.warning(error)
  if (!p || !reason) return
  clearScreeningWithdrawn(currentAccount, props.projectNo, props.standalone, p.patientId)
  p.queue = 'transferred'
  p.disposition = 'excluded'
  p.dispositionReason = reason
  p.dispositionAt = nowText()
  p.dispositionBy = who().operator
  logAudit({
    ...who(),
    action: '排除待筛患者',
    target: `${maskNo(p.patientId)} ${p.maskedName}`,
    detail: `排除并移出待筛队列，原因：${reason}`
  })
  markExclude(); excludeVisible.value = false
  ElMessage.success(`已将 ${p.maskedName} 排除并移出待筛队列`)
  afterTransfer()
}

/** 撤回流转，放回待筛队列 */
function revokeTransfer(p) {
  const target = p || current.value
  if (!screeningEditable.value || !target || target !== current.value || patients.value.filter(p => p.patientId === target.patientId).length !== 1 || target.queue !== 'transferred' || !['auto', 'recommended', 'excluded'].includes(target.disposition)) return
  // 自动推送（auto）与人工推荐（recommended）都要撤回对应候选，否则会留下孤儿候选
  const wasRecommended = target.disposition === 'recommended' || target.disposition === 'auto'
  const matches = candidates.value.filter(c => c.patientId === target.patientId && candidateInScope(c, props.projectNo, props.standalone))
  if (wasRecommended && (matches.length !== 1 || matches[0].status !== '待审核')) return ElMessage.warning('候选已审核、缺失或不唯一，无法撤回，请重新核对')
  markScreeningWithdrawn(currentAccount, props.projectNo, props.standalone, target.patientId)
  target.queue = 'screening'
  target.disposition = ''
  target.dispositionReason = ''
  target.dispositionAt = ''
  target.dispositionBy = ''

  // 撤回推荐时同步撤掉候选列表里那条「待审核」记录，避免留下孤儿候选
  if (wasRecommended) {
    candidates.value.splice(candidates.value.indexOf(matches[0]), 1)
  }

  logAudit({
    ...who(),
    action: '撤回流转',
    target: `${maskNo(target.patientId)} ${target.maskedName}`,
    detail: wasRecommended ? '已放回待筛队列，并撤回对应的待审核候选' : '已放回待筛队列'
  })
  ElMessage.info(`已将 ${target.maskedName} 放回待筛队列`)
  afterTransfer()
}

function setSourceFilter(v) {
  sourceFilter.value = v
  const list = visiblePatients.value
  if (list.length && !list.some(p => p.patientId === currentId.value)) {
    currentId.value = list[0].patientId
  }
}
function clearPatientFilters() {
  sourceFilter.value = ''
  dateRange.value = null
}

/**
 * 当前查看的患者 —— **取自可见列表**而不是全量
 *
 * 阈值自动推送后，患者会离开待筛队列；若仍从全量里兜底取 patients[0]，
 * 详情面板会展示一个「不在列表里」的患者（且被误标成「已排除」）。
 */
const current = computed(() => {
  const list = visiblePatients.value
  return list.find(p => p.patientId === currentId.value) || list[0] || null
})
const currentLinkedCandidates = computed(() => current.value ? candidates.value.filter(c => c.patientId === current.value.patientId && candidateInScope(c, props.projectNo, props.standalone)) : [])
const candidateChanged = computed(() => ['auto', 'recommended'].includes(current.value?.disposition) && (currentLinkedCandidates.value.length !== 1 || currentLinkedCandidates.value[0].status !== '待审核'))

/**
 * 人工确认「待确认」条目
 * 系统无法从现有数据判定的条目（诊断分型待病理、影像报告待评估等），
 * 由研究者/CRC 逐条确认为「命中」或「未命中」，结论随之重算。
 */
function currentCriterion(row) {
  if (!row || !verdict.value) return null
  const matches = verdict.value.rows.filter(item => item.text === row.text)
  return matches.length === 1 && JSON.stringify(matches[0]) === JSON.stringify(row) ? matches[0] : null
}
const reviewLabel = (row, verdict) => row.side === 'exc' ? (verdict === 'ok' ? '未触发' : '触发') : (verdict === 'ok' ? '命中' : '未命中')
async function confirmRow(row, v) {
  const p = current.value
  const groupId = activeGroup.value?.id
  if (!screeningEditable.value || !p || p.queue === 'transferred' || !groupId || !currentCriterion(row) || row.verdict !== 'na' || row.blocking === false || !['ok', 'no'].includes(v)) return
  const reviewContext = verdictReviewContext(activeGroup.value)
  if (!reviewContext) return ElMessage.warning('项目、方案或标准上下文不可唯一确认，请核对后复核')
  const snapshot = JSON.stringify({ patient: p, group: activeGroup.value, role: role.value, scope: [props.projectNo, props.standalone], reviewContext })
  let source
  try {
    const result = await ElMessageBox.prompt('请填写用于本次模拟复核的证据来源或记录编号。', '人工复核来源', { inputPlaceholder: '例如：合成记录编号及依据', inputValidator: value => !!String(value || '').trim() || '请填写证据来源', confirmButtonText: '确认复核', cancelButtonText: '取消', closeOnHashChange: false })
    source = result.value.trim()
  } catch { return }
  if (!screeningEditable.value || current.value !== p || p.queue === 'transferred' || !currentCriterion(row) || JSON.stringify({ patient: p, group: activeGroup.value, role: role.value, scope: [props.projectNo, props.standalone], reviewContext: verdictReviewContext(activeGroup.value) }) !== snapshot) return ElMessage.warning('患者、标准或上下文已变化，请重新复核')
  if (!setVerdictOverride(p.patientId, row.text, v, source, activeGroup.value, row.evidence)) return ElMessage.warning('复核来源无效')
  logAudit({ ...who(), action: '人工确认入排标准', target: `${maskNo(p.patientId)} ${p.maskedName}`, detail: `「${row.text}」模拟复核为${reviewLabel(row, v)}；来源：${source}（${activeGroup.value?.name || '未启用标准'}）` })
  ElMessage.success('已记录模拟复核来源并重新计算')
}

function openWaive(row) {
  waiveContext.value = captureScreening('waive', row?.text)
  if (operationError(waiveContext.value)) return ElMessage.warning('该标准不可豁免或患者已变化')
  waiveRow.value = row
  waiveReason.value = ''
  waiveVisible.value = true
  markWaive()
}

/**
 * 确认豁免：研究者认定该条不符合不再阻塞入组
 * 必须填理由（写入审计留痕），豁免后结论立即重算
 */
function submitWaive() {
  const p = current.value
  const reason = String(waiveReason.value || '').trim()
  const error = operationError(waiveContext.value)
  if (error) return ElMessage.warning(error)
  if (!p || !waiveRow.value || !reason) return
  setWaiver(p.patientId, waiveRow.value.text, reason, who().operator)
  logAudit({
    ...who(),
    action: '豁免入排标准',
    target: `${maskNo(p.patientId)} ${p.maskedName}`,
    detail: `「${waiveRow.value.text}」予以豁免，理由：${reason}`
  })
  markWaive(); waiveVisible.value = false
  ElMessage.success(`已豁免「${waiveRow.value.text}」，结论已重算`)
}

/** 撤销豁免，恢复为「未命中」 */
function undoWaive(row) {
  const p = current.value
  if (!screeningEditable.value || !p || p.queue === 'transferred' || !currentCriterion(row) || !row.waived) return
  clearWaiver(p.patientId, row.text)
  logAudit({
    ...who(),
    action: '撤销豁免',
    target: `${maskNo(p.patientId)} ${p.maskedName}`,
    detail: `「${row.text}」已恢复为未命中`
  })
  ElMessage.info(`已撤销「${row.text}」的豁免`)
}

/** 撤销人工确认，恢复为 规则的「待确认」 */
function undoConfirm(row) {
  const p = current.value
  if (!screeningEditable.value || !p || p.queue === 'transferred' || !currentCriterion(row) || !row.confirmed) return
  clearVerdictOverride(p.patientId, row.text, activeGroup.value, row.originalEvidence)
  logAudit({
    ...who(),
    action: '撤销人工确认',
    target: `${maskNo(p.patientId)} ${p.maskedName}`,
    detail: `「${row.text}」已恢复为 规则待确认`
  })
  ElMessage.info(`已撤销「${row.text}」的人工确认`)
}

/* ==========================================================================
 * 项目外筛选：先选方案 → 用该方案当前启用的纳排标准筛（2026-10-27）
 *
 * 原来只有一条路径：按 `props.projectNo` 找条件组。项目外的方案挂在 `protocolNo` 上、
 * 且 `projectNo` 为空 ⇒ 永远找不到，实际是在拿 001 项目的标准在筛别人的患者 ✗
 * ========================================================================== */
const standaloneProtos = computed(() => (props.standalone ? sharedProtos.value : []))
/** 默认选中第一套方案，不要留空让用户自己选 */
const route = useRoute()
const requestedProto = typeof route.query.protocol === 'string' ? route.query.protocol : ''
const activeProtoId = ref(standaloneProtos.value.filter(p => String(p.id) === requestedProto).length === 1 ? requestedProto : defaultProtoId())
/** 执行招募弹窗 */
const recruitVisible = ref(false)
const activeProto = computed(() =>
  standaloneProtos.value.find(p => p.id === activeProtoId.value) || standaloneProtos.value[0] || null)

/** 该方案下「当前使用」的纳排标准（同一方案只应有一套） */
const protoActiveGroup = computed(() => {
  const no = activeProto.value?.protocolNo
  if (!no) return null
  const matches = initialCriteriaGroups.filter(g => g.projectNo === '' && g.protocolNo === no && g.status === '实时监听')
  return matches.length === 1 ? matches[0] : null
})

/** 项目外：没有方案或方案没启用标准时，明确告诉用户去哪处理 */
const criteriaBlocked = computed(() => {
  if (!props.standalone) return activeGroup.value ? '' : '当前项目未配置纳排条件组，请先维护项目条件组'
  if (!standaloneProtos.value.length) return '尚未维护任何项目外方案，请先到「方案信息」录入或导入方案'
  if (!protoActiveGroup.value) return `方案 ${activeProto.value?.protocolNo || ''} 尚未启用纳排标准，请到「纳排标准维护」把某套条件组设为当前使用`
  return ''
})

// 本试验当前生效的纳排条件组
const activeGroup = computed(() => {
  if (props.standalone) return protoActiveGroup.value
  return initialCriteriaGroups.find(g => g.projectNo === props.projectNo && g.status === '实时监听')
    || initialCriteriaGroups.find(g => g.projectNo === props.projectNo)
    || null
})

/** 项目简称：写入候选记录时带上，供试验参与者侧展示 */
const projectName = computed(() =>
  projectRows.find(p => p.projectNo === props.projectNo)?.shortName || ''
)

/**
 * 匹配阈值范围（条件组配置态）
 *
 * 分流规则：
 *   · 符合度 **低于下界** → 默认不进入筛选工作台（自动过滤，不占用人工）
 *   · 符合度 **高于上界且没有未命中的硬性标准** → 默认直接进入待审核（无需人工初筛）
 *   · 区间内 → 进入筛选工作台，由人工确认待确认项后再决定
 */
const threshold = computed(() => {
  const c = activeGroup.value?.criteria || {}
  const numeric = value => typeof value === 'number' ? value : typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()) ? Number(value) : NaN
  const low = numeric(c.scoreLow), high = numeric(c.scoreHigh)
  return { low, high, valid: Number.isFinite(low) && Number.isFinite(high) && low >= 0 && high <= 100 && low <= high }
})

/** 每位患者的判定（分流与列表共用，避免重复计算） */
const verdictMap = computed(() => {
  const m = {}
  if (activeGroup.value) patients.value.forEach(p => { m[p.patientId] = aiVerdict(p, activeGroup.value) })
  return m
})


const fields = computed(() => aiStructuredFields(current.value))
const verdict = computed(() => (current.value && activeGroup.value ? aiVerdict(current.value, activeGroup.value) : null))

/**
 * 列表行带上 规则判定结论
 * 之前只有「当前选中患者」才计算判定，列表里看不出谁通过谁没通过，
 * 必须逐个点开才知道 —— 这里为每行都算一次，供列表直接展示。
 */
const listRows = computed(() => visiblePatients.value.map(p => {
  // 🔴 没有可用标准时**不能返回 null** —— listCounts 会读 r.conclusion、模板会读
  //    CONCLUSION_META[p.conclusion]，null 会直接把整页渲染打断 ✗
  if (!activeGroup.value) return { ...p, conclusion: '', score: 0, pendingCount: 0 }
  const v = aiVerdict(p, activeGroup.value)
  return { ...p, conclusion: v.conclusion, score: v.score, pendingCount: v.pendingCount }
}))

/** 待筛列表分页（患者较多时便于逐页查看） */
const { currentPage, pageSize, pagedRows: pagedListRows } = useListPagination(listRows, 10)

/** 列表头部结论计数 */
const listCounts = computed(() => {
  const c = { pass: 0, pending: 0, disq: 0 }
  listRows.value.forEach(r => { if (!r.conclusion) return; c[r.conclusion] = (c[r.conclusion] || 0) + 1 })
  return c
})
const meta = computed(() => (verdict.value ? CONCLUSION_META[verdict.value.conclusion] : null))

const visibleRows = computed(() => {
  if (!verdict.value) return []
  if (!verdictFilter.value) return verdict.value.rows
  // 「待确认」只筛真正需要人工确认的条目；「后续环节」（如知情同意签署）不属于此类
  if (verdictFilter.value === 'na') {
    return verdict.value.rows.filter(r => r.verdict === 'na' && r.blocking !== false)
  }
  return verdict.value.rows.filter(r => r.verdict === verdictFilter.value)
})

function selectPatient(id) {
  currentId.value = id
  verdictFilter.value = ''
  const p = patients.value.find(x => x.patientId === id)
  if (p) {
    logAudit({ ...who(), action: '查看患者病历', target: `${maskNo(p.patientId)} ${p.maskedName}`, detail: `${p.diagnosis}（${p.icd10}）· ${p.source} · 脱敏展示` })
  }
}
let aiTimer = null
onBeforeUnmount(() => { if (aiTimer !== null) window.clearTimeout(aiTimer) })
function runAi() {
  const context = captureScreening('analysis')
  if (operationError(context)) return ElMessage.warning('患者或纳排标准不可用，请重新选择')
  if (aiTimer !== null) window.clearTimeout(aiTimer)
  analyzing.value = true
  aiTimer = window.setTimeout(() => {
    aiTimer = null
    analyzing.value = false
    if (!operationError(context) && current.value && verdict.value) {
      const meta = CONCLUSION_META[verdict.value.conclusion]
      logAudit({ ...who(), action: '入排判定', target: `${maskNo(current.value.patientId)} ${current.value.maskedName}`, detail: `综合符合度 ${verdict.value.score}%，结论：${meta.short}（${verdict.value.pendingCount} 项需人工）` })
    }
  }, 700)
}

/* ---------- 副作用：必须放在所有 computed 之后 ----------
 * ⚠️ watch(threshold, ...) 会在 setup 阶段立刻读一次源值，
 *    放在 threshold / verdictMap / activeGroup 声明之前会触发 TDZ。 */

/** 把分流结果提示出来（仅在用户主动改阈值时用） */
function notifyDisposition({ excluded, pushed }) {
  if (!excluded && !pushed) return
  const parts = []
  if (pushed) parts.push(`自动推送 ${pushed} 人至「待我审核」`)
  if (excluded) parts.push(`自动排除 ${excluded} 人（硬性未满足）`)
  ElMessage.info(`按匹配阈值${parts.join('，')}`)
}

onMounted(() => {
  // Reopening the workbench must not silently requeue a reviewed candidate.
  patients.value.forEach(patient => {
    const existing = candidates.value.find(row => row.patientId === patient.patientId && candidateInScope(row, props.projectNo, props.standalone))
    if (!existing) return
    patient.queue = 'transferred'
    patient.disposition = existing.status === '待审核' ? 'recommended' : 'reviewed'
    patient.dispositionReason = existing.status
    patient.dispositionAt = existing.reviewedAt || existing.addedAt || ''
    patient.dispositionBy = existing.reviewer || AUTO_OPERATOR
  })
  const r = applyThresholdDisposition()
  // 分流走的患者可能正是当前查看的那位，把选中项切到剩下的第一位
  if (r.excluded || r.pushed) afterTransfer()
  /* ⚠️ 挂载时**不弹 toast**：ElMessage 固定在顶部居中（y≈16~54），
   *    会盖住 42px 高的顶部导航约 3 秒 —— 刚进页面就切模块会点不动。
   *    分流结果已由页头「阈值分流说明」常驻展示，并写入审计留痕。 */
})
// 条件组（阈值）变更后重算分流，并给出提示
watch(threshold, () => notifyDisposition(applyThresholdDisposition()))
</script>

<template>
  <PageFrame class="screening-view">
    <PageHeader title="患者筛选工作台" />
    <div class="screening-demo-entry">
      <slot name="handoff" />
      <el-button v-if="standalone" type="primary" @click="emit('open-prescreen')">小样本预筛</el-button>
      <el-button @click="emit('open-evidence')">预筛证据演示</el-button>
    </div>
    <!-- 项目外：先选方案，再用该方案当前启用的纳排标准筛 -->
    <div v-if="standalone" class="screening-proto-bar">
      <span class="screening-proto-label">筛选方案</span>
      <el-select v-model="activeProtoId" size="small" filterable placeholder="选择方案" style="width: 320px">
        <el-option v-for="p in standaloneProtos" :key="p.id" :label="`${p.protocolNo} · ${p.indication || '—'}`" :value="p.id" />
      </el-select>
      <span class="screening-proto-criteria">
        纳排标准：
        <template v-if="protoActiveGroup">
          <el-tag type="success" effect="plain" size="small" style="margin-right:6px">使用中</el-tag>{{ protoActiveGroup.name }}
        </template>
        <el-tag v-else type="warning" effect="plain" size="small">该方案尚未启用</el-tag>
      </span>
      <el-button v-if="screeningEditable" size="small" type="primary" :icon="VideoPlay" @click="recruitVisible = true">执行招募</el-button>
    </div>

    <el-alert title="合成样本 · 本地规则演示，未接入真实病历或模型；结果须由研究团队核对。" type="info" :closable="false" show-icon />
    <el-alert v-if="activeGroup && !threshold.valid" title="示例分流阈值缺失或无效，自动分流已暂停，需人工核对。" type="warning" :closable="false" show-icon />
    <el-alert
      v-if="criteriaBlocked"
      type="warning"
      :closable="false"
      show-icon
      :title="criteriaBlocked"
      class="screening-blocked"
    />

    <div class="screening-layout">
      <!-- 待筛患者 -->
      <div class="screening-side">
        <div class="screening-side-head">
          <strong>{{ queueFilter === 'screening' ? '待筛患者' : '已转出患者' }}</strong>
          <span>{{ visiblePatients.length }} 人</span>
          <span v-if="queueFilter === 'screening'" class="screening-side-counts">
            <i class="c-pass">符合 {{ listCounts.pass }}</i>
            <i class="c-pending">待确认 {{ listCounts.pending }}</i>
            <i class="c-disq">不符合 {{ listCounts.disq }}</i>
          </span>
        </div>
        <div class="screening-queue-tabs">
          <el-button size="small" :type="queueFilter === 'screening' ? 'primary' : 'default'" :aria-pressed="queueFilter === 'screening'" @click="setQueue('screening')">待筛 {{ queueCounts.screening }}</el-button>
          <el-button size="small" :type="queueFilter === 'transferred' ? 'primary' : 'default'" :aria-pressed="queueFilter === 'transferred'" @click="setQueue('transferred')">已转出 {{ queueCounts.transferred }}</el-button>
        </div>
        <!-- 就诊类型筛选：待筛 / 已转出 两个队列都支持 -->
        <div class="screening-source-filter">
          <el-button size="small" :type="sourceFilter === '' ? 'primary' : 'default'" :aria-pressed="sourceFilter === ''" @click="setSourceFilter('')">全部 {{ sourceCounts.all }}</el-button>
          <el-button size="small" :type="sourceFilter === '住院' ? 'primary' : 'default'" :aria-pressed="sourceFilter === '住院'" @click="setSourceFilter('住院')">住院 {{ sourceCounts.inpatient }}</el-button>
          <el-button size="small" :type="sourceFilter === '门诊' ? 'primary' : 'default'" :aria-pressed="sourceFilter === '门诊'" @click="setSourceFilter('门诊')">门诊 {{ sourceCounts.outpatient }}</el-button>
        </div>

        <!-- 时间段查询：待筛按抽取时间，已转出按推送时间；默认当日 -->
        <div class="screening-date-filter">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            unlink-panels
            size="small"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
          <span class="screening-date-hint">
            {{ queueFilter === 'transferred' ? '按推送时间' : '按抽取时间' }} · 默认覆盖数据日期，清空可看全部
          </span>
        </div>

        <!-- 阈值分流说明：让人知道「没出现的患者去哪了」 -->
        <div v-if="queueFilter === 'screening' && (outsideCounts.below || outsideCounts.auto || outsideCounts.excluded)" class="screening-threshold-note">
          匹配阈值 {{ threshold.low }}% ~ {{ threshold.high }}%：
          <b v-if="outsideCounts.below">低于 {{ threshold.low }}% 的 {{ outsideCounts.below }} 人不进入工作台</b>
          <span v-if="outsideCounts.below && (outsideCounts.auto || outsideCounts.excluded)">；</span>
          <b v-if="outsideCounts.excluded">存在硬性未满足的 {{ outsideCounts.excluded }} 人已自动排除</b>
          <span v-if="outsideCounts.excluded && outsideCounts.auto">；</span>
          <b v-if="outsideCounts.auto">高于 {{ threshold.high }}% 且无需人工处理的 {{ outsideCounts.auto }} 人已自动进入「待我审核」</b>
        </div>
        <div class="screening-patient-list">
          <el-button text :aria-pressed="p.patientId === currentId"
            v-for="p in pagedListRows"
            :key="p.patientId"
            class="screening-patient-item"
            :class="['is-' + p.conclusion, { active: p.patientId === currentId }]"
            @click="selectPatient(p.patientId)"
          >
            <span class="screening-patient-avatar">{{ p.maskedName.slice(0, 1) }}</span>
            <span class="screening-patient-info">
              <b>{{ p.maskedName }} <em>{{ p.age }}/{{ p.sex }}</em></b>
              <i>{{ p.diagnosis }} · 符合度 {{ p.score }}%</i>
              <span class="screening-patient-time">{{ timeOf(p).label }} {{ timeOf(p).value }}</span>
            </span>
            <span class="screening-patient-side">
              <el-tag size="small" effect="plain" :type="p.source === '住院' ? 'primary' : 'info'">{{ p.source }}</el-tag>
              <el-tag v-if="p.queue === 'transferred'" size="small" effect="plain" :type="(p.disposition === 'recommended' || p.disposition === 'auto') ? 'success' : 'danger'">
                {{ p.disposition === 'auto' ? '自动推荐' : p.disposition === 'recommended' ? '已推荐' : p.disposition === 'reviewed' ? '已审核' : '已排除' }}
              </el-tag>
              <el-tag v-else-if="p.conclusion" size="small" effect="plain" :type="CONCLUSION_META[p.conclusion].type">{{ CONCLUSION_META[p.conclusion].short }}</el-tag>
              <el-tag v-else size="small" effect="plain" type="info">未判定</el-tag>
            </span>
          </el-button>
        </div>
        <div v-if="!visiblePatients.length && queueBase.length" class="screening-empty-filter">
          <span>当前筛选条件下没有患者。</span>
          <el-button link type="primary" @click="clearPatientFilters">清除日期和来源筛选</el-button>
        </div>
        <PaginationScrollRegion v-if="listRows.length > 10" class="screening-pager" label="患者筛选">
          <el-pagination
            v-model:current-page="currentPage"
            v-model:page-size="pageSize"
            :page-sizes="[10, 20, 50]"
            :total="listRows.length"
            layout="total, sizes, prev, pager, next"
            small
            background
          />
        </PaginationScrollRegion>
      </div>

      <!-- 患者详情 -->
      <div class="screening-main" v-if="current && verdict">
        <div class="screening-banner">
          <div class="screening-banner-lead">
            <span class="screening-banner-avatar">{{ current.maskedName.slice(0, 1) }}</span>
            <div>
              <b>{{ current.maskedName }}</b>
              <span>{{ maskNo(current.patientId) }} · {{ current.age }} 岁 {{ current.sex }} · {{ current.source }}</span>
              <span>{{ current.diagnosis }}（{{ current.icd10 }}）· {{ maskNo(current.hospitalNo) }}</span>
            </div>
          </div>
          <div class="screening-banner-actions">
            <el-button v-if="screeningEditable" size="small" :icon="Refresh" :loading="analyzing" @click="runAi">刷新示例字段</el-button>
            <el-button v-if="screeningEditable" size="small" type="primary" :icon="MagicStick" :loading="analyzing" @click="runAi">规则判定</el-button>
            <el-button v-if="screeningEditable && canEnroll" size="small" type="success" @click="transferEnroll">推荐至审核</el-button>
            <el-button v-if="screeningEditable && canExclude" size="small" type="danger" plain @click="openExclude">排除</el-button>
          </div>
        </div>

        <!-- 已转出：显示去向与撤回 -->
        <div v-if="current.queue !== 'transferred' && withdrawn(current)" class="screening-disposition">
          已撤回，当前会话不会再次自动分流；可人工核对后推荐或排除。
        </div>
        <div v-if="current.queue === 'transferred'" class="screening-disposition" :class="current.disposition">
          <template v-if="candidateChanged">
            <b>候选已审核、缺失或存在重复记录，请前往审核记录核对。</b>
          </template>
          <template v-else>
          <b>该患者已{{
            current.disposition === 'auto' ? '按匹配阈值自动推送至「待我审核」，待 PI 确认后转入试验参与者管理'
            : (current.disposition === 'recommended' ? '推荐至招募审核，待 PI 确认后转入试验参与者管理' : current.disposition === 'reviewed' ? `审核（${current.dispositionReason}）` : '排除')
          }}，不在待筛队列</b>
          <span>
            {{ current.disposition === 'excluded' && current.dispositionReason ? `排除原因：${current.dispositionReason} · ` : '' }}
            {{ current.dispositionBy }} · {{ current.dispositionAt }}
          </span>
          <el-button v-if="screeningEditable && current.disposition !== 'reviewed'" link type="primary" size="small" @click="revokeTransfer(current)">撤回并放回待筛</el-button>
          </template>
        </div>

        <!-- 结构化 -->
        <div class="ai-panel">
          <div class="ai-panel-head">
            <el-icon class="ai-panel-icon"><MagicStick /></el-icon>
            <strong>合成样本字段</strong>
            <span>本地示例，未调用模型抽取</span>
          </div>
          <div class="ai-panel-body">
            <div class="ai-field-chips">
              <span
                v-for="f in fields"
                :key="f.k"
                class="ai-field-chip"
                :class="{ low: f.conf < 70 }"
              >
                {{ f.k }}：{{ f.v }}
              </span>
            </div>
            <div class="ai-summary">
              <el-icon><MagicStick /></el-icon>
              <span>
                患者为 <b>{{ current.diagnosis }}</b>（{{ current.icd10 }}），
                年龄 {{ current.age }} 岁，检验 eGFR {{ current.labs?.eGFR ?? '—' }} / ALT {{ current.labs?.ALT ?? '—' }} / HGB {{ current.labs?.HGB ?? '—' }}，
                用药史：{{ (current.medications || []).join('、') || (current.medicationsRecorded === true ? '明确记录无用药' : '未记录，待复核') }}。
              </span>
            </div>
          </div>
        </div>

        <!-- 结论：没有可用标准时 verdict 为 null，整块不渲染（项目外未启用标准就是这种情况） -->
        <div v-if="verdict" class="ai-conclusion" :class="`is-${verdict.conclusion}`">
          <div class="ai-conclusion-icon">
            <el-icon v-if="verdict.conclusion === 'pass'"><CircleCheck /></el-icon>
            <el-icon v-else-if="verdict.conclusion === 'disq'"><CircleClose /></el-icon>
            <el-icon v-else><Warning /></el-icon>
          </div>
          <div class="ai-conclusion-main">
            <strong>{{ meta?.text }}</strong>
            <span>{{ meta?.hint }}</span>
            <span v-if="verdict.fails?.length" class="ai-conclusion-fails">
              关键不符项：{{ verdict.fails.map(f => f.text).join('；') }}
            </span>
          </div>
          <div class="ai-conclusion-score">
            <span>综合符合度</span>
            <b>{{ verdict.score }}%</b>
          </div>
        </div>

        <!-- 逐条判定 -->
        <div class="screening-table-card">
          <div class="screening-table-head">
            <div class="screening-filter">
              <el-button size="small" :type="verdictFilter === '' ? 'primary' : 'default'" :aria-pressed="verdictFilter === ''" @click="verdictFilter = ''">全部</el-button>
              <el-button size="small" :type="verdictFilter === 'ok' ? 'primary' : 'default'" :aria-pressed="verdictFilter === 'ok'" @click="verdictFilter = 'ok'">命中</el-button>
              <el-button size="small" :type="verdictFilter === 'no' ? 'primary' : 'default'" :aria-pressed="verdictFilter === 'no'" @click="verdictFilter = 'no'">未命中</el-button>
              <el-button size="small" :type="verdictFilter === 'na' ? 'primary' : 'default'" :aria-pressed="verdictFilter === 'na'" @click="verdictFilter = 'na'">待确认</el-button>
            </div>
            <el-tag size="small" effect="plain">逐条判定 · {{ activeGroup?.name || '未启用标准' }}</el-tag>
          </div>
          <TableScrollRegion label="入排标准逐条判定">
          <el-table data-ctms-table-id="f7385843-1"
            :data="visibleRows"
            border
            stripe
            size="small"
            class="project-display-table screening-verdict-table"
            max-height="360"
          >
            <el-table-column label="类型" width="72" align="center">
              <template #default="scope">
                <el-tag :type="scope.row.side === 'inc' ? 'success' : 'danger'" effect="plain" size="small">
                  {{ scope.row.side === 'inc' ? '纳入' : '排除' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="text" label="标准" width="200" fixed="left" show-overflow-tooltip />
            <el-table-column prop="evidence" label="证据 / 说明" min-width="260" show-overflow-tooltip />
            <el-table-column label="权重" width="72" align="center">
              <template #default="scope">{{ scope.row.weight }}</template>
            </el-table-column>
            <el-table-column label="规则判定" width="122" align="center" fixed="right">
              <template #default="scope">
                <div class="screening-verdict-cell">
                  <el-tag :type="verdictTagType(scope.row)" effect="plain" size="small">{{ verdictText(scope.row) }}</el-tag>
                  <el-tooltip
                    v-if="scope.row.waived"
                    :content="`豁免理由：${scope.row.waiverReason} · ${scope.row.waiverBy} ${scope.row.waiverAt}`"
                    placement="top"
                  >
                    <el-tag type="warning" effect="plain" size="small">已豁免</el-tag>
                  </el-tooltip>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="人工处理" width="172" align="center" fixed="right">
              <template #default="scope">
                <span v-if="screeningEditable && current.queue !== 'transferred' && ((scope.row.verdict === 'na' && scope.row.blocking !== false) || scope.row.waived || scope.row.confirmed || (scope.row.verdict === 'no' && scope.row.waivable !== false))" class="screening-action-context">{{ scope.row.text }}</span>
                <span v-if="!screeningEditable" class="screening-op-none">只读</span>
                <span v-else-if="current.queue === 'transferred'" class="screening-op-none">已转出</span>
                <template v-else-if="scope.row.verdict === 'na' && scope.row.blocking !== false">
                  <el-button link type="success" size="small" :aria-label="`确认患者 ${maskNo(current.patientId)} 的标准 ${scope.row.text} ${reviewLabel(scope.row, 'ok')}`" @click.stop="confirmRow(scope.row, 'ok')">确认{{ reviewLabel(scope.row, 'ok') }}</el-button>
                  <el-button link type="danger" size="small" :aria-label="`确认患者 ${maskNo(current.patientId)} 的标准 ${scope.row.text} ${reviewLabel(scope.row, 'no')}`" @click.stop="confirmRow(scope.row, 'no')">确认{{ reviewLabel(scope.row, 'no') }}</el-button>
                </template>
                <el-button
                  v-else-if="scope.row.waived"
                  link type="info" size="small"
                  :aria-label="`撤销患者 ${maskNo(current.patientId)} 的标准 ${scope.row.text} 豁免`"
                  @click.stop="undoWaive(scope.row)"
                >已豁免 · 撤销</el-button>
                <!-- 人工确认过的只给撤销：刚确认为「未命中」又立刻豁免会自相矛盾 -->
                <el-button
                  v-else-if="scope.row.confirmed"
                  link type="info" size="small"
                  :aria-label="`撤销患者 ${maskNo(current.patientId)} 的标准 ${scope.row.text} 人工确认`"
                  @click.stop="undoConfirm(scope.row)"
                >已人工确认 · 撤销</el-button>
                <el-button
                  v-else-if="scope.row.verdict === 'no' && scope.row.waivable !== false"
                  link type="warning" size="small"
                  :aria-label="`豁免患者 ${maskNo(current.patientId)} 的标准 ${scope.row.text}`"
                  @click.stop="openWaive(scope.row)"
                >豁免</el-button>
                <span v-else class="screening-op-none">—</span>
              </template>
            </el-table-column>
          </el-table>
          </TableScrollRegion>
        </div>
      </div>
    </div>
  </PageFrame>
  <!-- 排除待筛患者 -->
  <el-dialog :model-value="excludeVisible" :before-close="closeExclude" @update:model-value="excludeVisible = $event" title="排除待筛患者" width="620px" append-to-body>
    <el-alert v-if="!excludeAllowed" title="患者、判定、项目或角色已变化，请关闭后重新打开" type="warning" :closable="false" />
    <div v-show="excludeAllowed">
    <div v-if="current" class="waive-target">
      <div><span>患者</span><b>{{ current.maskedName }} · {{ maskNo(current.patientId) }}</b></div>
      <div><span>判定结论</span><b>{{ meta?.text }}（综合符合度 {{ verdict?.score }}%）</b></div>
    </div>
    <el-alert type="error" :closable="false" show-icon class="waive-note">
      <template #title>排除后该患者将移出待筛队列</template>
      <span>排除记录会保留在「已转出」中，可随时撤回；请填写排除原因，将写入审计留痕。</span>
    </el-alert>
    <el-form label-width="88px">
      <el-form-item label="排除原因" required>
        <el-input
          v-model="excludeReason"
          type="textarea" :rows="4" maxlength="300" show-word-limit
          placeholder="如：不符合 ICD-10 诊断要求；或患者拒绝参与…"
        />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="closeExclude">取消</el-button>
      <el-button type="danger" :disabled="!excludeAllowed || !excludeReason.trim()" @click="submitExclude">确认排除</el-button>
    </template>
  </el-dialog>

  <!-- 豁免入排标准 -->
  <el-dialog :model-value="waiveVisible" :before-close="closeWaive" @update:model-value="waiveVisible = $event" title="豁免入排标准" width="640px" append-to-body>
    <el-alert v-if="!waiveAllowed" title="患者、标准、项目或角色已变化，请关闭后重新打开" type="warning" :closable="false" />
    <div v-show="waiveAllowed">
    <div v-if="waiveRow" class="waive-target">
      <div><span>患者</span><b>{{ current?.maskedName }} · {{ maskNo(current?.patientId) }}</b></div>
      <div><span>标准</span><b>{{ waiveRow.text }}</b></div>
      <div><span>规则判定</span><b>{{ waiveRow.evidence }}</b></div>
    </div>
    <el-alert type="warning" :closable="false" show-icon class="waive-note">
      <template #title>豁免由研究者负责，且须在方案允许范围内</template>
      <span>豁免即视为该条标准不再阻塞入组；请填写具体理由（将写入审计留痕，供监查与核查追溯）。</span>
    </el-alert>
    <el-form label-width="88px">
      <el-form-item label="豁免理由" required>
        <el-input
          v-model="waiveReason"
          type="textarea" :rows="4" maxlength="300" show-word-limit
          placeholder="如：患者某项指标略超方案上限，经 PI 评估临床获益大于风险，已与申办方沟通并获认可…"
        />
      </el-form-item>
    </el-form>
    </div>
    <template #footer>
      <el-button @click="closeWaive">取消</el-button>
      <el-button type="primary" :disabled="!waiveAllowed || !waiveReason.trim()" @click="submitWaive">确认豁免</el-button>
    </template>
  </el-dialog>

    <!-- 执行招募（共享组件） -->
    <RecruitDialog v-model="recruitVisible" :protocol="activeProto" :criteria="protoActiveGroup" :available="screeningEditable" />
</template>

<style scoped>
.screening-demo-entry { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-bottom: 10px; }
.screening-demo-entry :deep(.el-button) { margin-left: 0; }
.screening-proto-bar {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 14px; margin-bottom: 10px;
  background: #fff; border: 1px solid #e6e6e7; border-radius: 6px;
}
.screening-proto-label { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #50505b; white-space: nowrap; }
.screening-proto-criteria { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #50505b; margin-left: auto; }
.screening-blocked { margin-bottom: 10px; }
.screening-view { height: 100%; min-height: 0; overflow: auto; }
.screening-layout { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 12px; align-items: start; }

.screening-side { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.screening-empty-filter { padding: 16px; color: var(--ctms-text-2); font-size: 13px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.screening-side-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 12px; border-bottom: 1px solid #e6e6e7;
}
.screening-side-head strong { font-size: 13px; color: #24242d; }
.screening-side-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.screening-date-filter { padding: 6px 10px 2px; }
.screening-threshold-note {
  margin: 4px 10px 8px; padding: 6px 9px; border-radius: 4px;
  background: #f4f7fb; border: 1px solid #d9e3f0;
  font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #4a5a6b;
}
.screening-threshold-note b { color: #1c66ad; font-weight: 600; }
.screening-pager { padding: 8px 10px; border-top: 1px solid var(--ctms-border); overflow-x: auto; justify-content: flex-start; }
.screening-pager :deep(.el-pagination) { flex: 0 0 auto; }
.screening-source-filter { display: flex; gap: 6px; padding: 9px 11px; border-bottom: 1px solid #f1f1f2; }
.screening-source-filter > .el-button { margin-left: 0; min-width: 0; }
.screening-patient-list { max-height: calc(100vh - 250px); overflow: auto; }
.screening-verdict-table :deep(.el-table__row) { cursor: default; }
.screening-op-none { color: #b4b7be; }
.screening-action-context { display: none; }
.screening-verdict-cell { display: flex; flex-direction: column; align-items: center; gap: 3px; }
.waive-target { display: flex; flex-direction: column; gap: 7px; padding: 11px 13px; background: #f7f7f8; border-radius: 6px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); }
.waive-target > div { display: flex; gap: 10px; }
.waive-target span { flex: 0 0 62px; color: var(--ctms-text-2); }
.waive-target b { color: #24242d; font-weight: 600; }
.waive-note { margin: 12px 0; }

.screening-queue-tabs { display: flex; gap: 6px; padding: 9px 11px; border-bottom: 1px solid #f1f1f2; }
.screening-queue-tabs > .el-button { margin-left: 0; min-width: 0; }
.screening-disposition {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  margin-bottom: 10px; padding: 10px 13px; border-radius: 6px; font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.screening-disposition b { font-weight: 600; }
.screening-disposition span { color: inherit; opacity: .8; }
/* disposition 只有 recommended / auto / excluded 三种，别再用不存在的 enrolled */
.screening-disposition.recommended,
.screening-disposition.auto { background: #e6f1e4; border: 1px solid #cfe4ca; color: #4e7a2a; }
.screening-disposition.excluded { background: #f4e4e8; border: 1px solid #e8ccd4; color: #9b3a3a; }
.screening-patient-item {
  width: 100%; display: flex; align-items: center; gap: 9px;
  padding: 9px 11px; border: 0; border-bottom: 1px solid #f1f1f2;
  background: transparent; cursor: pointer; text-align: left;
}
.screening-patient-item:hover { background: #f7f7f8; }
.screening-patient-item.active { background: #f0f6ff; box-shadow: inset 3px 0 0 #0066f2; }
/* 判定结论：左侧色条 + 淡背景，列表里一眼可辨 */
.screening-patient-item.is-pass { box-shadow: inset 3px 0 0 var(--el-color-success); }
.screening-patient-item.is-pending { box-shadow: inset 3px 0 0 #d69e00; }
.screening-patient-item.el-button { height: auto; margin-left: 0; }
.screening-patient-item :deep(> span) { display: flex; width: 100%; min-width: 0; align-items: center; gap: var(--space-2); }
.screening-patient-item.is-disq { box-shadow: inset 3px 0 0 #a01838; }
.screening-patient-item.is-pass:hover { background: #f4fbf6; }
.screening-patient-item.is-pending:hover { background: #fffaf0; }
.screening-patient-item.is-disq:hover { background: #fef6f6; }
.screening-patient-item.is-pass.active { background: #f0faf3; box-shadow: inset 3px 0 0 var(--el-color-success); }
.screening-patient-item.is-pending.active { background: #fff8ec; box-shadow: inset 3px 0 0 #d69e00; }
.screening-patient-item.is-disq.active { background: #fef3f3; box-shadow: inset 3px 0 0 #a01838; }
.screening-patient-side { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex: 0 0 auto; }
.screening-side-counts { display: flex; gap: 7px; }
.screening-side-counts i { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.screening-side-counts .c-pass { color: #4e9a6a; }
.screening-side-counts .c-pending { color: #b8801f; }
.screening-side-counts .c-disq { color: #d75d5d; }
.screening-patient-avatar {
  width: 30px; height: 30px; flex: 0 0 30px; border-radius: 8px;
  background: #eaf0ff; color: #0066f2; font-weight: 700; font-size: 12px;
  display: flex; align-items: center; justify-content: center;
}
.screening-patient-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.screening-patient-info b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.screening-patient-info b em { font-style: normal; font-weight: 400; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); }
.screening-patient-info i { font-style: normal; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.screening-patient-time { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #b3b8bf; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.screening-date-hint { display: block; margin-top: 4px; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: #b3b8bf; }

.screening-main { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.screening-banner {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  background: var(--ctms-fill);
  border: 1px solid #e6e6e7; border-radius: 6px; padding: 12px 14px;
}
.screening-banner-lead { display: flex; align-items: center; gap: 11px; }
.screening-banner-avatar {
  width: 42px; height: 42px; border-radius: 10px; color: #fff; font-size: 16px; font-weight: 700;
  background: var(--ctms-primary);
  display: flex; align-items: center; justify-content: center;
}
.screening-banner-lead > div { display: flex; flex-direction: column; gap: 2px; }
.screening-banner-lead b { font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body); color: #24242d; }
.screening-banner-lead span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.screening-banner-actions { display: flex; gap: 8px; }

.ai-panel { background: linear-gradient(180deg, #faf8ff, #fdfdff); border: 1px solid #e4e0fb; border-radius: 6px; }
.ai-panel-head { display: flex; align-items: center; gap: 7px; padding: 10px 13px; border-bottom: 1px solid #ece7fb; }
.ai-panel-head strong { font-size: 13px; color: #24242d; }
.ai-panel-head span { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.ai-panel-icon { color: #7c5cf0; }
.ai-panel-conf { margin-left: auto; }
.ai-panel-body { padding: 12px 13px; }
.ai-field-chips { display: flex; flex-wrap: wrap; gap: 7px; }
.ai-field-chip {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 10px; border-radius: 20px; font-size: 12px;
  background: #0066f2; color: #fff;
}
.ai-field-chip.low { background: #fdf2df; color: #a5680a; border: 1px solid #f0dcb4; }
.ai-field-chip em { font-style: normal; font-size: var(--ctms-fs-aux); opacity: 0.85; }
.ai-summary {
  display: flex; gap: 8px; margin-top: 11px; padding: 10px 12px;
  border-radius: 6px; background: rgba(124, 92, 240, 0.07); color: #4a3f7a;
  font-size: var(--ctms-fs-body); line-height: var(--ctms-lh-body);
}
.ai-summary .el-icon { margin-top: 3px; color: #7c5cf0; }

.ai-conclusion {
  display: flex; align-items: center; gap: 12px; padding: 13px 15px;
  border: 1px solid #e6e6e7; border-radius: 6px; background: #f7f7f8;
}
.ai-conclusion.is-pass { background: #e6f1e4; border-color: #cfe4ca; }
.ai-conclusion.is-pending { background: #fbf4e2; border-color: #f0e3bd; }
.ai-conclusion.is-disq { background: #f4e4e8; border-color: #e8ccd4; }
.ai-conclusion-icon { font-size: 26px; display: flex; }
.ai-conclusion.is-pass .ai-conclusion-icon { color: var(--el-color-success); }
.ai-conclusion.is-pending .ai-conclusion-icon { color: #d69e00; }
.ai-conclusion.is-disq .ai-conclusion-icon { color: #a01838; }
.ai-conclusion-main { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.ai-conclusion-main strong { font-size: 14px; color: #24242d; }
.ai-conclusion-main span { font-size: 12px; color: var(--ctms-text-2); line-height: 1.5; }
.ai-conclusion-fails { color: #a01838 !important; }
.ai-conclusion-score { text-align: right; }
.ai-conclusion-score span { display: block; font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
.ai-conclusion-score b { font-size: 24px; color: #24242d; }

.screening-table-card { background: #fff; border: 1px solid #e6e6e7; border-radius: 6px; overflow: hidden; }
.screening-table-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: 9px 12px; border-bottom: 1px solid #e6e6e7;
}
.screening-filter { display: flex; gap: 6px; }
.screening-filter > .el-button { margin-left: 0; min-width: 0; }
@media (min-width: 1025px) and (max-width: 1440px) {
  .screening-layout { grid-template-columns: 240px minmax(0, 1fr); }
}
@media (max-width: 1024px) {
  .screening-layout { grid-template-columns: minmax(0, 1fr); }
  .screening-patient-list { max-height: 280px; }
  .screening-proto-bar, .screening-banner, .screening-table-head { flex-wrap: wrap; }
  .screening-banner-actions, .screening-filter { flex-wrap: wrap; }
}
@media (max-width: 767px) {
  .screening-action-context { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); white-space: normal; overflow-wrap: anywhere; }
  .screening-proto-bar > .el-select { max-width: 100%; }
  .screening-proto-criteria { margin-left: 0; }
  .screening-pager { overflow-x: auto; }
  .ai-panel-head, .ai-conclusion { flex-wrap: wrap; }
  .ai-conclusion-main { min-width: 0; }
}
</style>
