import assert from 'node:assert/strict'
import { followupTaskContextValid, followupCompletionContextValid } from '../../src/utils/followupTaskContext.js'
const context = { projectNo: 'A', role: 'CRC', type: '计划外' }
const state = { allowed: true, validScope: true, ...context }
assert.equal(followupTaskContextValid(context, state), true)
assert.equal(followupTaskContextValid(context, { ...state, role: 'PI' }), false)
assert.equal(followupTaskContextValid(context, { ...state, projectNo: 'B' }), false)
assert.equal(followupTaskContextValid(context, { ...state, type: '计划内' }), false)
assert.equal(followupTaskContextValid(context, { ...state, allowed: false }), false)
assert.equal(followupTaskContextValid(context, { ...state, validScope: false }), false)
const row = { id: 1, taskNo: 'FU-1', status: '待随访' }
const completion = { ...context, path: '/followup', row, snapshot: JSON.stringify(row) }
const completionState = { ...state, path: '/followup', rows: [row] }
assert.equal(followupCompletionContextValid(completion, completionState), true)
assert.equal(followupCompletionContextValid(completion, { ...completionState, role: 'PI' }), false)
assert.equal(followupCompletionContextValid(completion, { ...completionState, path: '/other' }), false)
assert.equal(followupCompletionContextValid(completion, { ...completionState, rows: [row, { ...row }] }), false)
row.status = '已完成'
assert.equal(followupCompletionContextValid(completion, completionState), false)
console.log('Follow-up task draft rejects changed project, role, type or access')
