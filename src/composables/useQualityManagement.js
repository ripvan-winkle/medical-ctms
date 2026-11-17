import { computed, ref } from 'vue'
import { downloadCsv as exportCsv } from '../utils/csvExport.js'
import { nowText } from '../utils/datetime.js'
import { ElMessage } from 'element-plus'
import {
  qualityPlans as initialPlans,
  monitoringFlow,
  buildSdvRows,
  buildAuditItems,
  auditFlow,
  AUDIT_ACTIONS,
  qualityProblemCatalog as initialProblemCatalog,
  qualityProjectRows,
  qualityRows,
  qualitySopTemplates
} from '../data/qualityManagement.js'
import { useWorkspaceProject } from './useWorkspaceProject.js'
import { replaceProjectPlans } from '../utils/qualityPlanScope.js'
import { reconcileMonitoringSdv } from '../utils/monitoringSdv.js'
import { mergeChecklistIssues } from '../utils/checklistIssueMerge.js'
// 质控的「核查阶段」与里程碑名称必须同源：里程碑达成后按 checkStage === 里程碑名称
// 自动生成质控任务，两处各写一套名称就会永远匹配不上
import { MILESTONE_DEFS } from '../data/milestones.js'
import { logQualityAudit } from '../data/qualityAudit.js'
import { visitRows } from '../data/visitManagement.js'
import { drugInventoryRows } from '../data/drugManagement.js'

/**
 * 质控管理共享状态
 *
 * 质控管理拆成 8 个子视图后需共享同一份数据（任务/计划/问题目录），
 * 因此把数据 ref 放模块级做单例，依赖路由的 computed 放 useQualityManagement() 内。
 *
 * ⚠️ 不要把 useWorkspaceProject()（内部用 useRoute()）放到模块顶层，
 * 脱离组件 setup 会拿到 undefined 并整页白屏。
 */
const plans = ref(initialPlans.map(x => ({ ...x })))
const problemCatalog = ref(initialProblemCatalog.map(x => ({ ...x })))

/* ---------------- 派生辅助（与路由无关） ---------------- */

function templateFor(row) {
  const plan = initialPlans.find(x => x.projectNo === row.projectNo && x.qualityType === row.qualityType && x.checkStage === row.checkStage)
  if (plan) return plan.sopTemplateId
  // 监查走 SDV 源数据核查、稽查走稽查检查表（按主题 + 依据），都不套 SOP Checklist
  if (row.qualityType === '监查' || row.qualityType === '稽查') return ''
  if (row.qualityType === '专项质控') return 'SOP-QC-FIRST'
  return 'SOP-QC-GENERAL'
}
function planFor(row) {
  return initialPlans.find(x => x.projectNo === row.projectNo && x.qualityType === row.qualityType && x.checkStage === row.checkStage)?.planNo || ''
}
function buildChecklist(templateId, row) {
  const template = qualitySopTemplates.find(x => x.id === templateId)
  const items = template?.items || []
  return items.map((item, index) => {
    let result = '未核查'
    if (row.status === '已关闭') result = index === items.length - 1 && row.issueCount ? '不适用' : '符合'
    else if (row.issueCount && index === 0) result = '不符合'
    else if (['整改中', '待回复', '待整改', '已逾期'].includes(row.status) && index < 3) result = '符合'
    return { ...item, result, remark: result === '不符合' ? (row.issueContent || '发现质控问题') : '' }
  })
}

/** 问题等级排序，用于取「最高等级」 */
const LEVEL_RANK = { '重大': 3, '一般': 2, '提示': 1 }

/** 问题条目的默认状态（任务状态落在这些值上时，问题沿用；否则按「待整改」） */
const ISSUE_OPEN_STATUS = ['待整改', '整改中', '待回复', '已逾期', '已关闭', '待审批', '已退回']

let __issueSeq = 0
/** 问题条目唯一 id —— 回复/跟踪都按它定位到具体某一条问题 */
function newIssueUid() {
  return 'q' + Date.now().toString(36) + (__issueSeq++).toString(36)
}

/**
 * 由 issueItems 统一派生任务的汇总字段。
 *
 * 问题有两个来源，都写进同一个 issueItems：
 *   · checklist —— 执行 Checklist 时由「不符合」项自动生成
 *   · manual    —— 「登记问题」手工追加
 * 汇总口径只有这一个函数，两个入口不再互相覆盖。
 */
export function syncIssueSummary(row) {
  const items = row.issueItems || []
  row.issueCount = items.length
  if (!items.length) {
    row.issueLevel = ''
    row.issueContent = ''
    return
  }
  row.issueLevel = items.reduce(
    (a, b) => ((LEVEL_RANK[b.level] || 2) > (LEVEL_RANK[a.level] || 2) ? b : a), items[0]
  ).level
  row.issueContent = items
    .map((x, i) => `${i + 1}. [${x.label || '手工'}] ${x.item}${x.remark ? `（${x.remark}）` : ''}`)
    .join('；')

  // 监查的状态由**监查流程**推进（待准备→已确认→进行中→待回复→已关闭），
  // 不按问题的整改进度改写；只在「全部发现项闭环」时把「待回复」收口为「已关闭」。
  if (row.qualityType === '监查' || row.qualityType === '稽查') {
    // 监查「待回复」/ 稽查「CAPA中」→ 全部发现项闭环后自动收口为「已关闭」
    const open = items.filter(x => x.status !== '已关闭')
    const closeFrom = row.qualityType === '监查' ? '待回复' : 'CAPA中'
    if (!open.length && row.status === closeFrom) row.status = '已关闭'
    return
  }

  // 质控任务状态由「未关闭问题」派生 —— 只有全部问题闭环，任务才算已关闭
  const open = items.filter(x => x.status !== '已关闭')
  if (!open.length) row.status = '已关闭'
  else if (open.some(x => x.status === '已逾期')) row.status = '已逾期'
  // 重大问题进入「待审批」闸门（审批通过才进整改），未过审整任务都挂起在审批
  else if (open.some(x => x.status === '待审批')) row.status = '待审批'
  else if (open.some(x => x.status === '已退回')) row.status = '已退回'
  else if (open.some(x => x.status === '待回复')) row.status = '待回复'
  else if (open.some(x => x.status === '整改中')) row.status = '整改中'
  else row.status = '待整改'
}

/**
 * 跨视图筛选：从「质控任务」跳到「整改跟踪」时带上任务编号，
 * 跟踪页据此自动筛选出该任务的全部问题。模块级 ref 才能在两个视图间共享。
 */
const trackTaskNo = ref('')
function focusTrack(taskNo) { trackTaskNo.value = String(taskNo || '') }
function clearTrackFocus() { trackTaskNo.value = '' }

/**
 * 请求跳到「稽查记录」并打开某条稽查的工作台
 *
 * 与 `trackTaskNo` 同一套模式（模块级 ref + 视图 watch，不走路由）：
 * 「整改跟踪」里遇到**稽查发现项**时不能就地整改（会绕过 CAPA 与有效性验证），
 * 改为把用户送到稽查工作台。
 */
const auditFocusNo = ref('')
function focusAudit(taskNo) { auditFocusNo.value = String(taskNo || '') }
function clearAuditFocus() { auditFocusNo.value = '' }

/* ==================================================================
 * 监查（Monitoring）
 *
 * 监查与质控**共用 `records`**（同一张任务表）—— 因为下游闭环完全一样：
 * 发现项 → 问题台账 → 整改回复 → 复核关闭 → 报告 → 审计留痕。
 * 差别只在**上游的检查形态**：质控走 SOP Checklist，监查走
 * **SDV 源数据核查（逐例核对 CRF/EDC 与源文件）+ 监查访视记录**。
 *
 * ⚠️ 原先监查/稽查是独立的一张 `monitoringRecords`（外部来访计划），
 *    结果"接待计划"与"检查记录"两张皮、findings 只是个数字、不进问题台账。
 *    现已并入 records，与质控任务同源。
 * ================================================================== */

const isMonitoring = row => row?.qualityType === '监查'
/** 纯质控任务（阶段/例行/专项）—— 监查、稽查各有独立工作台，不算在内 */
const isQcTask = row => !!row && row.qualityType !== '监查' && row.qualityType !== '稽查'

/** 状态推进按钮的文案（按当前状态给动作名，而不是笼统的"推进"） */
export const MONITORING_ACTIONS = { '待准备': '确认来访', '已确认': '开始监查', '进行中': '结束监查' }

/** SDV 核查项 → 问题台账的分类（复用现有分类口径） */
const SDV_CATEGORY = {
  '知情同意': '知情同意',
  '入排标准': '数据质量',
  '既往用药': '数据质量',
  'AE/SAE': '安全事件',
  '主要疗效指标': '数据质量',
  '研究药物记录': '研究药物'
}

