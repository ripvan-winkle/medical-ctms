import assert from 'node:assert/strict'
import {
  allowedHandoffActions, applyHandoff, createHandoffState, evaluateHandoff,
  HANDOFF, handoffAccess, handoffRevision, handoffSources, lookupHandoff
} from '../../src/utils/recruitmentHandoff.js'

const crc = { scoped: true, scopeValid: true, projectId: '1', projectNo: 'CTMS-2026-001', view: 'screening', role: 'CRC', account: 'user02' }
const pi = { ...crc, view: 'review', role: 'PI', account: 'user01' }
const sub = { ...pi, role: 'Sub-I', account: 'user05' }
const query = (state, context) => ({ view: context.view, detail: HANDOFF.detail, record: HANDOFF.candidate, rev: handoffRevision(state) })
const operation = (state, context, action, reason = '合成记录复验说明') => ({
  query: query(state, context), rev: handoffRevision(state), action, reason, actor: context.account, role: context.role
})
const at = '2026-11-18T08:00:00.000Z'
const initial = createHandoffState('local-test-epoch')
const step = (state, context, action, reason) => {
  const next = applyHandoff(state, context, operation(state, context, action, reason), at)
  assert.ok(next, action)
  return next
}
assert.ok(handoffAccess(crc) && handoffAccess(pi) && handoffAccess(sub))
for (const context of [
  { ...crc, scoped: false }, { ...crc, scopeValid: false }, { ...crc, projectId: '3' },
  { ...crc, projectNo: 'CTMS-2026-003' }, { ...crc, view: 'review' }, { ...pi, role: '财务人员' },
  { ...pi, role: '系统管理员' }, { ...pi, account: 'user03' }, { ...pi, account: 'user09' }, { ...pi, account: 'missing' }
]) {
  assert.equal(handoffAccess(context), false)
  assert.equal(lookupHandoff(initial, context, query(initial, context)), 'denied')
}
assert.equal(lookupHandoff(initial, crc, { ...query(initial, crc), record: [HANDOFF.candidate] }), 'denied')
assert.equal(lookupHandoff(initial, crc, { ...query(initial, crc), view: ['screening'] }), 'denied')
assert.equal(lookupHandoff(initial, crc, { ...query(initial, crc), rev: [handoffRevision(initial)] }), 'stale')

assert.equal(evaluateHandoff(initial), 'pending')
assert.equal(handoffSources(initial).length, 1)
assert.equal(applyHandoff(initial, crc, operation(initial, crc, 'submit', ' '), at), null)
const first = step(initial, crc, 'submit')
assert.deepEqual(allowedHandoffActions(first, pi), ['requestEvidence'])
assert.equal(applyHandoff(first, pi, operation(first, pi, 'review'), at), null)
const returned = step(first, pi, 'requestEvidence', '请补充分层登记。')
assert.equal(returned.status, 'needsEvidence')
assert.equal(lookupHandoff(returned, crc, query(first, crc)), 'stale')
assert.equal(applyHandoff(returned, pi, operation(first, pi, 'requestEvidence'), at), null)
const supplemented = step(returned, crc, 'supplement', '关联 TUM-SYN-001-R2 原文。')
assert.equal(supplemented.evidence, 'E2')
assert.equal(handoffSources(supplemented)[1].id, 'TUM-SYN-001-R2')
assert.equal(evaluateHandoff(supplemented), 'met')
const second = step(supplemented, crc, 'submit')
assert.equal(applyHandoff(second, sub, operation(second, pi, 'review'), at), null)
const reviewed = step(second, sub, 'review', '核对 R2 确认 L1。')
assert.equal(reviewed.confirmation, 'met')
assert.deepEqual(reviewed.history.map(item => item.role), ['CRC', 'PI', 'CRC', 'CRC', 'Sub-I'])
assert.equal(reviewed.history.at(-1).actor, 'user05')
assert.equal(reviewed.history.at(-1).at, at)
assert.equal(reviewed.history.at(-1).condition, 'C1')
assert.equal(reviewed.history.at(-1).evidence, 'E2')
const revised = step(reviewed, crc, 'changeCondition', '模拟条件改为 L2，重新核对。')
assert.equal(revised.condition, 'C2')
assert.equal(revised.confirmation, null)
assert.equal(revised.history.at(-1).replacedConfirmation, true)
assert.equal(revised.history.at(-2).confirmed, 'met')
assert.equal(evaluateHandoff(revised), 'conflict')
assert.equal(applyHandoff(revised, sub, operation(second, sub, 'review'), at), null)
const resubmitted = step(revised, crc, 'submit')
const conflict = step(resubmitted, pi, 'review', 'L1 与条件 C2 的 L2 不符。')
assert.equal(conflict.confirmation, 'conflict')
const reset = step(conflict, crc, 'reset')
assert.equal(reset.revision, conflict.revision + 1)
assert.equal(reset.history.length, 0)
assert.equal(lookupHandoff(reset, crc, query(initial, crc)), 'stale')
console.log('001 candidate handoff, source updates, old confirmation and role/project boundaries passed')
