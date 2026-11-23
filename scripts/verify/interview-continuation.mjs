import assert from 'node:assert/strict'
import {
  candidateContinuation, canFollowInterviewContinuation, closingProofDraft, executionContinuation, readClosingProofDraft
} from '../../src/utils/interviewContinuation.js'
import { createExecutionState, centerChecks, changeExecution } from '../../src/utils/interviewExecution.js'
import { executionIdentity as x, executionPath } from '../../src/utils/interviewExecutionRoutes.js'
import { createHandoffState, handoffRevision } from '../../src/utils/recruitmentHandoff.js'

const context = { account: 'user01', role: 'CRC', projectId: x.projectId, projectNo: x.projectNo, scopeValid: true }
const handoff = createHandoffState('demo-m4-expected-version')
const candidate = candidateContinuation(context, handoff, 'PI', 'review')
assert.equal(candidate.destination.query.record, x.candidate)
assert.equal(candidate.destination.query.rev, handoffRevision(handoff))
assert(canFollowInterviewContinuation(context, candidate))
assert.equal(candidateContinuation({ ...context, account: 'user02' }, handoff, 'PI', 'review'), null)
assert.equal(candidateContinuation({ ...context, projectId: '3' }, handoff, 'PI', 'review'), null)
assert(!canFollowInterviewContinuation(context, { ...candidate, destination: { path: '/workspace/3/recruitment' } }))
assert(!canFollowInterviewContinuation(context, { ...candidate, role: '安全审计员' }))
const visit = { ...context, role: 'PI', page: 'visit' }
assert.deepEqual(executionContinuation(visit, 'dispense', '药品管理员'), { role: '药品管理员', destination: executionPath('dispense') })
assert.equal(executionContinuation({ ...visit, account: 'user02', role: 'CRC' }, 'dispense', '药品管理员'), null)

const reviewer = { ...context, role: '系统管理员', page: 'closing' }
const current = executionPath('dispense')
const closing = executionPath('closing')
const previous = { ...closing, query: { ...closing.query, check: 'drugs' } }
const state = createExecutionState('closing')
const draft = closingProofDraft(reviewer, state, current, previous)
assert.deepEqual([draft.proof, draft.unit], [x.dispense, x.unit])
assert.equal(centerChecks(state).find(item => item.key === 'drugs').ok, false, 'preview does not clear the gate')
assert.equal(state.decision, null)
assert.deepEqual(readClosingProofDraft(draft, reviewer, state, previous), { proof: x.dispense, unit: x.unit })
assert.equal(closingProofDraft(reviewer, state, current, closing), null)
assert.equal(closingProofDraft(reviewer, state, current, null), null)
assert.equal(closingProofDraft(reviewer, state, current, { ...previous, path: '/workspace/3/closing' }), null)
assert.equal(closingProofDraft({ ...reviewer, role: '国家局监察员' }, state, current, previous), null)
assert.equal(closingProofDraft(reviewer, createExecutionState(), current, previous), null)
assert.equal(closingProofDraft(reviewer, { ...state, dispense: { ...state.dispense, batch: 'other' } }, current, previous), null)
assert.equal(readClosingProofDraft(draft, { ...reviewer, account: 'superadmin' }, state, previous), null)
assert.equal(readClosingProofDraft(draft, { ...reviewer, role: 'CRC' }, state, previous), null)
assert.equal(readClosingProofDraft(draft, reviewer, createExecutionState('closing', 2), previous), null)
assert.equal(readClosingProofDraft(draft, reviewer, state, closing), null)
assert.match(changeExecution(state, reviewer, 'close', {}, '2026-11-23').error, /药品清点/)
console.log('001 M4 validates assigned-role handoffs and current same-center proof draft routing without changing execution gates')
