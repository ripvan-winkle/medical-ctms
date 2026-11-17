import assert from 'node:assert/strict'
import { computed } from 'vue'
import { logVisitAudit, visitAuditRows, visitAuditSummary } from '../../src/data/visitAudit.js'

const rows = [
  { time: '2026-11-01 08:00', action: '访视登记完成', operator: 'A' },
  { time: '2026-09-18 09:00', action: '访视改期', operator: 'B' }
]
const summary = visitAuditSummary(rows, new Date(2026, 10, 1, 12))
assert.equal(summary.today, 1)
assert.equal(summary.total, 2)
assert.equal(summary.changed, 1)
const liveCount = computed(() => visitAuditRows.length)
const before = liveCount.value
logVisitAudit({ projectNo: 'A', action: '访视登记完成', target: '测试', detail: '测试' })
assert.equal(liveCount.value, before + 1)
console.log('Visit audit counts the current local day rather than the seed data day')
