import assert from 'node:assert/strict'
import { startupContracts, startupContractsForProject, addStartupContract } from '../../src/data/startupContracts.js'
const a = 'TEST-A', b = 'TEST-B'
assert.equal(startupContractsForProject(a).length, 0)
const payload = { contractNo: 'CT-1', name: '测试', type: '主合同', amount: 200, counterparty: '对方' }
const first = addStartupContract(a, payload)
assert(first.row)
assert.equal(first.row.projectNo, a)
assert(addStartupContract(a, payload).error)
const second = addStartupContract(b, payload)
assert(second.row)
assert.notEqual(first.row.id, second.row.id)
assert.equal(startupContractsForProject(a).length, 1)
assert.equal(startupContractsForProject(b).length, 1)
assert(addStartupContract('', payload).error)
assert(addStartupContract(a, { ...payload, contractNo: 'CT-2', amount: -1 }).error)
assert(addStartupContract(a, { ...payload, contractNo: 'CT-2', signDate: '2026-05-02', endDate: '2026-05-01' }).error)
assert(startupContracts.value.some(row => !row.projectNo), 'unattributed seed rows are retained')
console.log('Startup contracts are isolated by project and prevent duplicate numbers')