/** 生成监查编号：MON-<年月>-<两位序号>（年月取当前时间，避免写死后过期） */
function nextMonitorNo() {
  const d = new Date()
  const prefix = `MON-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-`
  const used = records.value
    .filter(isMonitoring)
    .map(x => String(x.taskNo || ''))
    .filter(no => no.startsWith(prefix))
    .map(no => Number(no.slice(prefix.length)))
    .filter(n => Number.isFinite(n))
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0')
}

/**
 * 新建 / 编辑监查计划
 * ⚠️ 模块作用域，**不能引用工厂内的 workspaceProjectNo**（会被 emit 吞掉，
 *    表现为"弹窗关了但没数据、也没提示"）⇒ 项目号由调用方通过 payload 传入。
 */
function saveMonitoring(payload) {
  const data = { ...payload }
  if (data.id) {
    const matches = records.value.filter(x => x.id === data.id && x.projectNo === data.projectNo && x.taskNo === data.taskNo && isMonitoring(x))
    if (matches.length !== 1) return false
    const target = matches[0]
    const sdv = reconcileMonitoringSdv(target, data.sdvSubjects || [], data.sdvVisits || [], data.sdvRatio || 30)
    if (!sdv) { ElMessage.warning('所选范围移除了已有核查记录或发现项，请保留这些参与者和访视'); return false }
    const { sdvSubjects, sdvVisits, sdvRatio, ...fields } = data
    Object.assign(target, fields, sdv, { updatedAt: now() })
    target.dueDate = data.monitoring?.plannedDate || target.dueDate
    target.history = target.history || []
    target.history.push({ time: target.updatedAt, action: '编辑监查计划信息', user: target.owner || '中心对接人' })
    ElMessage.success('监查计划已更新')
    return true
  }
  const taskNo = (data.taskNo || '').trim() || nextMonitorNo()
  const subjects = data.sdvSubjects || []
  const visits = data.sdvVisits || []
  const row = {
    id: Date.now(),
    taskNo,
    projectNo: data.projectNo || '',
    projectName: data.projectName || '',
    qualityType: '监查',
    checkStage: data.checkStage || '按监查计划',
    frequency: '按监查计划',
    scope: data.scope || '',
    owner: data.owner || '',
    checker: data.checker || '',
    cra: data.cra || '',
    dueDate: data.monitoring?.plannedDate || '',
    status: '待准备',
    createdAt: now(),
    updatedAt: now(),
    monitoring: { ...(data.monitoring || {}) },
    sdvPlan: subjects.length ? { subjects, visits, ratio: data.sdvRatio || 30 } : null,
    sdvRows: subjects.length && visits.length ? buildSdvRows(taskNo, subjects, visits, false) : [],
    visitRecords: [],
    issueCount: 0,
    issueLevel: '',
    issueContent: '',
    issueItems: [],
    suggestedAction: '',
    response: '',
    reportName: '',
    history: [{
      time: now(),
      action: `创建监查计划（${data.monitoring?.type || '监查'} · ${data.monitoring?.mode || '-'} · ${data.monitoring?.plannedDate || '-'}）`,
      user: data.owner || '中心对接人'
    }]
  }
  records.value.unshift(row)
  logQualityAudit({
    projectNo: row.projectNo,
    operator: row.owner || '中心对接人',
    role: 'CRC',
    action: '新建监查计划',
    target: `${row.taskNo} / ${row.monitoring.type}`,
    detail: `${row.monitoring.sponsor || ''} · ${row.monitoring.executor || ''} · 计划日期 ${row.monitoring.plannedDate || '-'} · 范围：${row.scope}`
  })
  ElMessage.success(`监查计划已创建（${row.taskNo}）`)
  return true
}

/** 删除监查计划（仅限尚未开始执行的） */
function removeMonitoring(row) {
  if (!row) return
  if (!['待准备', '已确认'].includes(row.status)) {
    return ElMessage.warning(`「${row.status}」的监查不可删除，请先关闭或联系质控负责人`)
  }
  records.value = records.value.filter(x => x.id !== row.id)
  logQualityAudit({
    projectNo: row.projectNo, operator: row.owner || '中心对接人', role: 'CRC',
    action: '删除监查计划', target: `${row.taskNo} / ${row.monitoring?.type || ''}`,
    detail: `删除计划：${row.monitoring?.sponsor || ''} · 计划日期 ${row.monitoring?.plannedDate || '-'}`
  })
  ElMessage.success('监查计划已删除')
}

/**
 * 推进监查状态：待准备 → 已确认 → 进行中 → 待回复 → 已关闭
 * 「进行中 → 待回复」由「结束监查」触发：有发现项进待回复，没有则直接关闭。
 * 「待回复 → 已关闭」不在这里点 —— 由问题全部复核关闭后自动收口（见 syncIssueSummary）。
 */
function advanceMonitoring(row) {
  if (!row) return
  const i = monitoringFlow.indexOf(row.status)
  if (i < 0 || i >= monitoringFlow.length - 1) return ElMessage.info('该监查已关闭，无需再推进')
  const from = row.status
  if (from === '待回复') {
    return ElMessage.info('请先在「问题台账 / 整改跟踪」把发现项复核关闭，全部闭环后监查会自动收口为已关闭')
  }
  let next = monitoringFlow[i + 1]
  if (from === '进行中') {
    next = (row.issueItems || []).length ? '待回复' : '已关闭'
    row.monitoring = row.monitoring || {}
    if (!row.monitoring.actualDate) row.monitoring.actualDate = now().slice(0, 10)
  }
  row.status = next
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({
    time: row.updatedAt,
    action: from === '进行中'
      ? `结束监查（SDV ${(row.sdvRows || []).filter(x => x.result && x.result !== '未核对').length} 条已核对，发现项 ${(row.issueItems || []).length} 项）→ ${next}`
      : `状态推进：${from} → ${next}`,
    user: row.checker || row.owner || '中心对接人'
  })
  logQualityAudit({
    projectNo: row.projectNo,
    operator: row.checker || row.owner || '中心对接人',
    role: 'CRA',
    action: '推进监查状态',
    target: `${row.taskNo} / ${row.monitoring?.type || ''}`,
    detail: `${from} → ${next}`
  })
  ElMessage.success(`「${row.taskNo}」已推进到「${next}」`)
}

/* ==================================================================
 * 稽查（Audit）
 *
 * 与质控 / 监查同源（都进 `records`），下游（问题台账 / 整改跟踪 / 关闭 / 报告 / 留痕）完全复用。
 * 上游形态与监查不同，且是 GCP 上最实质的三条：
 *   ① 按**主题**的稽查检查表（不是按数据字段的 SDV），每项带**依据**（法规条款 / SOP 编号）
 *   ② 发现项**必须分级** Critical / Major / Minor
 *   ③ 整改是 **CAPA**（根因 → 纠正 → 预防 → **有效性验证**），验证人不得是整改责任人
 * ================================================================== */

const isAudit = row => row?.qualityType === '稽查'

/** 生成稽查编号：AUD-<年月>-<两位序号> */
function nextAuditNo() {
  const d = new Date()
  const prefix = `AUD-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-`
  const used = records.value
    .filter(isAudit)
    .map(x => String(x.taskNo || ''))
    .filter(no => no.startsWith(prefix))
    .map(no => Number(no.slice(prefix.length)))
    .filter(n => Number.isFinite(n))
  return prefix + String((used.length ? Math.max(...used) : 0) + 1).padStart(2, '0')
}

/** 造一条空的 CAPA */
function emptyCapa(owner = '', dueDate = '') {
  return {
    rootCause: '', corrective: '', preventive: '', owner, dueDate,
    submittedAt: '', submittedBy: '',
    verified: false, verifiedBy: '', verifiedAt: '', verifyNote: ''
  }
}

/**
 * 新建 / 编辑稽查计划
 * ⚠️ 模块作用域，不能引用工厂内的 workspaceProjectNo ⇒ 项目号由调用方通过 payload 传入。
 */
