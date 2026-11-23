import { canUseInterviewExecution } from './interviewScenario.js'
import { getUserProjectRoles, defaultRolePermissionKeys, userRows } from '../data/platformManagement.js'
import { roleChangeDestination } from './roleTransition.js'
import { HANDOFF, handoffAccess, handoffRevision } from './recruitmentHandoff.js'
import { assessClosingDrugEvidence } from '../data/closingDrugReconciliation.js'
import { demoConsent, demoVisit, demoCriteria, demoDispense, demoRecovery, closingDayFixtures } from '../data/interviewExecutionFixtures.js'
import { executionDate, executionIdentity as x, executionPages, executionPath } from './interviewExecutionRoutes.js'

export function executionContextAllowed(context) {
  const { account, role, projectId, projectNo, scopeValid } = context
  if (!account || !role || !scopeValid || projectId !== x.projectId || projectNo !== x.projectNo) return false
  return userRows.some(user => user.account === account && user.status === '启用' &&
    (user.systemRoles?.includes(role) || user.projectRoles.some(item => [projectId, projectNo].includes(String(item.projectId))))) &&
    getUserProjectRoles(account, projectId).includes(role)
}

export function executionPageAllowed(context, page) {
  const dest = executionPath(page)
  return !!dest && executionContextAllowed(context) && !roleChangeDestination(dest, context.role)
}

const actionPages = {
  create: 'participant', consent: 'participant', withdrawConsent: 'participant', screen: 'participant',
  enroll: 'participant', fail: 'participant', visit: 'visit',
  dispense: 'dispense', recover: 'recover', drugProof: 'closing', close: 'closing'
}

export function canExecuteAction(context, action) {
  const page = actionPages[action]
  if (context.page !== page || !executionPageAllowed(context, page)) return false
  const { segment, view } = executionPages[page]
  const edits = (defaultRolePermissionKeys[context.role] || []).includes(`${segment}.${view}.edit`)
  const needsInvestigator = ['create', 'screen', 'enroll', 'fail'].includes(action)
  return edits && (!needsInvestigator || ['PI', 'Sub-I'].includes(context.role))
}

export function canResetExecution(context) {
  if (!executionPageAllowed(context, context.page)) return false
  const { segment, view } = executionPages[context.page]
  return ['participant', 'closing'].includes(context.page) &&
    (defaultRolePermissionKeys[context.role] || []).includes(`${segment}.${view}.edit`)
}

export function reviewedCandidate(handoff) {
  const event = handoff?.history?.at(-1)
  if (handoff?.status !== 'reviewed' || handoff.confirmation !== 'met' ||
      handoff.condition !== 'C1' || handoff.evidence !== 'E2' ||
      event?.action !== 'review' || event.confirmed !== 'met' || event.revision !== handoff.revision ||
      event.evidence !== handoff.evidence || event.condition !== handoff.condition ||
      !handoffAccess({ scoped: true, scopeValid: true, projectId: x.projectId, projectNo: x.projectNo, view: 'review', role: event.role, account: event.actor })) return null
  return { candidate: HANDOFF.candidate, revision: handoffRevision(handoff), by: event.actor, role: event.role, at: event.at, evidence: handoff.evidence }
}

export function createExecutionState(day = 'execution', revision = 1) {
  const head = { day, revision, baseline: revision, closing: null, decision: null, recoveryException: null, events: [] }
  if (day === 'closing') {
    return {
      ...head, candidateReview: { candidate: x.candidate, revision: '历史合成快照', evidence: 'E2' },
      screening: { outcome: 'pass', record: 'DEMO-FSC-001', date: executionDate.execution, checks: demoCriteria.map(item => ({ id: item.id, result: 'met' })) },
      consent: { ...demoConsent, status: '有效' }, enrollment: { id: x.enrollment, date: executionDate.execution },
      visit: { date: executionDate.execution, deviation: '' }, dispense: { ...demoDispense }, recovery: { ...demoRecovery },
      closing: closingDayFixtures()
    }
  }
  return { ...head, candidateReview: null, screening: null, consent: null, enrollment: null,
    visit: null, dispense: null, recovery: null }
}

