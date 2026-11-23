import assert from 'node:assert/strict'
import {
  INTERVIEW_APPLICATION, INTERVIEW_HISTORICAL_START, centerChecks, currentInterviewProject,
  interviewActionPermissions, interviewApprovalRoute, interviewApplicationRoute, interviewProgress,
  interviewSession, interviewStartupChecks, newInterviewSession, transitionInterviewSession, updateInterviewSession
} from '../../src/data/interviewStartupSession.js'
import { interviewEvidence } from '../../src/data/interviewProjectEvidence.js'
import { projectRows } from '../../src/data/projectManagement.js'
import { financeSessionContracts } from '../../src/data/financeSessionStore.js'

const time = '2026-11-23 16:00:00'
const admin = { role: '系统管理员', account: 'user01', time }
const inspector = { ...admin, role: '国家局监察员' }
const crc = { ...admin, role: 'CRC' }
const initial = newInterviewSession()
const check = (state, contracts = financeSessionContracts.value, asOf = time.slice(0, 10)) =>
  interviewStartupChecks(state, projectRows, contracts, asOf)
const apply = (state, kind, key, note) => transitionInterviewSession(state, { kind, key, note }, admin)

assert.equal(currentInterviewProject().id, 1)
assert.equal(interviewApplicationRoute.query.record, INTERVIEW_APPLICATION)
assert.equal(interviewApprovalRoute.query.record, INTERVIEW_APPLICATION)
assert.equal(INTERVIEW_HISTORICAL_START, '2026-06-18')
assert.deepEqual(interviewActionPermissions(inspector.role), { canRevise: false, canApprove: false, canStart: false })
assert.equal(apply(initial, 'approved'), null, 'cannot jump straight to approval')
assert.equal(apply(initial, 'returned', null, '  '), null, 'return requires a reason')
assert.equal(transitionInterviewSession(initial, { kind: 'returned', note: '缺件' }, crc), null)
const returned = apply(initial, 'returned', null, '缺研究团队授权清单')
assert.equal(interviewProgress(returned).phase, '退回补件')
assert.equal(transitionInterviewSession(returned, { kind: 'revised', note: '已补件' }, crc), null)
assert.equal(apply(returned, 'revised', null, ''), null)

const revised = apply(returned, 'revised', null, '已补授权清单并更新至方案 V2.0')
assert.equal(revised.revision, 2)
assert.equal(interviewProgress(revised).protocolVersion, 'V2.0')
assert.deepEqual(revised.events.map(event => [event.kind, event.revision, event.account]), [
  ['returned', 1, 'user01'], ['revised', 2, 'user01']
])

const approved = apply(revised, 'approved')
assert.equal(interviewProgress(approved).phase, '启动准备')
assert.deepEqual(check(approved).filter(item => item.ok).map(item => item.key), ['approval', 'ethics', 'contract'])
assert.match(check(approved)[0].reason, /DEMO-INST-001 · 2026-05-25/)
assert.match(check(approved)[1].reason, /DEMO-EC-001 · V2\.0 · 2026-06-12/)
assert.match(check(approved)[2].reason, /HT-KX301-2026-01 · 2026-06-10/)
const launch = (state, checks = check(state), rights = admin) => transitionInterviewSession(state, { kind: 'launched' }, { ...rights, checks })
assert.equal(launch(approved), null)
const ready = centerChecks.reduce((state, item) => apply(state, 'center', item.key), approved)
assert.equal(transitionInterviewSession(approved, { kind: 'center', key: 'team' }, inspector), null)
assert.equal(launch(ready, check(ready), inspector), null)
for (const item of centerChecks) assert.equal(launch(apply(ready, 'center', item.key)), null, item.label)
for (const [sample, key, reason] of [
  ['ethics-missing', 'ethics', /缺少伦理批件/],
  ['ethics-mismatch', 'ethics', /V1\.0 与申请方案 V2\.0 不符/],
  ['contract-inactive', 'contract', /合同尚未生效/]
]) {
  const variant = apply(ready, 'sample', sample)
  assert.match(check(variant).find(item => item.key === key && !item.ok)?.reason || '', reason)
  assert.equal(launch(variant), null)
}
const contract = financeSessionContracts.value.find(row => row.contractNo === 'HT-KX301-2026-01')
assert.equal(launch(ready, check(ready, [{ ...contract, status: '审批中' }])), null)
assert.equal(launch(ready, check(ready, [{ ...contract, endDate: '2026-11-22' }])), null)
assert.equal(launch(ready, check(ready, [{ ...contract, projectNo: 'CTMS-2026-003' }])), null)
assert.equal(launch(ready, check(ready, [contract, { ...contract, id: 'duplicate' }])), null)
assert.equal(launch(ready, check(ready, financeSessionContracts.value, '2027-06-13')), null)
const launched = launch(ready)
assert.equal(launch(launched), null)
assert.equal(launched.events.at(-1).time, time)
assert.equal(launched.events.at(-1).revision, revised.revision)
assert.equal(interviewEvidence.startup.date, INTERVIEW_HISTORICAL_START)
assert.equal(interviewEvidence.applications[0].status, '已批准')
assert.deepEqual(apply(launched, 'reset'), initial)
assert.equal(updateInterviewSession(initial, { kind: 'returned', note: '过期页面' }, admin.role, admin.account), false)
assert.deepEqual(interviewSession.value, initial)
console.log('001 reuses evidence and one application identity, blocks missing or stale prerequisites and read-only actions, and resets the simulated event history')
