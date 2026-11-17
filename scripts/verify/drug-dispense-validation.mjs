import assert from 'node:assert/strict'
import { validateDrugDispense, validateStockRemoval } from '../../src/utils/drugDispenseValidation.js'
import { applyDispense, applyIsolate } from '../../src/data/drugManagement.js'
const batch = { availableQty: 2, codes: [{ code: 'C1', status: '在库' }, { code: 'C2', status: '在库' }] }
const payload = { qty: 1, screenNo: 'S1', visit: 'V1', codes: ['C1'] }
assert.equal(validateDrugDispense(batch, payload), '')
applyDispense(batch, payload, '2026-10-31')
assert.equal(batch.availableQty, 1)
assert.equal(batch.codes[0].status, '已发放')
assert.equal(batch.codes[0].dispensedTo, 'S1')
const after = JSON.stringify(batch)
assert.match(validateDrugDispense(batch, payload), /不在库/)
assert.equal(JSON.stringify(batch), after)
assert.match(validateDrugDispense(batch, { ...payload, qty: 2, codes: ['C2', 'C2'] }), /数量|重复/)
assert.match(validateDrugDispense({ availableQty: 2, codes: [] }, { ...payload, codes: null }), /编码/)
assert.match(validateDrugDispense({ availableQty: 2, codes: [{ code: 'C1', status: '在库' }, { code: 'C1', status: '在库' }] }, payload), /不唯一/)
assert.match(validateDrugDispense({ availableQty: 2, codes: null }, payload), /不支持/)
assert.match(validateDrugDispense({ availableQty: 2, codes: null }, { ...payload, qty: 1.5, codes: null }), /数量/)
assert.equal(validateDrugDispense({ availableQty: 2, codes: null }, { ...payload, codes: null }), '')
const isolated = { availableQty: 2, isolatedQty: 0, codes: [{ code: 'I1', status: '在库' }, { code: 'I2', status: '在库' }] }
const isolation = { qty: 1, codes: ['I1'] }
assert.equal(validateStockRemoval(isolated, isolation), '')
assert.deepEqual(applyIsolate(isolated, isolation, '2026-10-31'), ['I1'])
assert.equal(isolated.availableQty, 1)
assert.equal(isolated.isolatedQty, 1)
assert.equal(isolated.codes[0].status, '已隔离')
assert.match(validateStockRemoval(isolated, isolation), /不在库/)
console.log('Dispensing rechecks quantities and unique available codes before inventory mutation')
