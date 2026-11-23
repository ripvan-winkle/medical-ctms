import assert from 'node:assert/strict'
import { canExecuteAction, centerChecks, changeExecution, createExecutionState, executionPageAllowed, reviewedCandidate, validConsent } from '../../src/utils/interviewExecution.js'
import { executionCaseMatches, executionDate, executionIdentity as x, executionPath } from '../../src/utils/interviewExecutionRoutes.js'
import { applyHandoff, createHandoffState, HANDOFF, handoffRevision } from '../../src/utils/recruitmentHandoff.js'

const base = { projectId: x.projectId, projectNo: x.projectNo, scopeValid: true, account: 'user01' }
const pi = { ...base, page: 'participant', role: 'PI' }
const crc = { ...base, page: 'participant', role: 'CRC' }
const pharmacy = { ...base, role: '药品管理员' }
const office = { ...base, page: 'closing', role: '机构办秘书' }
const at = '2026-11-23T12:30:00.000Z'
function handoffStep(handoff, role, action) {
  const context = { ...base, scoped: true, role, view: role === 'PI' ? 'review' : 'screening' }
  const rev = handoffRevision(handoff)
  return applyHandoff(handoff, context, {
    action, reason: '合成流程证据', actor: context.account, role, rev,
    query: { view: context.view, record: HANDOFF.candidate, detail: HANDOFF.detail, rev }
  }, at)
}
const initial = createExecutionState()
const denied = (state, ctx, action, args, pattern) => assert.match(changeExecution(state, ctx, action, args, at).error || '', pattern)
const apply = (state, ctx, action, args) => {
  const result = changeExecution(state, ctx, action, args, at)
  assert.equal(result.error, undefined)
  return result.state
}
const pending = createHandoffState('00000000-1111-2222-3333-444444444444')
assert.equal(reviewedCandidate(pending), null)
denied(initial, pi, 'create', { handoff: pending }, /先完成同一候选/)
let handoff = handoffStep(pending, 'CRC', 'supplement')
handoff = handoffStep(handoff, 'CRC', 'submit')
handoff = handoffStep(handoff, 'PI', 'review')
assert.equal(reviewedCandidate(handoff).candidate, x.candidate)
assert.equal(reviewedCandidate({ ...handoff, revision: handoff.revision + 1 }), null)
denied(initial, crc, 'create', { handoff }, /无权/)
const task = apply(initial, pi, 'create', { handoff })
assert.equal(task.candidateReview.candidate, x.candidate)
assert.equal(task.enrollment, null)
assert(!validConsent(task))
denied(task, pi, 'screen', { checks: { P1: 'met', P2: 'met' } }, /缺少有效/)
denied(task, pi, 'enroll', {}, /缺少有效/)
denied(task, crc, 'consent', { version: 'V1.0' }, /版本.*不符/)
const consent = apply(task, crc, 'consent', { version: 'V2.0' })
assert(validConsent(consent))
const revoked = apply(consent, crc, 'withdrawConsent')
assert(!validConsent(revoked))
denied(revoked, pi, 'screen', {}, /缺少有效/)
denied(consent, pi, 'screen', { checks: { P1: 'met' } }, /逐条/)
denied(consent, pi, 'screen', { checks: { P1: 'met', P2: 'conflict' } }, /筛败须记录/)
const fail = apply(consent, pi, 'screen', { checks: { P1: 'met', P2: 'conflict' }, note: '方案演示分层未满足' })
denied(fail, pi, 'enroll', {}, /正式筛选通过/)
assert.equal(apply(fail, pi, 'fail', {}).screening.disposition, '已登记筛败')
const screen = apply(consent, pi, 'screen', { checks: { P1: 'met', P2: 'met' } })
assert.equal(screen.enrollment, null)
const enrolled = apply(screen, pi, 'enroll', {})
assert.equal(enrolled.enrollment.id, x.enrollment)
const visitCtx = { ...crc, page: 'visit' }
denied(enrolled, visitCtx, 'visit', { date: '2026-11-26' }, /须填写偏离/)
const visit = apply(enrolled, visitCtx, 'visit', { date: '2026-11-26', note: '记录合成偏离并转交研究者' })
assert.equal(visit.visit.date, '2026-11-26')
assert(visit.visit.deviation)
const dispensing = { ...pharmacy, page: 'dispense' }, recovering = { ...pharmacy, page: 'recover' }
denied(enrolled, dispensing, 'dispense', {}, /未完成/)
denied(visit, recovering, 'recover', { unit: x.unit, quantity: 1 }, /缺少.*发放凭证/)
denied(visit, { ...crc, page: 'dispense' }, 'dispense', {}, /无权/)
const sent = apply(visit, dispensing, 'dispense', {})
assert.deepEqual([sent.dispense.id,sent.dispense.participant,sent.dispense.visit,sent.dispense.unit], [x.dispense,x.participant,x.visit,x.unit])
const wrongUnit = changeExecution(sent, recovering, 'recover', { unit:'瓶', quantity: 1 }, at)
assert.match(wrongUnit.error, /单位不一致/)
assert.equal(wrongUnit.state.recovery, null)
assert.equal(wrongUnit.state.recoveryException.resolved, false)
const received = apply(wrongUnit.state, recovering, 'recover', { unit: x.unit, quantity: 1 })
assert.equal(received.recovery.dispense, x.dispense)
assert.equal(received.recoveryException.resolution, x.recovery)
assert.equal(received.visit.date, received.recovery.date)

