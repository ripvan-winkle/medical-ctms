import assert from 'node:assert/strict'
import { interviewEvidence } from '../../src/data/interviewProjectEvidence.js'
import {
  approvedInterviewScenario, canUseInterviewExecution, interviewScenarioFor, isInterviewReplay, replayLocation, replayRequested
} from '../../src/utils/interviewScenario.js'
import { centerChecks, changeExecution, createExecutionState } from '../../src/utils/interviewExecution.js'
import { executionIdentity as x, executionPath } from '../../src/utils/interviewExecutionRoutes.js'
import { canRunProjectPrescreen } from '../../src/utils/projectPrescreen.js'
import { allowedHandoffActions, createHandoffState } from '../../src/utils/recruitmentHandoff.js'
import {
  interviewApplicationRoute, interviewApprovalRoute, interviewProgress, interviewSession, interviewSessionForRoute, updateInterviewSession
} from '../../src/data/interviewStartupSession.js'
import { readInterviewTabState, writeInterviewTabState } from '../../src/utils/interviewSessionStorage.js'

const ctx = { account: 'user01', role: '系统管理员', projectId: x.projectId, projectNo: x.projectNo, scopeValid: true, page: 'closing' }
const start = createExecutionState()
assert.deepEqual(interviewScenarioFor(start), {
  day: 'execution', date: '2026-11-23', protocol: 'V2.0', startupDate: '2026-06-18', label: '执行日',
  projectPhase: '实施阶段', centerA: '已启动', centerB: '实施中'
})
assert(approvedInterviewScenario('execution') && approvedInterviewScenario('closing'))
const invalid = structuredClone(interviewEvidence)
invalid.ethics[0].protocolVersion = 'V1.0'
assert(!approvedInterviewScenario('execution', invalid))
assert(!canUseInterviewExecution({ replay: true }, 'execution'))
assert(!canRunProjectPrescreen({ ...ctx, replay: true }))
assert(!canRunProjectPrescreen({ ...ctx, day: 'closing' }))
assert.deepEqual(allowedHandoffActions(createHandoffState('valid-epoch'), { ...ctx, role: 'CRC', day: 'closing', scoped: true, view: 'screening' }), [])
const replay = replayLocation(interviewApprovalRoute)
assert(isInterviewReplay(replay))
assert(!isInterviewReplay({ ...replay, query: { ...replay.query, record: 'unknown' } }))
const replayExecution = replayLocation(executionPath('participant'))
assert(replayRequested(replayExecution) && !isInterviewReplay(replayExecution))
assert.match(changeExecution(start, { ...ctx, replay: true }, 'reset', { day: 'closing' }, 'test-time').error, /立项回放/)
assert.equal(interviewProgress(interviewSessionForRoute(interviewApprovalRoute)).protocolVersion, 'V2.0')
assert.equal(interviewProgress(interviewSessionForRoute(replay)).protocolVersion, 'V1.0')
assert.equal(updateInterviewSession(interviewSession.value, { kind: 'returned', note: '缺材料' }, ctx.role, ctx.account, interviewApprovalRoute), false)
assert.equal(updateInterviewSession(interviewSession.value, { kind: 'returned', note: '缺材料' }, ctx.role, ctx.account, replayLocation(interviewApplicationRoute)), false)
assert(updateInterviewSession(interviewSession.value, { kind: 'returned', note: '缺材料' }, ctx.role, ctx.account, replay))
assert.equal(interviewSessionForRoute(replay).status, 'returned')
assert.equal(interviewSessionForRoute(interviewApprovalRoute).status, 'launched')

const closeDay = changeExecution(start, ctx, 'reset', { day: 'closing' }, 'test-time').state
assert.equal(interviewScenarioFor(closeDay).centerA, '已启动')
assert.equal(centerChecks(closeDay).filter(c => c.ok).length, 5)
assert.match(changeExecution(closeDay, ctx, 'close', {}, 'test-time').error, /药品清点/)
const withProof = changeExecution(closeDay, ctx, 'drugProof', { unit: x.unit, proof: x.dispense }, 'test-time').state
const closed = changeExecution(withProof, ctx, 'close', {}, 'test-time').state
assert.equal(interviewScenarioFor(closed).centerA, '已关闭')
assert.equal(interviewScenarioFor(closed).centerB, '实施中')
assert.equal(interviewScenarioFor(closed).projectPhase, '实施阶段')

const storage = new Map()
globalThis.window = {}
globalThis.sessionStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) }
assert(writeInterviewTabState(ctx.account, 'execution', closed))
assert(writeInterviewTabState(ctx.account, 'approval-replay', interviewSession.value))
const resume = await import('../../src/composables/useInterviewExecution.js')
assert.equal(resume.executionState.value.decision.id, x.close)
assert.equal(resume.interviewScenario.value.centerA, '已关闭')
assert.equal(readInterviewTabState('user02', 'execution', value => !!value, createExecutionState).day, 'execution')
assert.equal(readInterviewTabState(ctx.account, 'approval-replay', value => !!value, createExecutionState).status, 'returned')
console.log('001 shares an approved V2.0 scenario, isolates replay, keeps the project active after center A closes and restores the decision from tab storage')
