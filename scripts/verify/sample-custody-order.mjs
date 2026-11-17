import assert from 'node:assert/strict'
import { compareSampleCustodyRows } from '../../src/utils/sampleCustodyOrder.js'

const rows = [
  { sampleId: 'A', time: '2026-09-01 10:00', custodyIndex: 0, action: '转运' },
  { sampleId: 'B', time: '2026-09-01 10:00', custodyIndex: 0, action: '采集' },
  { sampleId: 'A', time: '2026-09-01 10:00', custodyIndex: 1, action: '接收' },
  { sampleId: 'A', time: '2026-09-01 10:01', custodyIndex: 2, action: '入库' }
].sort(compareSampleCustodyRows)
assert.deepEqual(rows.map(row => `${row.sampleId}:${row.action}`), ['A:入库', 'A:接收', 'A:转运', 'B:采集'])
console.log('Sample custody events preserve newest-first order within the same minute')
