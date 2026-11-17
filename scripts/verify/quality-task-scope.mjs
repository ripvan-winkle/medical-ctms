import assert from 'node:assert/strict'
import { scopedQualityTask, canSaveQualityTask } from '../../src/utils/qualityTaskScope.js'
const a = { taskNo: 'Q-1', projectNo: 'A', status: '待执行' }, b = { taskNo: 'Q-1', projectNo: 'B', status: '待执行' }
const rows = [a, b]
assert.equal(scopedQualityTask(rows, 'A', 'Q-1'), a)
assert.equal(scopedQualityTask(rows, 'C', 'Q-1'), null)
assert.equal(scopedQualityTask([...rows, { ...a }], 'A', 'Q-1'), null)
const context = { allowed: true, projectNo: 'A', openedProject: 'A', source: a, snapshot: JSON.stringify(a), creating: false, mayEdit: true }
assert.equal(canSaveQualityTask(context), true)
assert.equal(canSaveQualityTask({ ...context, projectNo: 'B' }), false)
assert.equal(canSaveQualityTask({ ...context, mayEdit: false }), false)
a.status = '进行中'
assert.equal(canSaveQualityTask(context), false)
assert.equal(canSaveQualityTask({ ...context, creating: true, allowed: false }), false)
console.log('Quality task editing checks project, unique identity, permission and stale state')
