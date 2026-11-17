import assert from 'node:assert/strict'
import { inventoryForScope, inventoryBatchForScope } from '../../src/utils/drugScope.js'
const records = [{ id: 1, projectNo: 'A', batch: 'shared' }, { id: 2, projectNo: 'B', batch: 'shared' }]
assert.deepEqual(inventoryForScope(records, null), records)
assert.deepEqual(inventoryForScope(records, 'A'), [records[0]])
assert.deepEqual(inventoryForScope(records, ''), [])
assert.equal(inventoryBatchForScope(records, 'A', 2), null)
assert.equal(inventoryBatchForScope(records, 'A', '1'), records[0])
assert.equal(inventoryBatchForScope(records, null, 2), records[1])
assert.equal(inventoryBatchForScope(records, '', 1), null)
assert.equal(inventoryBatchForScope([...records, { id: '1', projectNo: 'A' }], 'A', 1), null)
assert.equal(inventoryBatchForScope([{ id: null, projectNo: 'A' }], 'A', null), null)
console.log('Drug project scope and batch identity passed')
