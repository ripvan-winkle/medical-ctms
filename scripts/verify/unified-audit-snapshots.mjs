import assert from 'node:assert/strict'
import { unifiedAuditSnapshots } from '../../src/data/unifiedAuditSnapshots.js'
import { qualityAuditStore } from '../../src/data/qualityAudit.js'
import { visitAuditRows } from '../../src/data/visitAudit.js'
import { logRows } from '../../src/data/platformManagement.js'

assert.equal(unifiedAuditSnapshots.length, 6)
assert.equal(new Set(unifiedAuditSnapshots.map(row => `${row.source}:${row.id}`)).size, 6)
for (const [source, rows] of [['quality', qualityAuditStore.rows], ['visit', visitAuditRows], ['system', logRows]]) {
  for (const record of unifiedAuditSnapshots.filter(row => row.source === source)) {
    const { source: _, ...copy } = record
    assert.deepEqual(copy, { ...rows.find(row => row.id === record.id) }, `${record.id} preserves its source fields`)
  }
}
const visit = unifiedAuditSnapshots.find(row => row.id === 'VA-20260918-012')
assert.equal(visit.before, '计划日期 2026-09-03')
assert.equal(visit.after, '计划日期 2026-09-06')
assert(unifiedAuditSnapshots.filter(row => row.source === 'system').every(row => !row.projectNo))
const source = visitAuditRows.find(row => row.id === visit.id), previous = source.detail
try { source.detail = '会话修改'; assert.equal(visit.detail, previous, 'snapshot must not change with the source') } finally { source.detail = previous }
console.log('Six audit snapshots preserve source fields and remain independent')