export function validConsent(state) {
  const item = state.consent
  return item?.record === demoConsent.record && item?.status === '有效' && item.version === demoConsent.version &&
    item.date >= demoConsent.effective && item.date <= executionDate.execution
}

export function recoveryProblem(state, unit, quantity) {
  const record = state.dispense
  if (!record || record.projectNo !== x.projectNo || record.centerId !== x.centerId ||
      record.participant !== x.participant || record.visit !== x.visit || record.batch !== x.batch) return '缺少同一参与者与访视的发放凭证，无法回收核对。'
  if (unit !== state.dispense.unit) return `计数单位不一致，应为「${state.dispense.unit}」，请核对发放原单。`
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > state.dispense.quantity) return '回收数量超出本次发放范围。'
  return ''
}

export function centerChecks(state) {
  const scope = state.closing
  const valid = scope?.projectNo === x.projectNo && scope?.centerId === x.centerId
  const people = valid && Array.isArray(scope.participants) ? scope.participants : []
  const denominator = valid ? scope.participantDenominator : 0
  const donePeople = people.filter(person => person.centerId === x.centerId && person.source && ['已结束', '已退出'].includes(person.status))
  const validPeople = denominator > 0 && people.length === denominator && new Set(people.map(person => person.id)).size === people.length &&
    people.some(person => person.id === x.participant && person.screening === x.screening)
  const drugs = valid && Array.isArray(scope.drugs) ? scope.drugs.filter(row => row.centerId === x.centerId) : []
  const drug = assessClosingDrugEvidence(x.projectNo, drugs)
  const okDrug = valid && drug.done && drug.rows.length === scope.drugDenominator && drug.rows.some(row => row.batch === x.batch && row.unit === x.unit && row.sources.dispensed === x.dispense) &&
    drug.rows.some(row => row.batch === 'DEMO-CLOSE-01')
  const issue = valid && Array.isArray(scope.issues) && scope.issues.length > 0 && scope.issues.every(item => item.source && item.status === '已关闭')
  const report = valid && !!scope.report?.id && scope.report.status === '已签署'
  const finance = valid && !!scope.finance?.id && scope.finance.balance === 0 && scope.finance.status === '已结算'
  const docRecords = valid && Array.isArray(scope.documents?.records) ? scope.documents.records : []
  const docs = valid && scope.documents?.id === x.archive && Number.isInteger(scope.documents.required) && scope.documents.required > 0 &&
    docRecords.length === scope.documents.required && new Set(docRecords.filter(Boolean)).size === scope.documents.required
  return [
    { key: 'participants', label: '参与者结题', owner: '研究者', ok: validPeople && donePeople.length === people.length, summary: `${donePeople.length}/${denominator} 例已到终态`, sources: people.map(row => `${row.screening} · ${row.status} · ${row.source || '凭证缺失'}`) },
    { key: 'drugs', label: '药品清点', owner: '药品管理员／关中心核对人', ok: okDrug,
      summary: `${drug.rows.filter(row => row.result === '已核对').length}/${valid ? scope.drugDenominator : 0} 批已核对`, rows: drug.rows },
    { key: 'issues', label: '遗留问题', owner: '项目组', ok: issue, summary: issue ? '遗留问题已关闭' : '遗留问题未清', sources: valid && Array.isArray(scope.issues) ? scope.issues.map(row => `${row.id} · ${row.status} · ${row.source || '凭证缺失'}`) : [] },
    { key: 'report', label: '监查报告', owner: 'CRA', ok: report, summary: report ? '监查报告已签署' : '监查报告待核查', sources: valid && scope.report?.id ? [scope.report.id] : [] },
    { key: 'finance', label: '经费结算', owner: '财务人员', ok: finance, summary: finance ? '经费已结算 · 未结余额 0' : '检测到未结经费或来源缺失', sources: valid && scope.finance?.id ? [scope.finance.id] : [] },
    { key: 'documents', label: '文件完整性', owner: '档案查验人员', ok: docs,
      summary: valid && scope.documents ? `${docRecords.filter(Boolean).length}/${scope.documents.required} 项适用必需材料` : '缺少同中心归档清单',
      sources: docRecords }
  ]
}

