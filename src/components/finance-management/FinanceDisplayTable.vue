<script setup>
import PageBackButton from '../common/PageBackButton.vue'
import PageFrame from '../common/PageFrame.vue'
import PageHeader from '../common/PageHeader.vue'
import { useFilterDraft } from '../../composables/useFilterDraft.js'
import PaginationScrollRegion from '../common/PaginationScrollRegion.vue'
import TableScrollRegion from '../common/TableScrollRegion.vue'
import { interviewFinanceReturn } from '../../utils/interviewFinanceReturn.js'
import { resolveInterviewEvidence } from '../../data/interviewProjectEvidence.js'
import { roleChangeDestination } from '../../utils/roleTransition.js'
import { dayText } from '../../utils/datetime.js'
import { financeProgress } from '../../utils/financeStatistics.js'
import { financeMenuItems as financeMenus } from '../../data/sidebarMenus.js'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { nowText } from '../../utils/datetime.js'
import { downloadCsv } from '../../utils/csvExport.js'
import { canDownloadReimbursement } from '../../utils/financeReimbursement.js'
import { useInitialView } from '../../composables/useInitialView.js'
import { ElMessage } from 'element-plus'
import { Plus, Search, Download, Money } from '@element-plus/icons-vue'
import { financeSessionProjects as projects, financeSessionSubjects as subjects, financeSessionContracts as contracts, financeSessionIncomes as incomes, financeSessionExpenses as expenses } from '../../data/financeSessionStore.js'
import FinanceSecondaryMenu from './FinanceSecondaryMenu.vue'
import FinanceAuditView from './views/FinanceAuditView.vue'
import FinanceStatisticsView from './views/FinanceStatisticsView.vue'
import FinanceContractApprovalView from './views/FinanceContractApprovalView.vue'
import FinanceSubjectView from './views/FinanceSubjectView.vue'
import FinanceExpenseApprovalView from './views/FinanceExpenseApprovalView.vue'
import FinanceContractDialog from './dialogs/FinanceContractDialog.vue'
import FinanceIncomeDialog from './dialogs/FinanceIncomeDialog.vue'
import FinanceExpenseDialog from './dialogs/FinanceExpenseDialog.vue'
import FinanceBudgetDialog from './dialogs/FinanceBudgetDialog.vue'
import FinanceContractDetailDrawer from './dialogs/FinanceContractDetailDrawer.vue'
import { useListPagination } from '../../composables/useListPagination.js'
import { useRoleListState } from '../../composables/useRoleListState.js'
import { currentAccount, defaultRolePermissionKeys } from '../../data/platformManagement.js'
import { logFinanceAudit } from '../../data/financeAudit.js'
import { useWorkspaceProject } from '../../composables/useWorkspaceProject.js'
import { projectRows } from '../../data/projectManagement.js'
import { hasUniqueMeetingProject } from '../../utils/meetingScope.js'
import { financeEntryContextValid, nextFinanceEntryContext } from '../../utils/financeEntryContext.js'
import { useRoleManagement } from '../../composables/useRoleManagement.js'
import { useMenuAccessFlat, isMenuViewAccessible, useRetainedMenu } from '../../composables/useMenuAccess.js'

/**
 * 财务子菜单
 *
 * 分两类：
 *   · 台账页（contract / fund / audit）—— 合同与经费的日常查看
 *   · 独立功能页（contract-approval / subject / expense-approval）——
 *     审批、科目维护、统计汇总，原先只以按钮形式挂在台账工具栏上，**无法单独授权**，
 *     且点开是弹窗、看不到全貌。现在各自成页，可在菜单里按角色授权。
 *
 * 注：「合同登记 / 经费入账 / 经费支出」是**台账页内的维护动作**，仍留在工具栏原位，
 *     不占菜单项。
 */



const activeKey = useInitialView('contract', [
  'contract', 'contract-approval', 'fund', 'subject', 'expense-approval', 'statistics', 'audit'
])
/** 子菜单可见性 —— 由权限矩阵派生；原型保留角色不限制 */
const route = useRoute()
const router = useRouter()
const { role } = useRoleManagement()
const visibleMenus = useMenuAccessFlat(role, 'finance', financeMenus, {}, activeKey)
const menuAccessible = computed(() => isMenuViewAccessible(activeKey.value, financeMenus, visibleMenus))
// 已打开的子页在权限暂时失效时保持挂载以保存草稿；从未授权的子页不会挂载。
const openedMenu = useRetainedMenu(activeKey, menuAccessible)
const { projectId, projectNo: workspaceProjectNo } = useWorkspaceProject()
const validScope = computed(() => hasUniqueMeetingProject(projectRows, projectId.value, workspaceProjectNo.value))
function financeEditAllowed(key) {
  return validScope.value && activeKey.value === key && visibleMenus.value.some(item => item.key === key) && (defaultRolePermissionKeys[role.value] || []).includes(`finance.${key}.edit`)
}
const approvalEditAllowed = financeEditAllowed

/** 经费预算与税费（依据 GCP 运行指南第二章） */
const budgetVisible = computed(() => route.query.detail === 'finance-budget')
function openBudget() { if (detailAllowed.value) router.push({ query: { ...route.query, detail: 'finance-budget' } }) }

const contractKeyword = ref('')
const contractStatus = ref('')
const fundKeyword = ref('')
const fundType = ref('')
const fundStatus = ref('')

