import assert from 'node:assert/strict'
import { uniqueApprovalRecord, approvalRecordContextValid } from '../../src/utils/approvalRecordContext.js'
const row = { id: 1, projectNo: 'A', status: '审查中' }
const inherited = { id: 2, approvalNo: 'EC-1', validTo: '2027-01-01' }
const rows = [row, { id: 1, projectNo: 'B' }]
const context = { id: 1, projectNo: 'A', role: 'CRC', snapshot: JSON.stringify(row), inheritedSnapshot: JSON.stringify(inherited) }
const args = { rows, projectNo: 'A', role: 'CRC', allowed: true, row, context, inherited }
assert.equal(uniqueApprovalRecord(rows, 'A', 1), row)
assert.equal(uniqueApprovalRecord([...rows, { ...row }], 'A', 1), null)
assert.equal(approvalRecordContextValid(args), true)
assert.equal(approvalRecordContextValid({ ...args, role: 'PI' }), false)
assert.equal(approvalRecordContextValid({ ...args, inherited: { ...inherited, validTo: '2028-01-01' } }), false)
row.status = '已批准'
assert.equal(approvalRecordContextValid(args), false)
console.log('Approval registration rejects changed role, record, project and inherited validity')