function saveAudit(payload) {
  const data = { ...payload }
  if (data.id) {
    const matches = records.value.filter(x => x.id === data.id && x.projectNo === data.projectNo && x.taskNo === data.taskNo && isAudit(x))
    if (matches.length !== 1) return false
    const target = matches[0]
    Object.assign(target, data, { updatedAt: now() })
    target.dueDate = data.audit?.plannedDate || target.dueDate
    target.history = target.history || []
    target.history.push({ time: target.updatedAt, action: '编辑稽查计划信息', user: target.owner || '中心对接人' })
    ElMessage.success('稽查计划已更新')
    return true
  }
  const taskNo = (data.taskNo || '').trim() || nextAuditNo()
  const row = {
    id: Date.now(),
    taskNo,
    projectNo: data.projectNo || '',
    projectName: data.projectName || '',
    qualityType: '稽查',
    checkStage: data.checkStage || '按稽查计划',
    frequency: '按稽查计划',
    scope: data.scope || '',
    owner: data.owner || '',
    checker: data.audit?.auditor || '',
    cra: data.cra || '',
    dueDate: data.audit?.plannedDate || '',
    status: '待准备',
    createdAt: now(),
    updatedAt: now(),
    audit: { ...(data.audit || {}) },
    auditItems: buildAuditItems(taskNo, 0),
    issueCount: 0, issueLevel: '', issueContent: '', issueItems: [],
    suggestedAction: '', response: '', reportName: '',
    history: [{
      time: now(),
      action: `创建稽查计划（${data.audit?.type || '稽查'} · ${data.audit?.mode || '-'} · ${data.audit?.plannedDate || '-'}）`,
      user: data.owner || '中心对接人'
    }]
  }
  records.value.unshift(row)
  logQualityAudit({
    projectNo: row.projectNo, operator: row.owner || '中心对接人', role: 'QA',
    action: '新建稽查计划', target: `${row.taskNo} / ${row.audit.type}`,
    detail: `${row.audit.auditor || ''} · 依据：${row.audit.basis || '-'} · 计划日期 ${row.audit.plannedDate || '-'}`
  })
  ElMessage.success(`稽查计划已创建（${row.taskNo}）`)
  return true
}

/** 删除稽查计划（仅限尚未开始执行的） */
function removeAudit(row) {
  if (!row) return
  if (!['待准备', '已确认'].includes(row.status)) {
    return ElMessage.warning(`「${row.status}」的稽查不可删除，请先关闭或联系 QA`)
  }
  records.value = records.value.filter(x => x.id !== row.id)
  logQualityAudit({
    projectNo: row.projectNo, operator: row.owner || '中心对接人', role: 'QA',
    action: '删除稽查计划', target: `${row.taskNo} / ${row.audit?.type || ''}`,
    detail: `删除计划：${row.audit?.auditor || ''} · 计划日期 ${row.audit?.plannedDate || '-'}`
  })
  ElMessage.success('稽查计划已删除')
}

/**
 * 推进稽查状态：待准备 → 已确认 → 进行中 → CAPA中 → 已关闭
 * 「进行中 → CAPA中」由「结束稽查」触发（有发现项）；没有发现项直接关闭。
 * 「CAPA中 → 已关闭」不在这里点 —— 由 CAPA 有效性验证通过后自动收口。
 */
function advanceAudit(row) {
  if (!row) return
  const i = auditFlow.indexOf(row.status)
  if (i < 0 || i >= auditFlow.length - 1) return ElMessage.info('该稽查已关闭，无需再推进')
  const from = row.status
  if (from === 'CAPA中') {
    return ElMessage.info('请在「发现项与 CAPA」里提交 CAPA 并通过有效性验证，全部闭环后稽查会自动收口为已关闭')
  }
  let next = auditFlow[i + 1]
  if (from === '进行中') {
    next = (row.issueItems || []).length ? 'CAPA中' : '已关闭'
    row.audit = row.audit || {}
    if (!row.audit.actualDate) row.audit.actualDate = now().slice(0, 10)
  }
  row.status = next
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({
    time: row.updatedAt,
    action: from === '进行中'
      ? `结束稽查（检查表 ${(row.auditItems || []).filter(x => x.result && x.result !== '未评估').length}/${(row.auditItems || []).length} 项已评估，发现项 ${(row.issueItems || []).length} 项）→ ${next}`
      : `状态推进：${from} → ${next}`,
    user: row.checker || row.owner || 'QA'
  })
  logQualityAudit({
    projectNo: row.projectNo, operator: row.checker || row.owner || 'QA', role: 'QA',
    action: '推进稽查状态', target: `${row.taskNo} / ${row.audit?.type || ''}`,
    detail: `${from} → ${next}`
  })
  ElMessage.success(`「${row.taskNo}」已推进到「${next}」`)
}

/** 保存稽查检查表 */
function saveAuditChecklist(row, items, operator) {
  if (!row) return
  row.auditItems = items.map(x => ({ ...x }))
  const done = row.auditItems.filter(x => x.result && x.result !== '未评估').length
  const bad = row.auditItems.filter(x => ['不符合', '部分符合'].includes(x.result)).length
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({
    time: row.updatedAt,
    action: `保存稽查检查表（已评估 ${done}/${row.auditItems.length} 项，其中不符合/部分符合 ${bad} 项）`,
    user: operator
  })
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'QA',
    action: '执行稽查检查表',
    target: `${row.taskNo} / ${row.projectName || ''}`,
    detail: `已评估 ${done}/${row.auditItems.length} 项，不符合/部分符合 ${bad} 项`
  })
  ElMessage.success(`稽查检查表已保存（已评估 ${done}/${row.auditItems.length}）`)
}

/**
 * 把检查表里「不符合 / 部分符合」的项转成发现项
 * 分级由人在弹窗里定（Critical/Major/Minor），不能自动判 —— 分级本身是专业判断。
 * 幂等：已转过的带 `auditItemId`，不会重复生成。
 */
function findingsFromAudit(row, items, operator) {
  if (!row) return 0
  const bad = (items || []).filter(x => ['不符合', '部分符合'].includes(x.result))
  if (!bad.length) {
    ElMessage.info('当前检查表没有「不符合 / 部分符合」的项')
    return 0
  }
  row.issueItems = row.issueItems || []
  let created = 0
  bad.forEach(it => {
    if (row.issueItems.some(x => x.auditItemId === it.id)) return
    row.issueItems.push({
      uid: newIssueUid(),
      source: 'audit',
      label: '稽查发现项',
      auditItemId: it.id,
      auditLevel: 'Minor',
      code: '',
      category: it.topic,
      item: `${it.topic}｜${it.item}`,
      remark: it.evidence || '',
      level: '提示',
      title: '',
      suggestedAction: `依据：${it.basis}。请提交 CAPA（根因分析 / 纠正措施 / 预防措施）并完成有效性验证。`,
      owner: row.owner || '',
      dueDate: row.dueDate || '',
      status: '待整改',
      response: '',
      replyBy: '',
      replyAt: '',
      capa: emptyCapa(row.owner || '', row.dueDate || '')
    })
    created += 1
  })
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `由检查表生成 ${created} 条发现项（分级待定，默认 Minor）`, user: operator })
  syncIssueSummary(row)
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'QA',
    action: '检查表差异转发现项',
    target: `${row.taskNo} / ${row.projectName || ''}`,
    detail: `生成 ${created} 条发现项，分级默认 Minor，需逐条确认 Critical/Major/Minor`
  })
  ElMessage.success(created ? `已生成 ${created} 条发现项，请逐条确认分级并提交 CAPA` : '没有新的差异项需要生成')
  return created
}

/** 定位某条发现项（按 uid） */
function findFinding(row, uid) {
  return (row?.issueItems || []).find(x => x.uid === uid) || null
}

/** 设置发现项分级（Critical / Major / Minor）—— 同步质控口径的 level 用于统计排序 */
function setAuditLevel(row, uid, level, operator) {
  const it = findFinding(row, uid)
  if (!it) return
  const map = { Critical: '重大', Major: '一般', Minor: '提示' }
  const from = it.auditLevel
  it.auditLevel = level
  it.level = map[level] || '一般'
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `发现项分级：${from || '未定'} → ${level}`, user: operator })
  syncIssueSummary(row)
}

/**
 * 提交 CAPA（根因 / 纠正 / 预防）
 * 提交后状态进「待验证」：必须经过有效性验证才算闭环。
 */
function saveCapa(row, uid, capa, operator) {
  const it = findFinding(row, uid)
  // ⚠️ 校验失败必须 `return false` 让调用方知道 —— 否则弹窗照常关闭、用户填的内容全丢
  if (!it) return false
  if (!capa.rootCause?.trim()) { ElMessage.warning('请填写根因分析'); return false }
  if (!capa.corrective?.trim()) { ElMessage.warning('请填写纠正措施'); return false }
  if (!capa.preventive?.trim()) { ElMessage.warning('请填写预防措施'); return false }
  if (!capa.owner?.trim()) { ElMessage.warning('请填写 CAPA 责任人'); return false }
  if (!capa.dueDate) { ElMessage.warning('请填写 CAPA 完成期限'); return false }
  it.capa = { ...(it.capa || emptyCapa()), ...capa, submittedAt: now(), submittedBy: operator, verified: false, verifiedBy: '', verifiedAt: '', verifyNote: '' }
  it.response = capa.corrective
  it.replyBy = operator
  it.replyAt = it.capa.submittedAt
  it.status = '待回复'
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `提交 CAPA（${it.auditLevel || '未定级'}）：根因 / 纠正 / 预防已填写，待有效性验证`, user: operator })
  syncIssueSummary(row)
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'CRC',
    action: '提交 CAPA', target: `${row.taskNo} / ${it.code || it.item.slice(0, 20)}`,
    detail: `分级 ${it.auditLevel || '未定级'} · 责任人 ${capa.owner} · 期限 ${capa.dueDate}`
  })
  ElMessage.success('CAPA 已提交，等待有效性验证')
  return true
}

