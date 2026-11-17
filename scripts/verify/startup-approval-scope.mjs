import assert from 'node:assert/strict'
import { institutionReviewRows, ethicsReviewRows, hgracRows, startupApprovalGateFor, startupChecklistState, markStartupChecklistItem } from '../../src/data/startupApprovals.js'
const a = 'TEST-A', b = 'TEST-B'
assert(startupApprovalGateFor(a).every(item => !item.ok), 'unattributed records cannot satisfy a project gate')
institutionReviewRows.value.push({ id: 'A-inst', projectNo: a, approvalNo: 'A-I', validTo: '2999-01-01' })
ethicsReviewRows.value.push({ id: 'A-eth', projectNo: a, approvalNo: 'A-E', validTo: '2999-01-01' })
hgracRows.value.push({ id: 'B-hg', projectNo: b, approvalNo: 'B-H', validTo: '2999-01-01' })
assert.deepEqual(startupApprovalGateFor(a).map(item => item.ok), [true, true, false])
assert.deepEqual(startupApprovalGateFor(b).map(item => item.ok), [false, false, true])
hgracRows.value.push({ id: 'A-hg', projectNo: a, approvalNo: 'A-H', validTo: '2999-01-01' })
assert(startupApprovalGateFor(a).every(item => item.ok))
assert(startupApprovalGateFor('').every(item => !item.ok))
console.log('Startup approval gates only use explicitly attributed current-project records')

assert.equal(markStartupChecklistItem(a, 'contract'), true)
assert.equal(startupChecklistState.get(a).contract, true)
assert.equal(startupChecklistState.get(b), undefined)
assert.equal(markStartupChecklistItem('', 'contract'), false)
assert.equal(markStartupChecklistItem(a, 'unknown'), false)
