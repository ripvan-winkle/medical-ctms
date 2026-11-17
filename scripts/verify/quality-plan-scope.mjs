import assert from 'node:assert/strict'
import { replaceProjectPlans } from '../../src/utils/qualityPlanScope.js'
const a = { id: 1, projectNo: 'A', planNo: 'A-1' }, b = { id: 2, projectNo: 'B', planNo: 'B-1' }
const all = [a, b], snapshot = JSON.stringify([a])
const result = replaceProjectPlans(all, 'A', [{ ...a, planNo: 'A-2' }], snapshot)
assert.deepEqual(result, [b, { ...a, planNo: 'A-2' }], 'saving one project preserves the other project')
assert.equal(replaceProjectPlans(all, 'A', [b], snapshot), null, 'cross-project writes are rejected')
assert.equal(replaceProjectPlans(all, 'A', [], '[]'), null, 'stale snapshots cannot replace plans')
assert.equal(replaceProjectPlans(all, '', [], '[]'), null, 'missing project is rejected')
console.log('Quality plan updates preserve other projects and reject stale snapshots')