/**
 * CAPA 有效性验证 —— 稽查闭环的最后一步
 * ⚠️ **验证人不得是 CAPA 责任人**（与稽查本身的独立性一致，否则等于自己验收自己）
 */
function verifyCapa(row, uid, payload, operator) {
  const it = findFinding(row, uid)
  // 同上：校验失败返回 false，调用方据此保持弹窗打开
  if (!it) return false
  const capa = it.capa || {}
  if (!capa.submittedAt) { ElMessage.warning('请先提交 CAPA 再做有效性验证'); return false }
  if (!payload.verifiedBy?.trim()) { ElMessage.warning('请填写验证人'); return false }
  if (payload.verifiedBy.trim() === String(capa.owner || '').trim()) {
    ElMessage.warning(`验证人不能是 CAPA 责任人（${capa.owner}）—— 有效性验证必须独立`)
    return false
  }
  if (!payload.verifyNote?.trim()) { ElMessage.warning('请填写验证结论（抽查了什么、结论如何）'); return false }
  it.capa = { ...capa, verified: true, verifiedBy: payload.verifiedBy.trim(), verifiedAt: now(), verifyNote: payload.verifyNote.trim() }
  it.status = '已关闭'
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `CAPA 有效性验证通过（验证人 ${it.capa.verifiedBy}），发现项关闭`, user: operator })
  syncIssueSummary(row)
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'QA',
    action: 'CAPA 有效性验证', target: `${row.taskNo} / ${it.code || it.item.slice(0, 20)}`,
    detail: `验证人 ${it.capa.verifiedBy} · 结论：${payload.verifyNote.trim()}`
  })
  ElMessage.success('有效性验证通过，发现项已关闭')
  return true
}

/**
 * 保存 SDV 源数据核查结果
 * @param {object} row 监查任务
 * @param {Array} rows 逐条核查结果（{ id, subject, visit, item, crfValue, sourceValue, result, remark }）
 * @param {string} operator 操作人
 */
function saveSdv(row, rows, operator) {
  if (!row) return
  row.sdvRows = rows.map(x => ({ ...x }))
  const done = row.sdvRows.filter(x => x.result && x.result !== '未核对').length
  const diff = row.sdvRows.filter(x => x.result === '有差异').length
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({
    time: row.updatedAt,
    action: `保存 SDV 结果（已核对 ${done}/${row.sdvRows.length} 条，其中差异 ${diff} 条）`,
    user: operator
  })
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'CRA',
    action: '执行 SDV 源数据核查',
    target: `${row.taskNo} / ${row.projectName || ''}`,
    detail: `已核对 ${done}/${row.sdvRows.length} 条，发现差异 ${diff} 条`
  })
  ElMessage.success(`SDV 已保存（已核对 ${done}/${row.sdvRows.length}）`)
}

/** 登记监查访视 */
function saveVisit(row, payload, operator) {
  if (!row) return
  row.visitRecords = row.visitRecords || []
  row.visitRecords.unshift({ ...payload })
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `登记监查访视（${payload.date} · ${payload.mode}）`, user: operator })
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'CRA',
    action: '登记监查访视',
    target: `${row.taskNo} / ${payload.date}`,
    detail: `${payload.mode} · ${payload.duration || '-'} · 参与人：${payload.participants || '-'}`
  })
  ElMessage.success('监查访视已登记')
}

/**
 * 把 SDV「有差异」项转成发现项（写入 issueItems）
 * ⇒ 之后的问题台账 / 整改回复 / 复核关闭 / 报告 / 留痕**全部自动复用**，不需要第二套。
 * 幂等：已转过的问题带 `sdvId`，不会重复生成。
 */
function issuesFromSdv(row, operator) {
  if (!row) return 0
  const diffs = (row.sdvRows || []).filter(x => x.result === '有差异')
  if (!diffs.length) {
    ElMessage.info('当前没有「有差异」的 SDV 记录')
    return 0
  }
  row.issueItems = row.issueItems || []
  let created = 0
  diffs.forEach(d => {
    if (row.issueItems.some(it => it.sdvId === d.id)) return
    row.issueItems.push({
      uid: newIssueUid(),
      source: 'sdv',
      label: 'SDV 差异',
      sdvId: d.id,
      code: '',
      category: SDV_CATEGORY[d.item] || '数据质量',
      item: `${d.subject} ${d.visit} ${d.item}：CRF「${d.crfValue || '-'}」/ 源文件「${d.sourceValue || '-'}」`,
      remark: d.remark || '',
      level: '一般',
      title: '',
      suggestedAction: '以源文件为准更正 EDC/CRF 并保留更正痕迹；必要时评估是否构成方案偏离并登记。',
      owner: row.owner || '',
      dueDate: row.dueDate || '',
      status: '待整改',
      response: '',
      replyBy: '',
      replyAt: ''
    })
    created += 1
  })
  row.updatedAt = now()
  row.history = row.history || []
  row.history.push({ time: row.updatedAt, action: `由 SDV 差异生成 ${created} 条发现项（已进入问题台账）`, user: operator })
  syncIssueSummary(row)
  logQualityAudit({
    projectNo: row.projectNo, operator, role: 'CRA',
    action: 'SDV 差异转发现项',
    target: `${row.taskNo} / ${row.projectName || ''}`,
    detail: `生成 ${created} 条发现项，已进入问题台账待整改`
  })
  ElMessage.success(created ? `已生成 ${created} 条发现项，可在「问题台账」跟进整改` : '没有新的差异项需要生成')
  return created
}

const records = ref(qualityRows.map(item => {
  const sopTemplateId = item.sopTemplateId || templateFor(item)
  const row = {
    ...item,
    planNo: item.planNo || planFor(item),
    sopTemplateId,
    checklistResults: item.checklistResults?.length ? item.checklistResults.map(x => ({ ...x })) : buildChecklist(sopTemplateId, item),
    history: (item.history || []).map(h => ({ ...h }))
  }
  // 旧数据兼容：只有 issueContent 没有结构化明细的，按分隔符拆成 manual 问题，
  // 之后两个入口都基于 issueItems 合并。
  if (!Array.isArray(row.issueItems)) {
    const texts = Number(row.issueCount) > 0 && row.issueContent
      ? String(row.issueContent).split(/[；;\n]/).map(s => s.trim()).filter(Boolean)
      : []
    const initStatus = ISSUE_OPEN_STATUS.includes(row.status) ? row.status : '待整改'
    row.issueItems = texts.map((text, i) => ({
      uid: newIssueUid(),
      source: 'manual',
      label: row.issueCode || '手工',
      code: row.issueCode || '',
      category: '',
      item: text,
      remark: '',
      level: row.issueLevel || '一般',
      title: '',
      suggestedAction: i === 0 ? (row.suggestedAction || '') : '',
      owner: row.owner || '',
      dueDate: row.dueDate || '',
      // 回复与状态挂在**每条问题**上，不再是任务级单值
      status: initStatus,
      response: i === 0 ? (row.response || '') : '',
      replyBy: i === 0 ? (row.replyBy || '') : '',
      replyAt: i === 0 ? (row.replyAt || '') : ''
    }))
  }
  syncIssueSummary(row)
  return row
}))

function now() { return nowText() }
function taskNo() {
  const stamp = new Date().toISOString().slice(2, 10).replaceAll('-', '')
  return `QC-${stamp}-${String(records.value.length + 1).padStart(2, '0')}`
}
function defaultDueDate(days = 7) {
  const d = new Date(); d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 按质控计划构造一条质控任务（模块作用域，工厂内外的生成入口共用） */
function buildTaskFromPlan(plan, source = '') {
  const project = qualityProjectRows.find(x => x.projectNo === plan.projectNo)
  const time = now()
  const row = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    taskNo: taskNo(), projectNo: plan.projectNo, projectName: project?.projectName || '', planNo: plan.planNo,
    qualityType: plan.qualityType, checkStage: plan.checkStage, frequency: plan.frequency,
    scope: plan.scope, sopTemplateId: plan.sopTemplateId,
    issueLevel: '一般', issueCount: 0, issueContent: '', suggestedAction: '',
    owner: plan.owner, checker: plan.checker, cra: plan.cra,
    dueDate: defaultDueDate(), status: '待执行', createdAt: time, updatedAt: time,
    response: '', reportName: '',
    history: [{ time, action: source || `质控计划 ${plan.planNo} 生成任务`, user: '系统' }]
  }
  row.checklistResults = buildChecklist(row.sopTemplateId, row)
  records.value.unshift(row)
  return row
}

