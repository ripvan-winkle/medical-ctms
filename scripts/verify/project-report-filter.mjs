import assert from 'node:assert/strict'
import { reportRows } from '../../src/data/projectManagement.js'
import { filterReportRows, reportRowsCsv } from '../../src/utils/reportStats.js'

assert.equal(filterReportRows(reportRows, {}).length, reportRows.length)
const oncology = filterReportRows(reportRows, { department: '肿瘤科' })
assert.equal(oncology.length, 1)
assert.equal(oncology[0].applicationId, 'APP-260830-02')
assert.equal(filterReportRows(reportRows, { department: '肿瘤科', status: '审批中' }).length, 0)
assert.deepEqual(filterReportRows(reportRows, { dateRange: ['2026-09-01', '2026-09-02'] }).map(row => row.applicationId), ['APP-260902-03', 'APP-260901-05'])
assert.equal(filterReportRows(reportRows, { dateRange: [new Date(2026, 8, 1), new Date(2026, 8, 1)] }).length, 1)
const csv = reportRowsCsv(oncology)
assert.match(csv, /APP-260830-02/)
assert.doesNotMatch(csv, /APP-260903-01/)
assert.match(reportRowsCsv([{ ...oncology[0], projectName: '=1+1' }]), /"'=1\+1"/)
const selectedCsv = reportRowsCsv(oncology, ['basic', 'status'])
assert.match(selectedCsv, /"状态"/)
assert.doesNotMatch(selectedCsv, /"当前节点"|"流转耗时"/)
console.log('Project report filters and export use the same date, department, status and column scope')
