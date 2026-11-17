import assert from 'node:assert/strict'
import { logAudit } from '../../src/data/recruitmentAudit.js'
import { sampleAuditRowsForProject } from '../../src/utils/sampleAuditScope.js'
logAudit({ action: '样本录入', target: 'A' }, 'PROJECT-A')
logAudit({ action: '样本录入', target: 'B' }, 'PROJECT-B')
logAudit({ action: '查看患者病历', target: 'other' }, 'PROJECT-A')
logAudit({ action: '样本录入', target: 'unattributed' })
assert.deepEqual(sampleAuditRowsForProject('PROJECT-A', true).map(row => row.target), ['A'])
assert.deepEqual(sampleAuditRowsForProject('PROJECT-B', true).map(row => row.target), ['B'])
assert.deepEqual(sampleAuditRowsForProject('PROJECT-A', false), [])
assert.deepEqual(sampleAuditRowsForProject('', true), [])
console.log('Sample audit excludes other projects and unattributed records')