const currentProject = computed(() => validScope.value ? projects.value.find(x => x.projectNo === workspaceProjectNo.value) || null : null)
const currentContracts = computed(() => validScope.value ? contracts.value.filter(x => x.projectNo === workspaceProjectNo.value) : [])
const currentIncomes = computed(() => validScope.value ? incomes.value.filter(x => x.projectNo === workspaceProjectNo.value) : [])
const currentExpenses = computed(() => validScope.value ? expenses.value.filter(x => x.projectNo === workspaceProjectNo.value) : [])
const fundScopeRequested = computed(() => activeKey.value === 'fund' && Object.hasOwn(route.query, 'financeContract'))
const fundScopeKey = computed(() => fundScopeRequested.value && typeof route.query.financeContract === 'string' ? route.query.financeContract : '')
const fundContract = computed(() => {
  if (!fundScopeRequested.value || !fundScopeKey.value) return null
  const matches = currentContracts.value.filter(row => String(row.id) === fundScopeKey.value)
  return matches.length === 1 && matches[0].contractNo && currentContracts.value.filter(row => row.contractNo === matches[0].contractNo).length === 1 ? matches[0] : null
})
const fundScopeValid = computed(() => !fundScopeRequested.value || !!fundContract.value)
const fundContracts = computed(() => fundScopeRequested.value ? (fundContract.value ? [fundContract.value] : []) : currentContracts.value)
const fundIncomes = computed(() => fundScopeRequested.value ? currentIncomes.value.filter(row => fundContract.value && String(row.contractId) === fundScopeKey.value) : currentIncomes.value)
const fundExpenses = computed(() => fundScopeRequested.value ? currentExpenses.value.filter(row => fundContract.value && String(row.contractId) === fundScopeKey.value) : currentExpenses.value)
const entryTypes = { 'finance-contract-create': 'contract', 'finance-income-create': 'income', 'finance-expense-create': 'expense' }
const entryMode = computed(() => entryTypes[String(route.query.detail || '')] || '')
const entryAllowed = computed(() => {
  const menu = entryMode.value === 'contract' ? 'contract' : 'fund'
  return !!entryMode.value && financeEditAllowed(menu) && (menu !== 'fund' || fundScopeValid.value)
})
const entryForm = ref(null)
const entryContext = ref(null)
watch([entryMode, entryAllowed], ([mode, allowed]) => {
  entryContext.value = nextFinanceEntryContext(entryContext.value, { mode, allowed, projectNo: workspaceProjectNo.value, role: role.value, contracts: currentContracts.value, subjects: subjects.value, scopeKey: mode === 'contract' ? '' : fundScopeKey.value })
}, { immediate: true })
const entryCurrent = computed(() => financeEntryContextValid({ context: entryContext.value, mode: entryMode.value, allowed: entryAllowed.value, projectNo: workspaceProjectNo.value, role: role.value, payload: { projectNo: workspaceProjectNo.value }, contracts: currentContracts.value, subjects: subjects.value, scopeKey: entryMode.value === 'contract' ? '' : fundScopeKey.value }))
function openEntry(mode) {
  const detail = Object.keys(entryTypes).find(key => entryTypes[key] === mode)
  const menu = mode === 'contract' ? 'contract' : 'fund'
  if (detail && financeEditAllowed(menu) && (menu !== 'fund' || fundScopeValid.value)) router.push({ query: { ...route.query, detail } })
}
function closeEntry() { const { detail, record, mode, tab, ...query } = route.query; router.replace({ query }) }
function validEntry(mode, payload) {
  return financeEntryContextValid({ context: entryContext.value, mode, allowed: entryAllowed.value, projectNo: workspaceProjectNo.value, role: role.value, payload, contracts: currentContracts.value, subjects: subjects.value, scopeKey: mode === 'contract' ? '' : fundScopeKey.value }) && (!fundScopeRequested.value || mode === 'contract' || String(payload.contractId) === fundScopeKey.value)
}
function nextEntryId(rows) { let id = Date.now(); while (rows.some(row => row.id === id)) id++; return id }
function finishEntry() { entryForm.value?.markBaseline(); closeEntry() }


const pendingExpenseCount = computed(() => currentExpenses.value.filter(x => x.status === '待审批').length)
const pendingContractCount = computed(() => currentContracts.value.filter(x => x.status === '待机构审批').length)

const contractRows = computed(() => {
  const key = contractKeyword.value.trim().toLowerCase()
  return currentContracts.value.filter(item => {
    const matchKey = !key || [item.contractNo, item.contractName, item.initiator, item.initiatorType]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey && (!contractStatus.value || item.status === contractStatus.value)
  })
})

const contractStatusOptions = computed(() => [...new Set(currentContracts.value.map(x => x.status).filter(Boolean))])
const {
  currentPage: contractCurrentPage,
  pageSize: contractPageSize,
  pagedRows: pagedContractRows,
  total: contractTotal
} = useListPagination(contractRows)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, String(projectId.value || ''), 'finance', 'contract'])), { keyword: contractKeyword, status: contractStatus, currentPage: contractCurrentPage, pageSize: contractPageSize }, contractTotal)

function summarizeFinance(contractList, incomeList, expenseList) {
  const effectiveContracts = contractList.filter(x => x.status === '已生效')
  const contractAmount = effectiveContracts.reduce((sum, x) => sum + Number(x.amount || 0), 0)
  const receivedAmount = incomeList.reduce((sum, x) => sum + Number(x.amount || 0), 0)
  const paidExpenses = expenseList.filter(x => ['审批通过', '已支付'].includes(x.status))
  const expenseAmount = paidExpenses.reduce((sum, x) => sum + Number(x.amount || 0), 0)
  const balance = receivedAmount - expenseAmount
  const { rate, barRate: progressValue } = financeProgress(receivedAmount, contractAmount)
  return {
    contractAmount,
    receivedAmount,
    expenseAmount,
    balance,
    progressValue,
    progress: rate === null ? '—' : `${rate}%`,
    progressAvailable: rate !== null
  }
}
const financeSummary = computed(() => summarizeFinance(currentContracts.value, currentIncomes.value, currentExpenses.value))
const fundSummary = computed(() => summarizeFinance(fundContracts.value, fundIncomes.value, fundExpenses.value))

