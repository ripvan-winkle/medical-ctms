import assert from 'node:assert/strict'
import { subjectExitHeader, subjectExitExportRow } from '../../src/utils/subjectExitExport.js'
import { csvText } from '../../src/utils/csvExport.js'

const row = { screenNo: 'S001', name: '=姓名', centerId: 'C1', status: '退出', lastReason: '撤回同意', exitAt: '2026-09-01', currentVisit: '末次访视' }
const values = subjectExitExportRow(row, [{ id: 'C1', centerName: '中心一' }])
const fields = Object.fromEntries(subjectExitHeader.map((header, index) => [header, values[index]]))
assert.equal(values.length, subjectExitHeader.length)
assert.deepEqual(fields, { 筛选号: 'S001', 姓名: '=姓名', 研究中心: '中心一', 状态: '退出', '退出/筛败原因': '撤回同意', 时间: '2026-09-01', 当前访视: '末次访视' })
assert.match(csvText(subjectExitHeader, [values]), /"'=姓名"/)
assert.equal(subjectExitExportRow({ ...row, centerId: 'missing' }, [])[2], '—')
console.log('Subject exit export aligns each field and protects formula-like text')
