import assert from 'node:assert/strict'
import { scopedQualityIssue, qualityIssueContextValid, pendingTaskApprovals } from '../../src/utils/qualityIssueContext.js'
const task = { projectNo: 'A', taskNo: 'T1', issueItems: [{ uid: 'I1', status: '待整改', source: 'manual' }] }
const tasks = [task, { projectNo: 'B', taskNo: 'T1', issueItems: [{ uid: 'I1', status: '待整改' }] }]
assert.equal(scopedQualityIssue(tasks, 'A', 'T1', 'I1').task, task)
assert.equal(scopedQualityIssue([...tasks, { ...task }], 'A', 'T1', 'I1'), null)
const ctx = { tasks, projectNo: 'A', taskNo: 'T1', uid: 'I1', openedProject: 'A', snapshot: JSON.stringify(task), allowed: true, role: 'QC', openedRole: 'QC' }
assert.equal(qualityIssueContextValid(ctx), true)
assert.equal(qualityIssueContextValid({ ...ctx, projectNo: 'B' }), false)
assert.equal(qualityIssueContextValid({ ...ctx, role: 'CRA' }), false)
task.issueItems[0].status = '待审批'
assert.equal(qualityIssueContextValid({ ...ctx, snapshot: JSON.stringify(task) }), false)
assert.deepEqual(pendingTaskApprovals({ issueItems: [
  { uid: 'a', status: '待审批', source: 'manual' }, { uid: 'b', status: '待审批', source: 'audit' }, { uid: 'c', status: '待整改', source: 'manual' }
] }).map(item => item.uid), ['a'], 'approval preview and operation share the same scope')
task.issueItems[0].status = '待整改'; task.issueItems[0].source = 'audit'
assert.equal(qualityIssueContextValid({ ...ctx, snapshot: JSON.stringify(task) }), false)
console.log('Quality issue actions reject stale, ambiguous, cross-project and audit items')