const summaryRows = computed(() => currentProject.value ? [{ ...currentProject.value, ...financeSummary.value }] : [])

/* ---------- 合同详情（含付款计划、合同附件、单合同经费执行） ---------- */
const contractDetailOpen = computed(() => route.query.detail === 'finance-contract')
const detailAllowed = computed(() => validScope.value && activeKey.value === 'contract' && visibleMenus.value.some(item => item.key === 'contract'))
const budgetContext = ref(null)
watch([budgetVisible, detailAllowed], ([open, allowed]) => {
  if (!open) budgetContext.value = null
  else if (allowed && !budgetContext.value) budgetContext.value = { projectId: projectId.value, projectNo: workspaceProjectNo.value, role: role.value }
}, { immediate: true })
const budgetAvailable = computed(() => !!budgetContext.value && detailAllowed.value && budgetContext.value.projectId === projectId.value && budgetContext.value.projectNo === workspaceProjectNo.value && budgetContext.value.role === role.value)

const detailContract = computed(() => {
  if (!contractDetailOpen.value || !detailAllowed.value || typeof route.query.record !== 'string' || !route.query.record) return null
  const matches = currentContracts.value.filter(row => row.id != null && String(row.id) === route.query.record)
  return matches.length === 1 ? matches[0] : null
})
function openContractDetail(row) {
  if (!detailAllowed.value || row?.id == null || !currentContracts.value.includes(row) || currentContracts.value.filter(item => String(item.id) === String(row.id)).length !== 1) return ElMessage.warning('合同不存在、编号不唯一或当前无权访问')
  const { interviewFrom, ...query } = route.query
  router.push({ query: { ...query, detail: 'finance-contract', record: String(row.id) } })
}
const interviewReturn = computed(() => {
  const evidence = resolveInterviewEvidence(workspaceProjectNo.value, projectRows, contracts.value, undefined, dayText())
  return interviewFinanceReturn({ source: route.query.interviewFrom, stateSource: globalThis.window?.history?.state?.ctmsInterviewSource, scenario: route.query.scenario, stateReplay: globalThis.window?.history?.state?.ctmsInterviewReplay, projectId: projectId.value, projectNo: workspaceProjectNo.value, record: route.query.record, contractNo: detailContract.value?.contractNo, evidenceValid: detailAllowed.value && evidence.contract === detailContract.value, canAccess: target => !roleChangeDestination(router.resolve(target), role.value) })
})
function closeContractDetail() {
  const target = interviewReturn.value
  if (target) {
    if (window.history.state?.back === router.resolve(target).fullPath) router.back()
    else router.replace(target)
    return
  }
  const { detail, record, mode, tab, interviewFrom, ...query } = route.query
  router.replace({ query })
}
const detailIncomes = computed(() => detailContract.value ? currentIncomes.value.filter(x => x.contractId != null && String(x.contractId) === String(detailContract.value.id)) : [])
const detailExpenses = computed(() => detailContract.value ? currentExpenses.value.filter(x => x.contractId != null && String(x.contractId) === String(detailContract.value.id)) : [])

/** 概览卡片所需的计数（金额见 financeSummary） */
const financeCounts = computed(() => {
  const total = currentContracts.value.length
  const effective = currentContracts.value.filter(x => x.status === '已生效').length
  return {
    totalContracts: total,
    effectiveContracts: effective,
    effectiveRate: total ? Math.round(effective / total * 100) : 0,
    paidExpenses: currentExpenses.value.filter(x => ['审批通过', '已支付'].includes(x.status)).length,
    incomes: currentIncomes.value.length,
    pending: pendingContractCount.value + pendingExpenseCount.value
  }
})


const fundLedger = computed(() => {
  const incomeRows = fundIncomes.value.map(row => ({
    id: `income-${row.id}`,
    type: '入账',
    no: row.incomeNo,
    date: row.date,
    subject: row.remark || '项目经费入账',
    counterparty: row.payer,
    amount: Number(row.amount || 0),
    status: '已入账',
    attachment: row.invoiceFile || row.voucherFile || '',
    operator: row.operator || '',
    raw: row
  }))
  const expenseRows = fundExpenses.value.map(row => ({
    id: `expense-${row.id}`,
    type: '支出',
    no: row.expenseNo,
    date: row.date,
    subject: row.subject,
    counterparty: row.payee,
    amount: Number(row.amount || 0),
    status: row.status,
    attachment: row.reimbursementNo || '',
    operator: row.applicant || '',
    raw: row
  }))
  return [...incomeRows, ...expenseRows].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.no).localeCompare(String(a.no)))
})

const fundStatusOptions = computed(() => [...new Set(fundLedger.value.map(x => x.status).filter(Boolean))])
const fundRows = computed(() => {
  const key = fundKeyword.value.trim().toLowerCase()
  return fundLedger.value.filter(item => {
    const matchKey = !key || [item.no, item.subject, item.counterparty, item.operator]
      .some(v => String(v || '').toLowerCase().includes(key))
    return matchKey && (!fundType.value || item.type === fundType.value) && (!fundStatus.value || item.status === fundStatus.value)
  })
})
const {
  currentPage: fundCurrentPage,
  pageSize: fundPageSize,
  pagedRows: pagedFundRows,
  total: fundTotal
} = useListPagination(fundRows)
useRoleListState(role, computed(() => JSON.stringify([currentAccount, String(projectId.value || ''), 'finance', 'fund', fundScopeRequested.value ? route.query.financeContract : 'all'])), { keyword: fundKeyword, type: fundType, status: fundStatus, currentPage: fundCurrentPage, pageSize: fundPageSize }, fundTotal)