/**
 * 里程碑达成 → 自动生成质控任务
 *
 * 里程碑的 `downstream` 声明里写了 `quality` 的节点（目前是「末例入组」）确认落定后调用。
 * 匹配方式：**项目下已启用、且 checkStage 等于该里程碑名称**的质控计划。
 * 因此质控计划的 checkStage 必须取自里程碑注册表（见 MILESTONE_DEFS），
 * 否则这里永远匹配不上 —— 这正是原先「里程碑达成带不动质控」的根因。
 *
 * ⚠️ 必须定义在**模块作用域**：里程碑确认发生在项目模块，没有质控的 setup 上下文。
 */
export function generateTasksFromMilestone(projectNo, milestoneKey) {
  const def = MILESTONE_DEFS.find(d => d.key === milestoneKey)
  if (!def) return []
  return plans.value
    .filter(p => p.projectNo === projectNo && p.enabled && p.checkStage === def.name)
    .map(p => buildTaskFromPlan(p, `里程碑「${def.name}」达成，自动生成任务`))
}

/**
 * 已触发过的来源键 —— **幂等**
 *
 * 同一条来源（一次访视扫描 / 一个药品批次 / 一次流程节点）只能生成一次任务，
 * 否则每点一次「自动检测」都会多一条 ✗。
 * 模块级 Set：整页刷新即重置，方便演示时反复走同一条链路。
 */
const triggeredKeys = new Set()

/** 统一的落地动作：按 checkStage 匹配计划 → 生成任务（幂等） */
function triggerByStage(projectNo, stageName, sourceText, key) {
  if (!projectNo || triggeredKeys.has(key)) return []
  const matched = plans.value.filter(p => p.projectNo === projectNo && p.enabled && p.checkStage === stageName)
  if (!matched.length) return []
  triggeredKeys.add(key)
  return matched.map(p => buildTaskFromPlan(p, sourceText))
}

/**
 * 流程节点触发（立项审批通过等）
 *
 * 与里程碑的区别：不是「数字到了」，而是**流程走到这一步**。
 * 由流程页在审批通过后调用（原型流程是 mock，直接调这里即可）。
 */
export function triggerFromFlow(projectNo, stageName, sourceText) {
  return triggerByStage(
    projectNo, stageName,
    sourceText || `流程节点「${stageName}」完成，自动生成质控任务`,
    `flow:${projectNo}:${stageName}`
  )
}

/**
 * 数据事件触发（访视超窗 / 药品近效期·低库存）
 *
 * 原型没有后端定时任务 ⇒ 用「打开质控页 / 点自动检测」扫一遍数据来模拟系统巡检。
 * 真实系统里应由「访视完成」「库存变更」这类事件驱动。
 */
export function scanDataTriggers(projectNo) {
  if (!projectNo) return []
  const out = []

  const openVisits = visitRows.filter(r => r.projectNo === projectNo && ['未完成', '待完成'].includes(r.status))
  if (openVisits.length) {
    const statuses = [...new Set(openVisits.map(r => r.status))].join('/')
    out.push(...triggerByStage(
      projectNo, '访视执行',
      `访视依从性检测：${openVisits.length} 次访视未完成（${statuses}）`,
      `visit:${projectNo}`
    ))
  }

  const badBatches = drugInventoryRows.filter(
    r => r.projectNo === projectNo && (r.statuses || []).some(s => ['近效期', '低库存'].includes(s))
  )
  if (badBatches.length) {
    const types = [...new Set(badBatches.flatMap(r => (r.statuses || []).filter(s => ['近效期', '低库存'].includes(s))))].join('/')
    out.push(...triggerByStage(
      projectNo, '药品管理',
      `药品库存检测：${badBatches.length} 个批次存在${types}`,
      `drug:${projectNo}`
    ))
  }

  return out
}

/** 清空触发记录（演示用：想反复演示同一条链路时调用） */
export function resetTriggeredKeys() {
  triggeredKeys.clear()
}

function statusType(value) {
  if (value === '已关闭') return 'success'
  if (value === '已逾期') return 'danger'
  if (value === '已退回') return 'danger'
  if (['待整改', '待回复'].includes(value)) return 'warning'
  if (['进行中', '整改中'].includes(value)) return 'primary'
  if (value === '待审批') return 'primary'
  return 'info'
}
function levelType(value) {
  // 同时认质控口径（重大/一般/提示）与稽查分级（Critical/Major/Minor）
  if (value === '重大' || value === 'Critical') return 'danger'
  if (value === '一般' || value === 'Major') return 'warning'
  return 'info'
}
function rateColor(rate) {
  return rate < 60 ? '#f56c6c' : (rate < 85 ? '#e6a23c' : '#67c23a')
}

/* ---------------- 概览派生（纯函数：全量与「按质控计划筛选」共用同一套口径） ---------------- */
export function computeQualityKpis(list) {
  const closed = list.filter(x => x.status === '已关闭').length
  const levelCount = lv => list.filter(x => x.issueLevel === lv).length
  return {
    total: list.length,
    pending: list.filter(x => x.status === '待执行').length,
    doing: list.filter(x => x.status === '进行中').length,
    rectifying: list.filter(x => ['待整改', '待回复', '整改中'].includes(x.status)).length,
    overdue: list.filter(x => x.status === '已逾期').length,
    closed,
    issues: list.reduce((s, x) => s + (Number(x.issueCount) || 0), 0),
    closeRate: list.length ? Math.round(closed / list.length * 100) : 0,
    major: levelCount('重大'),
    normal: levelCount('一般'),
    hint: levelCount('提示')
  }
}

export function computeRiskRecords(list) {
  return list
    .filter(x => x.status === '已逾期' || (x.issueLevel === '重大' && x.status !== '已关闭') || ['待整改', '待回复'].includes(x.status))
    .slice()
    .sort((a, b) => {
      const rank = s => (s === '已逾期' ? 0 : s === '待整改' || s === '待回复' ? 1 : 2)
      return rank(a.status) - rank(b.status) || String(a.dueDate).localeCompare(String(b.dueDate))
    })
}

export function computeTypeStats(list) {
  const map = new Map()
  list.forEach(x => {
    const k = x.qualityType || '未分类'
    if (!map.has(k)) map.set(k, { type: k, total: 0, closed: 0, issues: 0, overdue: 0 })
    const r = map.get(k)
    r.total++
    if (x.status === '已关闭') r.closed++
    r.issues += Number(x.issueCount) || 0
    if (x.status === '已逾期') r.overdue++
  })
  return [...map.values()].map(r => ({ ...r, closeRate: r.total ? Math.round(r.closed / r.total * 100) : 0 }))
}

