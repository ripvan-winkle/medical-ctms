import assert from 'node:assert/strict'
import { mergeChecklistIssues } from '../../src/utils/checklistIssueMerge.js'
const previous = [{ uid: 'old', source: 'checklist', id: '1', status: '已关闭', response: '完成' }, { uid: 'manual', source: 'manual' }, { uid: 'sdv', source: 'sdv' }]
const candidates = [{ uid: 'new-1', source: 'checklist', id: '1' }, { uid: 'new-2', source: 'checklist', id: '2' }]
const merged = mergeChecklistIssues(previous, candidates, 'T1', 'T1')
assert.equal(merged.length, 4)
assert.equal(merged[0].uid, 'old'); assert.equal(merged[0].response, '完成'); assert.equal(merged[0].templateId, 'T1')
assert.ok(merged.some(item => item.uid === 'manual')); assert.ok(merged.some(item => item.uid === 'sdv'))
const switched = mergeChecklistIssues(merged, [candidates[0]], 'T1', 'T2')
assert.equal(switched.length, 5, 'same item ID in another template is distinct')
assert.equal(mergeChecklistIssues(switched, [], 'T2', 'T2').length, 5, 'removed failures do not erase history')
console.log('Checklist findings retain prior history and distinguish templates')