const money = value => `¥${Number(value || 0).toLocaleString('zh-CN')}`

function contractStatusType(value) {
  if (value === '已生效') return 'success'
  if (value.includes('待')) return 'warning'
  if (value.includes('驳回') || value.includes('终止')) return 'danger'
  return 'info'
}

function fundStatusType(value) {
  if (['已入账', '已支付', '审批通过'].includes(value)) return 'success'
  if (value.includes('待')) return 'warning'
  if (value.includes('驳回')) return 'danger'
  return 'info'
}

function switchMenu(key) {
  activeKey.value = key
}

function openContract() { openEntry('contract') }
function openIncome() { openEntry('income') }
function openExpense() { openEntry('expense') }
function openContractFund(row) {
  if (!validScope.value || !visibleMenus.value.some(item => item.key === 'fund') || !row || row.id == null || !row.contractNo || currentContracts.value.filter(item => String(item.id) === String(row.id)).length !== 1 || currentContracts.value.filter(item => item.contractNo === row.contractNo).length !== 1 || !currentContracts.value.includes(row)) return ElMessage.warning('合同不存在、编号不唯一或无权访问经费管理')
  const { detail, record, mode, tab, interviewFrom, ...query } = route.query
  return router.push({ query: { ...query, view: 'fund', financeContract: String(row.id) } })
}
function clearFundScope() {
  const { financeContract, ...query } = route.query
  router.push({ query })
}

function updateSubjects(value, context) {
  if (!financeEditAllowed('subject') || !context || context.role !== role.value || context.projectNo !== workspaceProjectNo.value || context.snapshot !== JSON.stringify(subjects.value) || !Array.isArray(value)) {
    ElMessage.warning('项目、权限或科目已变化，请重新核对')
    return false
  }
  const before = JSON.stringify(subjects.value)
  subjects.value = value
  logFinanceAudit({ projectNo: workspaceProjectNo.value, operator: currentAccount, role: role.value, action: '经费科目维护', target: '共享经费科目', detail: '通过当前项目入口维护共享科目', before, after: JSON.stringify(value) })
  return true
}

function saveContract(payload) {
  if (!validEntry('contract', payload) || (payload.contractType === '补充协议' && currentContracts.value.filter(row => row.id === payload.parentContractId && row.contractType === '主合同').length !== 1)) return ElMessage.warning('项目、权限或关联合同已变化，请重新填写')
  if (currentContracts.value.some(row => String(row.contractNo).trim() === payload.contractNo.trim())) return ElMessage.warning('合同编号已存在')
  contracts.value.push({
    id: nextEntryId(contracts.value),
    ...payload,
    status: '待机构审批',
    approvedAt: '',
    institutionKeeper: '机构办公室',
    approvalOpinion: ''
  })
  logFinanceAudit({ projectNo: workspaceProjectNo.value, operator: currentAccount, role: role.value, action: '合同登记', target: payload.contractNo, detail: `提交合同审批；金额 ${money(payload.amount)}` })
  finishEntry()
  ElMessage.success('合同已提交机构审批')
}

function approveContract({ item, result, opinion }) {
  const matches = currentContracts.value.filter(x => String(x.id) === String(item?.id))
  const row = matches[0]
  if (!approvalEditAllowed('contract-approval') || route.query.detail !== 'finance-approval' || String(route.query.record) !== String(item?.id) || matches.length !== 1 || row !== item || !row.contractNo || currentContracts.value.filter(x => x.contractNo === row.contractNo).length !== 1 || row.status !== '待机构审批' || !['通过', '驳回'].includes(result) || !String(opinion || '').trim()) return ElMessage.warning('项目、权限或审批记录已变化，请重新选择')
  logFinanceAudit({ projectNo: workspaceProjectNo.value, action: '合同审批', target: `${row.contractNo} / ${row.contractName}（${row.initiator}）`, detail: `审批结果：${result}；金额 ${money(row.amount)}；意见：${opinion}`, operator: currentAccount, role: role.value })
  row.approvalOpinion = opinion
  row.approvedAt = nowText()
  row.status = result === '通过' ? '已生效' : '已驳回'
  ElMessage[result === '通过' ? 'success' : 'error'](`模拟合同审批已${result}，仅在当前会话有效`)
}

function saveIncome(payload) {
  if (!validEntry('income', payload) || currentContracts.value.filter(row => row.id === payload.contractId).length !== 1) return ElMessage.warning('项目、权限或关联合同已变化，请重新填写')
  const id = nextEntryId(incomes.value)
  const incomeNo = `IN-${id}`
  incomes.value.unshift({ id, incomeNo, operator: '财务人员', ...payload })
  logFinanceAudit({ projectNo: workspaceProjectNo.value, operator: currentAccount, role: role.value, action: '经费入账登记', target: incomeNo, detail: `付款方 ${payload.payer || '—'}；金额 ${money(payload.amount)}` })
  finishEntry()
  ElMessage.success('经费入账已记录')
}

