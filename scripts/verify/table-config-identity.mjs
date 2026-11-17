import assert from 'node:assert/strict'
import { tableConfigIdentity } from '../../src/utils/tableConfigIdentity.js'
import { effectiveColumnOrder } from '../../src/utils/tableColumnOrder.js'
import { createTableNaturalOrderCache } from '../../src/utils/tableNaturalOrder.js'
const path = '/workspace/1/finance', base = `${path}|@shared`, legacy = `${path}|合同审批`
const old = { hidden: ['金额'], pinned: { 序号: 'left' }, order: ['序号', '金额'] }
const store = { [base]: old }
const contract = tableConfigIdentity(store, path, 'shared', 'contractNo', legacy)
const expense = tableConfigIdentity(store, path, 'shared', 'expenseNo', legacy)
assert.notEqual(contract.key, expense.key)
assert.equal(contract.migrated, true)
assert.deepEqual(store[contract.key], old)
assert.deepEqual(store[expense.key], old)
store[contract.key].hidden.push('合同编号')
assert.deepEqual(store[expense.key].hidden, ['金额'])
assert.deepEqual(store[base].hidden, ['金额'])
assert.equal(tableConfigIdentity(store, path, 'shared', 'contractNo', legacy).migrated, false)
const older = { [legacy]: old }
assert.deepEqual(older[tableConfigIdentity(older, path, 'other', '', legacy).key], old)
assert.equal(tableConfigIdentity({}, path, '', '', legacy).key, legacy)
const oldRepeated = { [base]: old, [`${base}#2`]: { hidden: ['操作'], pinned: {}, order: [] } }
const delivery = tableConfigIdentity(oldRepeated, path, 'shared', 'delivery-42', legacy, 1, 2)
assert.deepEqual(oldRepeated[delivery.key].hidden, ['操作'])
assert.equal(tableConfigIdentity(oldRepeated, path, 'shared', 'delivery-42', legacy, 1, 1).key, delivery.key)
assert.deepEqual(oldRepeated[delivery.key].hidden, ['操作'], 'reordering does not replace a migrated instance setting')
console.log('Shared table variants inherit old settings and persist independently')
assert.deepEqual(effectiveColumnOrder(['A', 'B', 'C'], ['C', 'A', 'B']), ['C', 'A', 'B'])
assert.deepEqual(effectiveColumnOrder(['A', 'B', 'C', 'D'], ['C', 'A', 'C', 'removed']), ['C', 'D', 'A', 'B'])
assert.deepEqual(effectiveColumnOrder(['A', 'B'], null), ['A', 'B'])
console.log('Saved column order reconciles missing, new and duplicate columns')
const natural = createTableNaturalOrderCache(), table = {}, replacement = {}
const capture = order => () => ({ order, left: new Set(), right: new Set() })
const first = natural(table, 'subject-a', ['A', 'B', 'C'], capture(['A', 'B', 'C']))
assert.deepEqual(natural(table, 'subject-b', ['A', 'C', 'B'], capture(['A', 'C', 'B'])).order, first.order, 'a reused table does not inherit another variant’s reordered DOM')
assert.deepEqual(natural(table, 'subject-b', ['A', 'D'], capture(['A', 'D'])).order, ['A', 'D'], 'changed column schemas receive their own natural order')
assert.deepEqual(natural(replacement, 'subject-a', ['C', 'B', 'A'], capture(['C', 'B', 'A'])).order, ['A', 'B', 'C'], 'remounted tables retain the known template order')
console.log('Reused table variants preserve the original order independently')
