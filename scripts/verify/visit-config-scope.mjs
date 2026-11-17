import assert from 'node:assert/strict'
import { visitConfigScope, matchesVisitConfigScope, isActiveVisitConfigScope, visitConfigSnapshot, nextVisitConfigId } from '../../src/utils/visitConfigScope.js'
const scope = visitConfigScope('A', 'V1.0')
const rows = [{ projectNo: 'A', version: 'V1.0', group: '治疗期' }, { projectNo: 'B', version: 'V1.0', group: '治疗期' }, { projectNo: 'A', version: 'V2.0', group: '治疗期' }]
assert.deepEqual(rows.filter(row => matchesVisitConfigScope(row, scope)), [rows[0]])
assert.equal(isActiveVisitConfigScope(scope, 'A', 'V1.0', true), true)
assert.equal(isActiveVisitConfigScope(scope, 'B', 'V1.0', true), false)
assert.equal(isActiveVisitConfigScope(scope, 'A', 'V2.0', true), false)
assert.equal(isActiveVisitConfigScope(scope, 'A', 'V1.0', false), false)
assert.equal(matchesVisitConfigScope(rows[0], visitConfigScope('', 'V1.0')), false)
const snapshot = visitConfigSnapshot(scope, rows)
rows[1].group = '其他项目变化'
assert.equal(visitConfigSnapshot(scope, rows), snapshot)
rows[0].group = '当前项目变化'
assert.notEqual(visitConfigSnapshot(scope, rows), snapshot)
const now = Date.now
Date.now = () => 100
assert.equal(nextVisitConfigId([{ id: 100 }, { id: 101 }]), 102)
Date.now = now
console.log('Visit configuration operations require the original project and version')