function saveExpense(payload) {
  if (!validEntry('expense', payload) || currentContracts.value.filter(row => row.id === payload.contractId).length !== 1 || subjects.value.filter(row => row.code === payload.subjectCode && row.enabled).length !== 1) return ElMessage.warning('项目、权限、合同或科目已变化，请重新填写')
  const id = nextEntryId(expenses.value)
  const expenseNo = `OUT-${id}`
  expenses.value.unshift({
    id,
    expenseNo,
    status: '待审批',
    approvalOpinion: '',
    approvedAt: '',
    reimbursementNo: '',
    ...payload
  })
  logFinanceAudit({ projectNo: workspaceProjectNo.value, operator: currentAccount, role: role.value, action: '经费支出登记', target: expenseNo, detail: `提交支出审批；科目 ${payload.subject || '—'}；金额 ${money(payload.amount)}` })
  finishEntry()
  ElMessage.success('支出申请已提交审批')
}

function approveExpense({ item, result, opinion }) {
  const matches = currentExpenses.value.filter(x => String(x.id) === String(item?.id))
  const row = matches[0]
  if (!approvalEditAllowed('expense-approval') || route.query.detail !== 'finance-approval' || String(route.query.record) !== String(item?.id) || matches.length !== 1 || row !== item || !row.expenseNo || currentExpenses.value.filter(x => x.expenseNo === row.expenseNo).length !== 1 || row.status !== '待审批' || !['通过', '驳回'].includes(result) || !String(opinion || '').trim()) return ElMessage.warning('项目、权限或审批记录已变化，请重新选择')
  logFinanceAudit({ projectNo: workspaceProjectNo.value, action: '付款审批', target: `${row.expenseNo} / ${row.subject} / ${row.payee}`, detail: `审批结果：${result}；金额 ${money(row.amount)}${row.voucher ? `；凭证 ${row.voucher}` : ''}；意见：${opinion}`, operator: currentAccount, role: role.value })
  row.approvalOpinion = opinion
  row.approvedAt = nowText()
  if (result === '通过') {
    row.status = '审批通过'
    row.reimbursementNo = `BX-${row.projectNo.replace('CTMS-2026-', '')}-${String(row.id).slice(-6)}`
    ElMessage.success('模拟支出审批通过，已生成会话内报销单')
  } else {
    row.status = '已驳回'
    ElMessage.error('模拟支出申请已驳回，仅在当前会话有效')
  }
}

function downloadReimbursement(row) {
  const raw = row.raw || row
  if (!reimbursementAvailable(raw)) return ElMessage.warning('报销单不存在、尚未生成或当前无权访问')
  const lines = [
    ['报销单号', raw.reimbursementNo || raw.expenseNo],
    ['经费科目', raw.subject],
    ['收款方', raw.payee],
    ['金额', raw.amount],
    ['申请人', raw.applicant],
    ['审批意见', raw.approvalOpinion || '']
  ]
  downloadCsv(`${raw.reimbursementNo || raw.expenseNo}_报销单.csv`, lines[0], lines.slice(1))
  logFinanceAudit({ projectNo: workspaceProjectNo.value, operator: currentAccount, role: role.value, action: '报销单导出', target: raw.reimbursementNo || raw.expenseNo, detail: `导出支出 ${raw.expenseNo} 的报销单` })
}

function reimbursementAvailable(row) {
  return canDownloadReimbursement({ row, expenses: currentExpenses.value, projectNo: workspaceProjectNo.value, allowed: validScope.value && activeKey.value === 'fund' && visibleMenus.value.some(item => item.key === 'fund') })
}

function exportStats() {
  const header = ['项目编号', '申办方', '合同金额', '累计到账', '累计出账', '可用余额', '收费进程']
  const body = summaryRows.value.map(x => [x.projectNo, x.sponsor, x.contractAmount, x.receivedAmount, x.expenseAmount, x.balance, x.progress])
  downloadCsv('项目财务统计.csv', header, body)
  ElMessage.success('项目财务统计已导出')
}

const { draft: tableFilterDraft, apply: confirmTableFilters } = useFilterDraft({ contractKeyword, contractStatus })
const { draft: tableFilterDraft2, apply: confirmTableFilters2 } = useFilterDraft({ fundKeyword, fundType, fundStatus })
</script>