const closing = apply(received, office, 'reset', { day: 'closing' })
assert.equal(closing.enrollment.id, received.enrollment.id)
assert.equal(closing.closing.participants.length, 3)
assert.equal(closing.closing.drugs.length, 2)
assert.deepEqual(centerChecks(closing).filter(item => !item.ok).map(item => item.key), ['drugs'])
assert.match(centerChecks(closing)[0].summary, /3\/3/)
denied(closing, office, 'close', {}, /药品清点/)
denied(closing, office, 'drugProof', {}, /缺少原始发放凭证/)
denied(closing, office, 'drugProof', { proof: x.dispense, unit: '瓶' }, /单位/)
denied(closing, office, 'drugProof', { proof: 'fake-proof', unit: x.unit }, /匹配同一/)
const offCount = structuredClone(closing)
offCount.closing.drugs[1].recovered = 0
denied(offCount, office, 'drugProof', { proof: x.dispense, unit: x.unit }, /数量不一致/)
const ready = apply(closing, office, 'drugProof', { proof: x.dispense, unit: x.unit })
assert(centerChecks(ready).every(check => check.ok))
const failures = [
  ['participants', snapshot => snapshot.participants.pop()],
  ['drugs', snapshot => { snapshot.drugs[1].centerId = 'CTR-002' }],
  ['issues', snapshot => { snapshot.issues[0].status = '待处理' }],
  ['report', snapshot => { snapshot.report.status = '待签署' }],
  ['finance', snapshot => { snapshot.finance.balance = 1 }],
  ['documents', snapshot => snapshot.documents.records.pop()]
]
for (const [key, mutate] of failures) {
  const altered = structuredClone(ready)
  mutate(altered.closing)
  assert.deepEqual(centerChecks(altered).filter(item => !item.ok).map(item => item.key), [key])
  denied(altered, office, 'close', {}, /有未清项/)
}
const closed = apply(ready, office, 'close', {})
assert.deepEqual([closed.decision.id, closed.decision.centerId, closed.decision.batch, closed.decision.date], [x.close, x.centerId, x.archive, executionDate.closing])
assert.equal(closed.decision.checks.length, 6)
denied(closed, office, 'close', {}, /已完成的决定/)
assert.equal(apply(closed, office, 'reset', { day: 'closing' }).decision, null)
assert.deepEqual(apply(closed, office, 'reset', { day: 'execution' }), createExecutionState('execution', closed.revision + 1))
assert(!canExecuteAction({ ...office, role: '国家局监察员' }, 'close'))
assert(!executionPageAllowed({ ...crc, projectId: '3' }, 'participant'))
assert(!executionPageAllowed({ ...pi, account: 'user02' }, 'participant'))
const path = executionPath('recover')
assert(executionCaseMatches('recover', path))
assert(!executionCaseMatches('recover', { ...path, query: { ...path.query, record: [x.recovery] } }))
assert(!executionCaseMatches('recover', { ...path, path: '/workspace/3/drug' }))
console.log('001 M3 verifies active consent, outcomes, visit and drug identity, six independent center gates, decisions, resets and role/project boundaries')
