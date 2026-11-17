import assert from 'node:assert/strict'
import { sampleProjectData } from '../../src/data/sampleProjectStore.js'
import { complianceItems } from '../../src/data/sampleManagement.js'
assert.equal(sampleProjectData(''), null)
const first = sampleProjectData('P-1')
const second = sampleProjectData('P-2')
assert(first.compliance.length > 0)
assert(first.compliance.every(item => item.status === '待核实' && !item.detail && !item.owner && !item.due))
assert.equal(first.requests.length, 0)
assert.equal(first.backups.length, 0)
first.compliance[0].status = '已完成'
first.requests.push({ id: 'A' })
assert.equal(second.compliance[0].status, '待核实')
assert.equal(second.requests.length, 0)
assert.notEqual(complianceItems[0].status, '待核实')
assert.equal(sampleProjectData('P-1'), first)
console.log('Sample project templates and session data remain isolated')