<template>
  <div class="platform-settings-shell finance-settings-shell">
    <FinanceSecondaryMenu :items="visibleMenus" :active-key="activeKey" @change="switchMenu" />

    <section v-show="validScope" class="project-secondary-content finance-secondary-content">
      <el-empty v-if="!menuAccessible && !contractDetailOpen && !budgetVisible && !entryMode" description="当前角色无权访问此页面" />
      <div v-if="openedMenu === activeKey" v-show="menuAccessible && !contractDetailOpen && !budgetVisible && !entryMode" :inert="!menuAccessible || undefined" class="finance-view-underlay">
      <PageFrame v-if="activeKey === 'contract'" class="management-table-wrap finance-panel-wrap">
    <PageHeader title="合同管理" />
        <!-- 合同概览（合同页签） -->
        <div class="finance-overview-cards">
          <div class="finance-overview-card">
            <span>合同总额</span>
            <b>{{ money(financeSummary.contractAmount) }}</b>
            <small>按已生效合同自动汇总</small>
          </div>
          <div class="finance-overview-card">
            <span>已生效合同</span>
            <b>{{ financeCounts.effectiveContracts }} 份</b>
            <small>占全部合同 {{ financeCounts.effectiveRate }}%</small>
          </div>
          <div class="finance-overview-card">
            <span>待机构审批</span>
            <b :class="pendingContractCount ? 'pending-warn' : ''">{{ pendingContractCount }} 份</b>
            <small>审批通过后计入合同预算基线</small>
          </div>
          <div class="finance-overview-card">
            <span>已到账</span>
            <b class="income-money-cell">{{ money(financeSummary.receivedAmount) }}</b>
            <small>到账进度 {{ financeSummary.progress }} · 共 {{ financeCounts.incomes }} 笔</small>
          </div>
          <div class="finance-overview-card">
            <span>可用余额</span>
            <b :class="financeSummary.balance < 0 ? 'balance-negative' : 'balance-positive'">{{ money(financeSummary.balance) }}</b>
            <small>已到账 − 已支出</small>
          </div>
        </div>

        <div class="project-table-toolbar finance-toolbar">
          <div class="project-table-toolbar-left">
            <strong>合同管理</strong>
            <span>共 {{ contractRows.length }} 份</span>
          </div>
          <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
            <el-input
              v-model="tableFilterDraft.contractKeyword"
              clearable
              placeholder="合同编号 / 名称 / 发起方"
              class="management-search"
              :prefix-icon="Search"
            />
            <el-select v-model="tableFilterDraft.contractStatus" clearable placeholder="合同状态" class="management-select">
              <el-option v-for="item in contractStatusOptions" :key="item" :label="item" :value="item" />
            </el-select>
            <el-button type="primary" @click="confirmTableFilters">确定</el-button>
            <el-button :icon="Money" @click="openBudget">经费预算与税费</el-button>
            <el-button v-if="financeEditAllowed('contract')" :icon="Plus" @click="openContract">合同登记</el-button>
          </div>
        </div>

        <div v-if="pendingContractCount" class="compact-warning-bar">
          <span class="warning-label">合同待办</span>
          <span>待机构审批合同 {{ pendingContractCount }} 份</span>
          <span>审批通过的合同金额将自动计入经费管理的合同预算基线。</span>
        </div>

        <TableScrollRegion class="list-table-scroll" label="合同管理">
          <el-table data-ctms-table-id="c181fb03-1" :data="pagedContractRows" border stripe height="100%" size="small" class="project-display-table finance-table">
            <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
            <el-table-column prop="contractNo" label="合同编号" width="175" fixed="left" />
            <el-table-column prop="contractName" label="合同名称" min-width="260" show-overflow-tooltip />
            <el-table-column prop="initiatorType" label="发起方类型" width="105" />
            <el-table-column prop="initiator" label="发起方" min-width="170" show-overflow-tooltip />
            <el-table-column prop="submittedAt" label="提交日期" width="115" />
            <el-table-column prop="approvedAt" label="审批时间" width="165">
              <template #default="scope">{{ scope.row.approvedAt || '—' }}</template>
            </el-table-column>
            <el-table-column prop="institutionKeeper" label="机构管理" width="120" />
            <el-table-column label="合同金额" width="135" align="right" fixed="right">
              <template #default="scope"><b class="money-cell">{{ money(scope.row.amount) }}</b></template>
            </el-table-column>
            <el-table-column label="合同状态" width="115" fixed="right">
              <template #default="scope">
                <el-tag :type="contractStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="scope">
                <span class="finance-action-object">{{ scope.row.contractNo }}</span>
                <el-button type="primary" text   :aria-label="`查看合同 ${scope.row.contractNo}`" @click="openContractDetail(scope.row)">详情</el-button>
                <el-button type="primary" text   :aria-label="`查看合同经费执行 ${scope.row.contractNo}`" @click="openContractFund(scope.row)">经费执行</el-button>
              </template>
            </el-table-column>
          </el-table>
        </TableScrollRegion>

        <PaginationScrollRegion label="财务合同">
      <el-pagination
            v-model:current-page="contractCurrentPage"
            v-model:page-size="contractPageSize"
            :page-sizes="[10, 20, 50, 100]"
            :total="contractRows.length"
            layout="total, sizes, prev, pager, next, jumper"
            small
            background
          />
    </PaginationScrollRegion>
      </PageFrame>

      <PageFrame v-else-if="activeKey === 'fund'" class="management-table-wrap finance-panel-wrap finance-fund-panel">
    <PageHeader title="资金管理" />
        <el-alert v-if="fundScopeRequested" :title="fundContract ? `当前合同：${fundContract.contractNo} · ${fundContract.contractName}` : '合同不存在、编号不唯一或不属于当前项目'" :type="fundContract ? 'info' : 'warning'" :closable="false" show-icon>
          <el-button link type="primary" @click="clearFundScope">查看全部项目流水</el-button>
        </el-alert>
        <div class="project-table-toolbar finance-toolbar">
          <div class="project-table-toolbar-left">
            <strong>经费管理</strong>
            <span>共 {{ fundRows.length }} 条</span>
          </div>
          <div class="project-table-toolbar-right wrap-actions ctms-filter-strip">
            <el-input
              v-model="tableFilterDraft2.fundKeyword"
              clearable
              placeholder="流水号 / 科目 / 往来方"
              class="management-search"
              :prefix-icon="Search"
            />
            <el-select v-model="tableFilterDraft2.fundType" clearable placeholder="收支类型" class="management-select finance-small-select">
              <el-option label="入账" value="入账" />
              <el-option label="支出" value="支出" />
            </el-select>
            <el-select v-model="tableFilterDraft2.fundStatus" clearable placeholder="状态" class="management-select finance-small-select">
              <el-option v-for="item in fundStatusOptions" :key="item" :label="item" :value="item" />
            </el-select>
            <el-button type="primary" @click="confirmTableFilters2">确定</el-button>
            <el-button v-if="financeEditAllowed('fund') && fundScopeValid" @click="openIncome">经费入账</el-button>
            <el-button v-if="financeEditAllowed('fund') && fundScopeValid" :icon="Plus" @click="openExpense">经费支出</el-button>
          </div>
        </div>

        <div v-if="fundScopeValid" class="finance-overview-cards">
          <div class="finance-overview-card">
            <span>合同预算</span>
            <b>{{ money(fundSummary.contractAmount) }}</b>
            <small>按已生效合同自动汇总</small>
          </div>
          <div class="finance-overview-card">
            <span>累计到账</span>
            <b>{{ money(fundSummary.receivedAmount) }}</b>
            <small>申办方 / CRO 实际到款</small>
          </div>
          <div class="finance-overview-card">
            <span>累计支出</span>
            <b>{{ money(fundSummary.expenseAmount) }}</b>
            <small>已审批通过或已支付</small>
          </div>
          <div class="finance-overview-card">
            <span>可用余额</span>
            <b>{{ money(fundSummary.balance) }}</b>
            <small>累计到账 - 累计支出</small>
          </div>
          <div class="finance-overview-card finance-progress-card">
            <span>到账进度</span>
            <b>{{ fundSummary.progress }}</b>
            <el-progress v-if="fundSummary.progressAvailable" :percentage="fundSummary.progressValue" :stroke-width="8" :show-text="false" />
          </div>
        </div>

        <div v-if="fundScopeValid && fundExpenses.some(x => x.status === '待审批')" class="compact-warning-bar finance-fund-warning">
          <span class="warning-label">经费待办</span>
          <span>待审批支出 {{ fundExpenses.filter(x => x.status === '待审批').length }} 笔</span>
          <span>审批通过后自动进入经费执行统计，并生成报销单号。</span>
        </div>

        <TableScrollRegion class="list-table-scroll" label="经费管理">
          <el-table data-ctms-table-id="c181fb03-2" :data="pagedFundRows" border stripe height="100%" size="small" class="project-display-table finance-table">
            <el-table-column type="index" label="序号" width="58" align="center" fixed="left" />
            <el-table-column label="收支类型" width="90" fixed="left">
              <template #default="scope">
                <el-tag :type="scope.row.type === '入账' ? 'success' : 'warning'" effect="plain" size="small">{{ scope.row.type }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="no" label="流水编号" width="158" fixed="left" />
            <el-table-column prop="date" label="日期" width="110" />
            <el-table-column prop="subject" label="经费科目 / 摘要" min-width="170" show-overflow-tooltip />
            <el-table-column prop="counterparty" label="付款方 / 收款方" min-width="170" show-overflow-tooltip />
            <el-table-column prop="operator" label="经办人" width="110" />
            <el-table-column label="凭证 / 报销单" min-width="158" show-overflow-tooltip>
              <template #default="scope">{{ scope.row.attachment || '—' }}</template>
            </el-table-column>
            <el-table-column label="金额" width="130" align="right" fixed="right">
              <template #default="scope">
                <b :class="scope.row.type === '入账' ? 'income-money-cell' : ['审批通过', '已支付'].includes(scope.row.status) ? 'expense-money-cell' : ''">
                  {{ scope.row.type === '入账' ? '+' : ['审批通过', '已支付'].includes(scope.row.status) ? '-' : '' }}{{ money(scope.row.amount) }}
                </b>
                <small v-if="scope.row.type === '支出' && !['审批通过', '已支付'].includes(scope.row.status)" class="finance-unincluded-amount">未计入支出</small>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="105" fixed="right">
              <template #default="scope">
                <el-tag :type="fundStatusType(scope.row.status)" effect="plain" size="small">{{ scope.row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="scope">
                <template v-if="scope.row.type === '支出' && reimbursementAvailable(scope.row.raw)">
                  <span class="finance-action-object">{{ scope.row.no }}</span>
                  <el-button type="primary" text   :aria-label="`下载报销单 ${scope.row.no}`" @click="downloadReimbursement(scope.row)">报销单</el-button>
                </template>
                <span v-else class="table-operation-placeholder">—</span>
              </template>
            </el-table-column>
          </el-table>
        </TableScrollRegion>

        <PaginationScrollRegion label="项目经费">
      <el-pagination
            v-model:current-page="fundCurrentPage"
            v-model:page-size="fundPageSize"
            :page-sizes="[10, 20, 50, 100]"
            :total="fundRows.length"
            layout="total, sizes, prev, pager, next, jumper"
            small
            background
          />
    </PaginationScrollRegion>
      </PageFrame>
      <FinanceContractApprovalView
        v-else-if="activeKey === 'contract-approval'"
        :contracts="currentContracts"
        :project-no="workspaceProjectNo"
        :role="role"
        :allowed="validScope && visibleMenus.some(item => item.key === 'contract-approval')"
        :editable="approvalEditAllowed('contract-approval')"
        :can-edit="() => approvalEditAllowed('contract-approval')"
        @approve="approveContract"
      />
      <FinanceSubjectView
        v-else-if="activeKey === 'subject'"
        :subjects="subjects"
        :project-no="workspaceProjectNo"
        :role="role"
        :allowed="validScope && visibleMenus.some(item => item.key === 'subject')"
        :editable="financeEditAllowed('subject')"
        :can-edit="() => financeEditAllowed('subject')"
        :save-subjects="updateSubjects"
        :expenses="currentExpenses"
        :referenced-subject-codes="expenses.map(row => row.subjectCode).filter(Boolean)"
        :referenced-subject-names="expenses.map(row => row.subject).filter(Boolean)"
      />
      <FinanceExpenseApprovalView
        v-else-if="activeKey === 'expense-approval'"
        :expenses="currentExpenses"
        :project-no="workspaceProjectNo"
        :role="role"
        :allowed="validScope && visibleMenus.some(item => item.key === 'expense-approval')"
        :editable="approvalEditAllowed('expense-approval')"
        :can-edit="() => approvalEditAllowed('expense-approval')"
        @approve="approveExpense"
      />
      <FinanceAuditView v-else-if="activeKey === 'audit'" />
      <FinanceStatisticsView v-else-if="activeKey === 'statistics'" :contracts="currentContracts" :incomes="currentIncomes" :expenses="currentExpenses" :subjects="subjects" />
      </div>
      <FinanceContractDialog v-if="entryMode === 'contract' && entryContext" ref="entryForm" :model-value="true" :available="entryCurrent" :context-lost="!!entryContext" :projects="projects" :contracts="currentContracts" :project-no="entryContext.projectNo" @update:model-value="closeEntry" @save="saveContract" />
      <FinanceIncomeDialog v-if="entryMode === 'income' && entryContext" ref="entryForm" :model-value="true" :available="entryCurrent" :context-lost="!!entryContext" :projects="projects" :contracts="fundContracts" :project-no="entryContext.projectNo" @update:model-value="closeEntry" @save="saveIncome" />
      <FinanceExpenseDialog v-if="entryMode === 'expense' && entryContext" ref="entryForm" :model-value="true" :available="entryCurrent" :context-lost="!!entryContext" :projects="projects" :contracts="fundContracts" :subjects="subjects" :project-no="entryContext.projectNo" @update:model-value="closeEntry" @save="saveExpense" />
      <PageFrame kind="workspace" v-if="entryMode && !entryContext" class="finance-detail-page">
        <PageHeader title="财务记录不可用">
          <template #back><PageBackButton @click="closeEntry">返回财务台账</PageBackButton></template>
        </PageHeader>
        <el-empty description="当前项目不存在或无权操作" />
      </PageFrame>
      <section v-if="budgetVisible" class="finance-detail-page">
        <FinanceBudgetDialog v-if="budgetContext" v-show="budgetAvailable" :model-value="true" @update:model-value="closeContractDetail" />
        <el-empty v-if="!budgetAvailable" :description="budgetContext ? '项目或角色已变化，试算草稿已保留；恢复原上下文后可继续。' : '当前项目不存在或无权查看预算试算'" />
      </section>
      <PageFrame kind="workspace" v-if="contractDetailOpen" class="finance-detail-page">
        <PageHeader title="合同详情"><template #back><PageBackButton @click="closeContractDetail">{{ interviewReturn ? '返回证据来源' : '返回合同列表' }}</PageBackButton></template></PageHeader>
        <FinanceContractDetailDrawer v-if="detailContract" :contract="detailContract" :incomes="detailIncomes" :expenses="detailExpenses" :can-view-fund="visibleMenus.some(item => item.key === 'fund')" @view-fund="openContractFund(detailContract)" />
        <el-empty v-else description="合同不存在、编号不唯一、所属项目不匹配或当前角色无权查看" />
      </PageFrame>
    </section>

    <el-alert v-if="!validScope" title="当前项目不存在或项目编号无法唯一确认，财务数据暂不可用。" type="warning" :closable="false" show-icon />

  </div>
</template>

<style scoped>
.finance-fund-panel > .el-alert { flex: 0 0 auto; }
.finance-action-object { display: none; }
@media (max-width: 767px) {
  .finance-action-object { display: block; color: var(--ctms-text-2); font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); overflow-wrap: anywhere; }
}
.finance-menu-hint { font-size: var(--ctms-fs-aux); line-height: var(--ctms-lh-aux); color: var(--ctms-text-2); }
/* 让概览卡片与页签内容纵向排布（.finance-overview-cards 已是 flex: 0 0 96px） */
.finance-secondary-content {
  display: flex;
  flex-direction: column;
}
.finance-view-underlay { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.finance-detail-page { height: 100%; min-height: 0; overflow: auto; background: var(--ctms-page-bg); }
@media (max-width: 767px) {
  .finance-detail-page :deep(.finance-contract-overview) { grid-template-columns: minmax(0, 1fr); }
  .finance-detail-page :deep(.finance-contract-overview > div) { min-width: 0; grid-template-columns: 88px minmax(0, 1fr); border-right: 0; border-bottom: 1px solid var(--ctms-border-light); }
  .finance-detail-page :deep(.finance-contract-overview > div:last-child) { border-bottom: 0; }
  .finance-detail-page :deep(.finance-contract-overview b) { min-width: 0; overflow-wrap: anywhere; }
  .finance-view-underlay .finance-overview-cards { flex: 0 0 auto; min-height: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); overflow: visible; }
  .finance-view-underlay .finance-overview-card > b, .finance-view-underlay .finance-overview-card > small { white-space: normal; overflow-wrap: anywhere; }
  .finance-view-underlay .finance-toolbar { align-items: stretch; flex-direction: column; gap: 8px; }
  .finance-view-underlay .finance-toolbar .project-table-toolbar-right { flex: 0 0 auto; width: 100%; justify-content: flex-start; }
  .finance-view-underlay .finance-toolbar :deep(.management-search) { width: 100%; }
  .finance-view-underlay .compact-warning-bar { height: auto; flex-wrap: wrap; }
}
.finance-view-underlay > .finance-panel-wrap {
  flex: 1 1 auto;
  min-height: 0;
  height: auto;
}
.balance-positive { color: #2e7d52 !important; }
.balance-negative { color: #d64545 !important; }
.pending-warn { color: #d99a29 !important; }
.finance-unincluded-amount { display: block; color: var(--ctms-text-2); font-size: 12px; font-weight: normal; line-height: 1.4; }
</style>