const denied = error => ({ error })
const logged = (state, context, kind, at, updates, note = '') => ({
  state: { ...state, ...updates, revision: state.revision + 1, events: [...state.events,
    { kind, at, actor: context.account, role: context.role, note }] }
})

function drugProofProblem(state, proof, unit) {
  if (typeof proof !== 'string' || !proof.trim()) return 'DEMO-CLOSE-02 缺少原始发放凭证。'
  if (unit !== x.unit) return '凭证计数单位与 DEMO-CLOSE-02 不一致，应为「支」。'
  if (proof.trim() !== state.dispense?.id || state.dispense?.unit !== unit || state.dispense?.batch !== x.batch ||
      state.dispense?.participant !== x.participant || state.dispense?.visit !== x.visit ||
      state.dispense.projectNo !== x.projectNo || state.dispense.centerId !== x.centerId ||
      state.recovery?.dispense !== proof.trim() || state.recovery.unit !== unit ||
      state.recovery.projectNo !== x.projectNo || state.recovery.centerId !== x.centerId ||
      state.recovery.participant !== x.participant || state.recovery.visit !== x.visit || state.recovery.batch !== x.batch) return '凭证须匹配同一参与者、访视、发放和回收记录。'
  return ''
}

export function changeExecution(state, context, action, args = {}, at) {
  if (!at || !executionContextAllowed(context)) return denied('当前账号或项目无权操作。')
  if (!canUseInterviewExecution(context, state.day)) return denied('立项回放或未获准方案不能进行当前研究操作。请返回已启动场景。')
  if (action === 'reset') {
    if (!canResetExecution(context) || !Object.hasOwn(executionDate, args.day)) return denied('当前角色没有重置权限。')
    return { state: createExecutionState(args.day, state.revision + 1) }
  }
  if (!canExecuteAction(context, action)) return denied('当前角色或来源页无权执行此操作。')
  if (state.day === 'closing' && !['drugProof', 'close'].includes(action)) return denied('当前为关中心核对日的历史执行快照。')
  if (['drugProof', 'close'].includes(action) && (state.day !== 'closing' || state.decision)) return denied('请选择关中心核对日，或从归档查看已完成的决定。')
  const finish = (updates, note) => logged(state, context, action, at, updates, note)
  const note = typeof args.note === 'string' ? args.note.trim() : ''

  if (action === 'create') {
    const review = reviewedCandidate(args.handoff)
    if (state.candidateReview || !review) return denied('须先完成同一候选的 PI／授权研究者复核。')
    return finish({ candidateReview: review }, review.revision)
  }
  if (action === 'drugProof') {
    const problem = drugProofProblem(state, args.proof, args.unit)
    if (problem) return { ...finish({}, problem), error: problem }
    const source = state.closing?.drugs || []
    const matching = source.filter(row => row.projectNo === x.projectNo && row.centerId === x.centerId && row.batch === x.batch && row.unit === x.unit)
    const row = matching.length === 1 ? matching[0] : null
    if (!row || row.sources.dispensed) return denied('该批次已经补证或无法唯一定位。')
    if (row.dispensed !== state.dispense.quantity || row.recovered !== state.recovery.quantity) return denied('原单数量和批次清点数量不一致，待处理。')
    const drugs = source.map(item => item === row ? { ...item, sources: { ...item.sources, dispensed: state.dispense.id } } : item)
    return finish({ closing: { ...state.closing, drugs } }, state.dispense.id)
  }
  if (action === 'close') {
    const checks = centerChecks(state)
    const unresolved = checks.filter(check => !check.ok)
    if (unresolved.length) return denied(`关中心仍有未清项：${unresolved.map(check => check.label).join('、')}。`)
    const decision = { id: x.close, centerId: x.centerId, projectNo: x.projectNo, batch: x.archive,
      date: executionDate.closing, at, actor: context.account, role: context.role, checks }
    return finish({ decision }, decision.id)
  }
  if (!state.candidateReview) return denied('先建立此合成候选的筛选任务。')
  if (action === 'consent') {
    if (state.screening || validConsent(state)) return denied('当前同意记录有效或已有筛选记录。')
    if (args.version !== demoConsent.version) return denied(`同意版本与生效方案不符，应使用 ${demoConsent.version}。`)
    return finish({ consent: { ...demoConsent, status: '有效' } }, demoConsent.record)
  }
  if (action === 'withdrawConsent') {
    if (!validConsent(state) || state.screening) return denied('仅可撤销尚未开始正式筛选的本次合成同意。')
    return finish({ consent: { ...state.consent, status: '已撤销' } }, demoConsent.record)
  }
  if (!validConsent(state)) return denied('缺少有效知情同意，研究特异性操作已阻断。')
  if (action === 'screen') {
    const criteria = args.checks
    if (state.screening || !criteria || Object.keys(criteria).length !== demoCriteria.length ||
        !demoCriteria.every(item => ['met', 'conflict'].includes(criteria[item.id]))) return denied('须逐条确认两项纳排条件后登记正式筛选。')
    const outcome = demoCriteria.some(item => criteria[item.id] === 'conflict') ? 'fail' : 'pass'
    if (outcome === 'fail' && (!note || note.length > 200)) return denied('筛败须记录具体原因。')
    const checks = demoCriteria.map(item => ({ id: item.id, result: criteria[item.id] }))
    return finish({ screening: { outcome, record: 'DEMO-FSC-001', date: executionDate.execution, checks, reason: outcome === 'fail' ? note : '' } })
  }
  if (action === 'fail') {
    if (state.screening?.outcome !== 'fail' || state.screening.disposition || !state.screening.reason) return denied('请先登记含原因的正式筛选未通过。')
    return finish({ screening: { ...state.screening, disposition: '已登记筛败' } }, state.screening.reason)
  }
  if (action === 'enroll') {
    if (state.screening?.outcome !== 'pass' || state.enrollment) return denied('正式筛选通过后才可单独登记入组。')
    return finish({ enrollment: { id: x.enrollment, date: executionDate.execution } }, x.enrollment)
  }
  if (!state.enrollment) return denied('同一参与者尚未登记入组。')
  if (action === 'visit') {
    const day = args.date
    if (state.visit || ![demoVisit.plan, '2026-11-26'].includes(day)) return denied('请选择合成访视样本日期。')
    const deviation = day < demoVisit.from || day > demoVisit.to
    if (deviation && (!note || note.length > 200)) return denied('超出访视窗，须填写偏离处理说明。')
    return finish({ visit: { date: day, deviation: deviation ? note : '' } }, note)
  }
  if (action === 'dispense') {
    if (!state.visit || state.dispense) return denied('同一计划访视未完成或已登记发放。')
    return finish({ dispense: { ...demoDispense, date: state.visit.date } }, x.dispense)
  }
  if (action === 'recover') {
    const problem = recoveryProblem(state, args.unit, args.quantity)
    if (state.recovery) return denied('已登记本次回收。')
    if (problem) {
      const recoveryException = { reason: problem, actor: context.account, role: context.role, at, resolved: false }
      return { ...finish({ recoveryException }, problem), error: problem }
    }
    const recoveryException = state.recoveryException ? { ...state.recoveryException, resolved: true, resolution: x.recovery } : null
    return finish({ recoveryException, recovery: { ...demoRecovery, date: state.dispense.date, quantity: args.quantity } }, x.recovery)
  }
  return denied('无此操作。')
}