export function useQualityManagement() {
  const { projectNo: workspaceProjectNo } = useWorkspaceProject()

  /** 本项目全量质控任务 */
  const projectRecords = computed(() => records.value.filter(x => x.projectNo === workspaceProjectNo.value))

  /** 当前项目的稽查任务（与质控/监查任务同源，只是按 qualityType 筛出来单独呈现） */
  const auditTasks = computed(() =>
    projectRecords.value
      .filter(isAudit)
      .slice()
      .sort((a, b) => {
        const rank = s => (s === '进行中' ? 0 : s === 'CAPA中' ? 1 : s === '已确认' ? 2 : s === '待准备' ? 3 : 4)
        return rank(a.status) - rank(b.status) || String(b.audit?.plannedDate || '').localeCompare(String(a.audit?.plannedDate || ''))
      })
  )

  /** 当前项目的监查任务（与质控任务同源，只是按 qualityType 筛出来单独呈现） */
  const monitoringTasks = computed(() =>
    projectRecords.value
      .filter(isMonitoring)
      .slice()
      .sort((a, b) => {
        const rank = s => (s === '进行中' ? 0 : s === '待回复' ? 1 : s === '已确认' ? 2 : s === '待准备' ? 3 : 4)
        return rank(a.status) - rank(b.status) || String(b.monitoring?.plannedDate || '').localeCompare(String(a.monitoring?.plannedDate || ''))
      })
  )

  /* ---------------- 概览指标 ---------------- */
  const kpis = computed(() => computeQualityKpis(projectRecords.value))

  /** 需关注的任务：逾期 / 重大未关闭 / 待整改 */
  const riskRecords = computed(() => computeRiskRecords(projectRecords.value))

  /**
   * 问题台账：把每个任务的 issueItems 摊平 —— **一行 = 一个问题**。
   * 这样每条问题各自持有状态与回复，可以分别整改、分别关闭。
   */
  const issueRows = computed(() =>
    projectRecords.value.flatMap(task =>
      (task.issueItems || []).map(it => ({
        id: `${task.id}-${it.uid}`,
        uid: it.uid,
        taskId: task.id,
        taskNo: task.taskNo,
        projectNo: task.projectNo,
        qualityType: task.qualityType,
        checkStage: task.checkStage,
        source: it.source,
        // 问题有四个来源：Checklist 不符合 / SDV 差异（监查）/ 稽查发现项 / 手工登记
        sourceLabel: it.source === 'checklist' ? 'Checklist'
          : it.source === 'sdv' ? 'SDV 差异'
            : it.source === 'audit' ? '稽查发现项'
              : '手工登记',
        /** 稽查发现项分级原文（Critical / Major / Minor）—— 展示用 */
        auditLevel: it.auditLevel || '',
        /** 展示用等级：稽查显示原文分级，其余显示质控口径 */
        displayLevel: it.auditLevel || it.level,
        /** CAPA（仅稽查发现项有）：根因 / 纠正 / 预防 / 有效性验证 */
        capa: it.capa || null,
        label: it.label,
        code: it.code,
        category: it.category,
        issueLevel: it.level,
        issueContent: it.item,
        remark: it.remark,
        suggestedAction: it.suggestedAction,
        status: it.status || '待整改',
        response: it.response || '',
        replyBy: it.replyBy || '',
        replyAt: it.replyAt || '',
        owner: task.owner,
        checker: task.checker,
        dueDate: task.dueDate,
        task
      }))
    )
  )

  /** 整改跟踪：待整改 / 待回复 / 整改中 / 已逾期 */
  const trackRows = computed(() => issueRows.value.filter(x => x.status !== '已关闭'))

  /** 按质控类型汇总 */
  const typeStats = computed(() => computeTypeStats(projectRecords.value))

  /** 按问题等级汇总 */
  const levelStats = computed(() => {
    const list = projectRecords.value
    return ['重大', '一般', '提示'].map(lv => {
      const rows = list.filter(x => x.issueLevel === lv)
      return {
        level: lv,
        total: rows.length,
        open: rows.filter(x => x.status !== '已关闭').length,
        issues: rows.reduce((s, x) => s + (Number(x.issueCount) || 0), 0)
      }
    })
  })

  const projectPlans = computed(() => plans.value.filter(x => x.projectNo === workspaceProjectNo.value))

  /* ---------------- 动作 ---------------- */
  const formVisible = ref(false)
  const issueVisible = ref(false)
  const trackVisible = ref(false)
  const replyVisible = ref(false)
  const detailVisible = ref(false)
  const statsVisible = ref(false)
  const planVisible = ref(false)
  const problemConfigVisible = ref(false)
  const checklistVisible = ref(false)
  const returnVisible = ref(false)
  const approveVisible = ref(false)
  const editing = ref(null)
  const selected = ref(null)

  function openAdd() { editing.value = null; formVisible.value = true }
  function openEdit(row) { editing.value = row; formVisible.value = true }
  function openDetail(row) { selected.value = row; detailVisible.value = true }
  function openChecklist(row) { selected.value = row; checklistVisible.value = true }
  function openIssue(row) { selected.value = row; issueVisible.value = true }
  function openReply(row) { selected.value = row; replyVisible.value = true }
  function openTrack(row) { selected.value = row; trackVisible.value = true }
  function openReturn(row) { selected.value = row; returnVisible.value = true }
  function openApprove(row) { selected.value = row; approveVisible.value = true }

  function saveRecord(payload) {
    const project = qualityProjectRows.find(x => x.projectNo === payload.projectNo)
    const templateChanged = editing.value && editing.value.sopTemplateId !== payload.sopTemplateId
    if (editing.value) {
      Object.assign(editing.value, payload, {
        projectName: project?.projectName || editing.value.projectName,
        updatedAt: now(),
        checklistResults: templateChanged ? buildChecklist(payload.sopTemplateId, editing.value) : editing.value.checklistResults
      })
      editing.value.history = editing.value.history || []
      editing.value.history.push({ time: now(), action: '修改质控任务', user: '质控管理员' })
      ElMessage.success('质控任务已修改')
    } else {
      const time = now()
      const base = { id: Date.now(), taskNo: taskNo(), projectName: project?.projectName || '', issueCount: 0, issueContent: '', response: '', reportName: '', status: '待执行', createdAt: time, updatedAt: time, history: [{ time, action: payload.planNo ? `从质控计划 ${payload.planNo} 创建任务` : '新建质控任务', user: '质控管理员' }], ...payload }
      base.checklistResults = buildChecklist(base.sopTemplateId, base)
      records.value.unshift(base)
      ElMessage.success('质控任务已新建')
    }
    formVisible.value = false
  }

  function startCheck(row) {
    row.status = '进行中'
    row.updatedAt = now()
    row.history.push({ time: row.updatedAt, action: '开始执行质控核查', user: row.checker || '质控管理员' })
    logQualityAudit({
      projectNo: row.projectNo,
      operator: row.checker || '质控管理员', role: 'QC',
      action: '开始质控核查',
      target: `${row.taskNo} / ${row.checkStage}`,
      detail: `任务状态由「待执行」置为「进行中」，开始执行${row.qualityType}核查`
    })
  }
  /**
   * 不符合项 → 质控问题（source: 'checklist'）
   *
   * 检查项的 category（知情同意 / 数据质量 / 研究药物 …）与「问题配置」是同一套词表，
   * 能匹配上就自动带出问题编码、等级与建议整改；匹配不上按「一般」处理。
   */
  function autoIssuesFromChecklist(results) {
    return (results || [])
      .filter(x => x.result === '不符合')
      .map(f => {
        const tpl = problemCatalog.value.find(p => p.enabled !== false && p.category === f.category)
        return {
          uid: newIssueUid(),
          source: 'checklist',
          label: f.id,
          id: f.id,
          category: f.category,
          item: f.item,
          remark: f.remark || '',
          level: tpl?.level || '一般',
          code: tpl?.code || '',
          title: tpl?.title || '',
          suggestedAction: tpl?.suggestedAction || '',
          owner: '',
          dueDate: '',
          status: '待整改',
          response: '',
          replyBy: '',
          replyAt: ''
        }
      })
  }

  function saveChecklist(payload) {
    const row = selected.value
    if (!row) return
    const previousTemplate = row.sopTemplateId
    row.sopTemplateId = payload.sopTemplateId
    row.checklistResults = payload.checklistResults.map(x => ({ ...x }))
    row.updatedAt = now()

    // 已生成的问题可能已有整改、审批或关闭记录；保留其历史，仅追加新发现。
    const manual = (row.issueItems || []).filter(x => x.source === 'manual')
    const auto = autoIssuesFromChecklist(row.checklistResults)
    row.issueItems = mergeChecklistIssues(row.issueItems, auto, previousTemplate, payload.sopTemplateId)
    syncIssueSummary(row)
    if (auto.length && !row.suggestedAction) {
      row.suggestedAction = auto.map(x => x.suggestedAction).filter(Boolean).join('；')
        || '针对不符合项逐条整改，并保留整改依据与佐证材料。'
    }

    row.history = row.history || []
    row.history.push({
      time: row.updatedAt,
      action: `保存SOP Checklist（不符合 ${auto.length} 项；累计问题 ${row.issueCount} 条，其中手工登记 ${manual.length} 条）`,
      user: row.checker || '质控管理员'
    })
    logQualityAudit({
      projectNo: row.projectNo,
      operator: row.checker || '质控管理员', role: 'QC',
      action: '保存 SOP Checklist',
      target: `${row.taskNo} / ${row.sopTemplateId}`,
      detail: `记录 ${row.checklistResults.length} 项：不符合 ${auto.length} 项、符合 ${row.checklistResults.filter(x => x.result === '符合').length} 项；累计质控问题 ${row.issueCount} 条（手工登记 ${manual.length} 条）`
    })
    checklistVisible.value = false
    if (auto.length) {
      ElMessage.success(`Checklist 已保存；不符合 ${auto.length} 项，累计质控问题 ${row.issueCount} 条（最高等级：${row.issueLevel}）`)
    } else {
      ElMessage.success(`Checklist 已保存，未发现不符合项（累计质控问题 ${row.issueCount} 条）`)
    }
  }
  function saveIssue(payload) {
    const row = selected.value
    if (!row) return
    if (!Array.isArray(row.issueItems)) row.issueItems = []
    // 追加一条手工登记的问题（不再覆盖已有问题，与 Checklist 派生的问题并存）
    // 重大问题必须走审批工作流：初始状态置「待审批」，由质控管理员审批通过后才进入整改
    const initStatus = payload.issueLevel === '重大' ? '待审批' : '待整改'
    row.issueItems.push({
      uid: newIssueUid(),
      source: 'manual',
      label: payload.issueCode || '手工',
      code: payload.issueCode || '',
      category: payload.category || '',
      item: payload.issueContent,
      remark: '',
      level: payload.issueLevel || '一般',
      title: '',
      suggestedAction: payload.suggestedAction || '',
      owner: payload.owner || '',
      dueDate: payload.dueDate || '',
      status: initStatus,
      response: '',
      replyBy: '',
      replyAt: ''
    })
    syncIssueSummary(row)
    // 任务级的责任人与期限按最新登记的那条走
    row.owner = payload.owner || row.owner
    row.dueDate = payload.dueDate || row.dueDate
    row.suggestedAction = payload.suggestedAction || row.suggestedAction
    row.status = initStatus
    row.updatedAt = now()
    row.history = row.history || []
    row.history.push({ time: row.updatedAt, action: `登记${payload.issueLevel}级质控问题（累计 ${row.issueCount} 条${initStatus === '待审批' ? '，待审批' : ''}）`, user: row.checker || '质控管理员' })
    logQualityAudit({
      projectNo: row.projectNo,
      operator: row.checker || '质控管理员', role: 'QC',
      action: '登记质控问题',
      target: `${row.taskNo} / ${row.scope || ''}`.trim(),
      detail: `追加登记「${payload.issueLevel}」等级问题：${payload.issueContent}（${initStatus === '待审批' ? '重大问题，进入审批工作流' : '直接发出整改通知'}）；累计问题 ${row.issueCount} 条，责任人 ${payload.owner || row.owner}`
    })
    issueVisible.value = false
    ElMessage.success(initStatus === '待审批'
      ? `重大问题已登记，已进入审批工作流（累计 ${row.issueCount} 条，最高等级：${row.issueLevel}）`
      : `问题已登记（累计 ${row.issueCount} 条，最高等级：${row.issueLevel}）`)
  }
  /** 定位「当前操作的那条问题」及其所属任务 */
  function locateIssue(row) {
    const task = row?.task || null
    if (!task) return null
    const item = (task.issueItems || []).find(x => x.uid === row.uid)
    return item ? { task, item } : null
  }

  /** 回复问题：责任人提交整改回复（只作用于这一条问题） */
  function saveReply(payload) {
    const hit = locateIssue(selected.value)
    if (!hit) return
    const { task, item } = hit
    const time = now()
    item.response = payload.response
    item.replyBy = payload.responder
    item.replyAt = time
    if (item.status !== '已关闭') item.status = '整改中'
    task.updatedAt = time
    task.history = task.history || []
    task.history.push({ time, action: `回复质控问题（${item.label}）`, user: payload.responder })
    syncIssueSummary(task)
    logQualityAudit({
      projectNo: task.projectNo,
      operator: payload.responder, role: 'CRC/PI',
      action: '回复质控问题',
      target: `${task.taskNo} / 问题 ${item.label}`,
      detail: `提交整改回复：${payload.response}；该问题状态置为「整改中」`
    })
    replyVisible.value = false
    ElMessage.success(`问题 ${item.label} 的整改回复已提交，状态更新为「整改中」`)
  }
  /** 问题跟踪：质控管理员复核整改结果（只作用于这一条问题） */
  function saveTrack(payload) {
    const hit = locateIssue(selected.value)
    if (!hit) return
    const { task, item } = hit
    const time = now()
    item.response = payload.response
    item.status = payload.status
    item.replyBy = item.replyBy || task.owner || '责任人'
    item.replyAt = item.replyAt || time
    task.updatedAt = time
    task.history = task.history || []
    task.history.push({
      time,
      action: payload.status === '已关闭' ? `复核整改完成并关闭问题（${item.label}）` : `提交整改回复（${item.label}）`,
      user: task.checker || '质控管理员'
    })
    syncIssueSummary(task)

    // 全部问题闭环时才生成质控报告
    const allClosed = task.status === '已关闭'
    if (allClosed && !task.reportName) task.reportName = `${task.taskNo}_质控报告.pdf`

    logQualityAudit({
      projectNo: task.projectNo,
      operator: task.checker || '质控管理员', role: 'QC',
      action: payload.status === '已关闭' ? '复核关闭问题' : '整改回复',
      target: `${task.taskNo} / 问题 ${item.label}`,
      detail: payload.status === '已关闭'
        ? `复核整改材料后确认该问题闭环${allClosed ? '，任务下全部问题已闭环并生成质控报告' : `（该任务仍有 ${task.issueCount - (task.issueItems || []).filter(x => x.status === '已关闭').length} 条问题未闭环）`}`
        : `整改回复已保存，该问题状态置为「${payload.status}」`
    })
    trackVisible.value = false
    ElMessage.success(payload.status === '已关闭'
      ? `问题 ${item.label} 已关闭${allClosed ? '；该任务全部问题已闭环，报告已生成' : ''}`
      : `问题 ${item.label} 的整改回复已保存`)
  }
  /**
   * 退回质控任务（#1：质控任务只能退回、不能修改）
   * 监查/稽查各有独立工作台，不在「退回」之列；只有纯质控任务可退回。
   */
  function returnTask(payload) {
    const row = selected.value
    if (!row) return
    row.status = '已退回'
    row.updatedAt = now()
    row.history = row.history || []
    row.history.push({ time: row.updatedAt, action: '退回质控任务', user: row.checker || '质控管理员', reason: payload.reason || '未填写退回原因' })
    logQualityAudit({
      projectNo: row.projectNo,
      operator: row.checker || '质控管理员', role: 'QC',
      action: '退回质控任务',
      target: `${row.taskNo} / ${row.checkStage}`,
      detail: `质控任务退回，原因：${payload.reason || '未填写'}`
    })
    returnVisible.value = false
    ElMessage.success('质控任务已退回')
  }

  /**
   * 审批重大问题（#4：重大问题走审批工作流）
   * 审批通过 → 进入整改（待整改）；退回重报 → 已退回，由登记人重新提交。
   */
  function approveIssue(payload) {
    const hit = locateIssue(selected.value)
    if (!hit) return
    const { task, item } = hit
    const time = now()
    const approve = payload.decision === 'approve'
    // 🔴 审批意见 ≠ 整改回复：以前把审批意见写进 item.response，
    //    会把「整改回复」列覆盖成审批人的话，整改人写的回复反而丢了 ✗
    //    现在单独存审批三要素，整改回复留给整改人填 ✓
    item.approveBy = task.checker || '质控管理员'
    item.approveAt = time
    item.approveDecision = approve ? '通过' : '退回'
    item.approveComment = payload.comment || ''
    item.replyBy = item.replyBy || task.checker || '质控管理员'
    item.replyAt = item.replyAt || time
    item.status = approve ? '待整改' : '已退回'
    task.updatedAt = time
    task.history = task.history || []
    task.history.push({
      time,
      action: approve ? `审批通过重大问题（${item.label}）` : `退回重大问题待补充（${item.label}）`,
      user: task.checker || '质控管理员'
    })
    syncIssueSummary(task)
    logQualityAudit({
      projectNo: task.projectNo,
      operator: task.checker || '质控管理员', role: 'QC',
      action: approve ? '审批通过重大问题' : '退回重大问题',
      target: `${task.taskNo} / 问题 ${item.label}`,
      detail: approve
        ? `重大问题审批通过，进入整改流程（${item.label}）`
        : `重大问题退回补充材料（${item.label}）；审批意见：${payload.comment || '无'}`
    })
    approveVisible.value = false
    ElMessage.success(approve ? '重大问题已审批通过，进入整改流程' : '重大问题已退回补充')
  }

  /** 退回后重新提交审批（#4：已退回 → 待审批） */
  function resubmitIssue(row) {
    const hit = locateIssue(row || selected.value)
    if (!hit) return
    const { task, item } = hit
    const time = now()
    item.status = '待审批'
    task.updatedAt = time
    task.history = task.history || []
    task.history.push({ time, action: `重新提交审批（${item.label}）`, user: task.checker || '质控管理员' })
    syncIssueSummary(task)
    logQualityAudit({
      projectNo: task.projectNo,
      operator: task.checker || '质控管理员', role: 'QC',
      action: '重新提交审批',
      target: `${task.taskNo} / 问题 ${item.label}`,
      detail: `已退回的重大问题重新提交审批（${item.label}）`
    })
    ElMessage.success('已重新提交审批')
  }

  function finishWithoutIssue(row) {
    row.status = '已关闭'; row.issueCount = 0; row.issueContent = ''; row.reportName = `${row.taskNo}_质控报告.pdf`; row.updatedAt = now()
    row.checklistResults = (row.checklistResults || []).map(x => ({ ...x, result: x.result === '未核查' ? '符合' : x.result }))
    row.history.push({ time: row.updatedAt, action: '核查完成，未发现问题，关闭任务并生成报告', user: row.checker || '质控管理员' })
    logQualityAudit({
      projectNo: row.projectNo,
      operator: row.checker || '质控管理员', role: 'QC',
      action: '无问题完成',
      target: `${row.taskNo} / ${row.checkStage}`,
      detail: '核查未发现问题，关闭任务并自动生成质控报告；Checklist 未核查项置为「符合」'
    })
  }
  function generateReport(row, showMessage = true) {
    const kind = isMonitoring(row) ? '监查报告' : isAudit(row) ? '稽查报告' : '质控报告'
    row.reportName = `${row.taskNo}_${kind}.pdf`
    row.updatedAt = now()
    row.history = row.history || []
    row.history.push({
      time: row.updatedAt,
      action: isAudit(row)
        ? '基于稽查检查表与 CAPA 状态生成稽查报告'
        : isMonitoring(row)
          ? '基于 SDV 结果与发现项生成监查报告'
          : '基于结构化Checklist生成质控报告',
      user: row.checker || (isAudit(row) ? 'QA' : isMonitoring(row) ? 'CRA' : '质控管理员')
    })
    if (showMessage) ElMessage.success(`${isAudit(row) ? '稽查' : isMonitoring(row) ? '监查' : '质控'}报告已生成`)
  }
  function downloadReport(row) {
    if (!row.reportName) generateReport(row, false)
    const template = qualitySopTemplates.find(x => x.id === row.sopTemplateId)
    const mon = row.monitoring
    const sdv = row.sdvRows || []
    const sdvDone = sdv.filter(x => x.result && x.result !== '未核对').length
    const sdvDiff = sdv.filter(x => x.result === '有差异').length
    const resultLines = isMonitoring(row)
      ? sdv.map((x, i) => `${i + 1}. [${x.result || '未核对'}] ${x.subject} ${x.visit} ${x.item}｜CRF「${x.crfValue || '-'}」/ 源文件「${x.sourceValue || '-'}」${x.remark ? `（${x.remark}）` : ''}`).join('\n')
      : (row.checklistResults || []).map((x, i) => `${i + 1}. [${x.result || '未核查'}] ${x.category} - ${x.item}${x.remark ? `（${x.remark}）` : ''}`).join('\n')
    const auditItems = row.auditItems || []
    const auditDone = auditItems.filter(x => x.result && x.result !== '未评估').length
    const auditBad = auditItems.filter(x => ['不符合', '部分符合'].includes(x.result)).length
    const byLevel = l => (row.issueItems || []).filter(x => x.auditLevel === l).length
    const head = isAudit(row)
      ? `稽查报告\n编号：${row.taskNo}\n项目：${row.projectName || row.projectNo}\n稽查类型：${row.audit?.type || '-'}\n稽查方：${row.audit?.auditor || '-'}（独立性：${row.audit?.independent ? '独立于项目组' : '未声明'}）\n依据：${row.audit?.basis || '-'}\n方式：${row.audit?.mode || '-'}（计划 ${row.audit?.plannedDate || '-'} / 实际 ${row.audit?.actualDate || '-'}）\n稽查范围：${row.audit?.scopeStatement || row.scope}\n\n检查表：已评估 ${auditDone}/${auditItems.length} 项，不符合/部分符合 ${auditBad} 项\n${auditItems.map((x, i) => `${i + 1}. [${x.result}] ${x.topic}｜${x.item}（依据：${x.basis}）${x.evidence ? ` — ${x.evidence}` : ''}`).join('\n') || '暂无检查表记录'}\n\n发现项分级：Critical ${byLevel('Critical')} / Major ${byLevel('Major')} / Minor ${byLevel('Minor')}`
      : isMonitoring(row)
      ? `监查报告\n编号：${row.taskNo}\n项目：${row.projectName || row.projectNo}\n监查类型：${mon?.type || '-'}\n执行方：${mon?.executor || '-'}\n方式：${mon?.mode || '-'}（计划 ${mon?.plannedDate || '-'} / 实际 ${mon?.actualDate || '-'}）\n监查范围：${row.scope}\nSDV 计划：${row.sdvPlan ? `${row.sdvPlan.subjects.join('、')} × ${row.sdvPlan.visits.join('、')}（比例 ${row.sdvPlan.ratio}%）` : '本次不做 SDV'}\nSDV 完成：已核对 ${sdvDone}/${sdv.length} 条，差异 ${sdvDiff} 条\n监查访视：${(row.visitRecords || []).map(v => `${v.date} ${v.mode}`).join('；') || '-'}\n\nSDV 明细：\n${resultLines || '暂无 SDV 记录'}`
      : `质控报告\n编号：${row.taskNo}\n来源计划：${row.planNo || '手工任务'}\n类型：${row.qualityType}\n阶段：${row.checkStage}\nSOP模板：${template ? `${template.code} ${template.name} ${template.version}` : '-'}\n质控范围：${row.scope}\n\nChecklist结果：\n${resultLines || '暂无Checklist记录'}`
    const capaText = isAudit(row)
      ? (row.issueItems || []).map((x, i) => `${i + 1}. [${x.auditLevel || '未定级'}] ${x.item}\n   根因：${x.capa?.rootCause || '-'}\n   纠正：${x.capa?.corrective || '-'}\n   预防：${x.capa?.preventive || '-'}\n   验证：${x.capa?.verified ? `${x.capa.verifiedBy}（${x.capa.verifiedAt}）${x.capa.verifyNote}` : x.capa?.submittedAt ? '待验证' : '未提交 CAPA'}`).join('\n') || '未发现问题'
      : ''
    const text = `${head}\n\n发现项等级：${row.issueLevel || '-'}\n发现项：${row.issueContent || '未发现问题'}${isAudit(row) ? `\n\nCAPA：\n${capaText}` : ''}\n建议整改：${row.suggestedAction || '-'}\n整改回复：${row.response || '-'}\n状态：${row.status}`
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = row.reportName.replace('.pdf', '.txt'); a.click(); URL.revokeObjectURL(a.href)
  }
  function updatePlans(value, snapshot) {
    const updated = replaceProjectPlans(plans.value, workspaceProjectNo.value, value, snapshot)
    if (!updated) return false
    plans.value = updated
    return true
  }
  function updateProblemCatalog(value) { problemCatalog.value = value }
  function generateTaskFromPlan(plan) {
    const current = projectPlans.value.find(row => String(row.id) === String(plan?.id) && row.planNo === plan?.planNo)
    if (!current) return null
    return buildTaskFromPlan(current)
  }

  return {
    records, plans, problemCatalog, projectRecords, projectPlans,
    kpis, riskRecords, issueRows, trackRows, typeStats, levelStats,
    monitoringTasks, advanceMonitoring, saveMonitoring, removeMonitoring, nextMonitorNo,
    saveSdv, saveVisit, issuesFromSdv, MONITORING_ACTIONS,
    auditTasks, advanceAudit, saveAudit, removeAudit, nextAuditNo,
    saveAuditChecklist, findingsFromAudit, setAuditLevel, saveCapa, verifyCapa, AUDIT_ACTIONS,
    trackTaskNo, focusTrack, clearTrackFocus, auditFocusNo, focusAudit, clearAuditFocus,
    statusType, levelType, rateColor, exportCsv,
    formVisible, issueVisible, trackVisible, replyVisible, detailVisible,
    statsVisible, planVisible, problemConfigVisible, checklistVisible,
    returnVisible, approveVisible,
    editing, selected,
    openAdd, openEdit, openDetail, openChecklist, openIssue, openReply, openTrack,
    openReturn, openApprove,
    saveRecord, startCheck, saveChecklist, saveIssue, saveReply, saveTrack,
    returnTask, approveIssue, resubmitIssue,
    finishWithoutIssue, generateReport, downloadReport,
    isQcTask,
    updatePlans, updateProblemCatalog, generateTaskFromPlan,
    workspaceProjectNo
  }
}
