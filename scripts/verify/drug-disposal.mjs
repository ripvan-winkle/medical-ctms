import assert from 'node:assert/strict'
import { disposeIsolatedDrug } from '../../src/composables/useDrugDisposal.js'
const batch = { projectNo: 'P1', drug: '药品', batch: 'B1', isolatedQty: 2, availableQty: 1, statuses: ['已隔离'], codes: [{ code: 'C1', status: '已隔离' }, { code: 'C2', status: '已隔离' }], logs: [] }
const payload = { type: '解除隔离', qty: 1, reason: '核实合格', codes: ['C1'] }
assert.deepEqual(disposeIsolatedDrug(batch, payload), { qty: 1 })
assert.equal(batch.isolatedQty, 1)
assert.equal(batch.availableQty, 2)
assert.equal(batch.codes[0].status, '在库')
const after = JSON.stringify(batch)
assert.equal(disposeIsolatedDrug(batch, payload), null)
assert.equal(JSON.stringify(batch), after)
assert.equal(disposeIsolatedDrug(batch, { ...payload, qty: 2, codes: ['C2', 'C2'] }), null)
assert.equal(disposeIsolatedDrug(batch, { ...payload, type: '特殊药品销毁', codes: ['C2'], referenceNo: '' }), null)
assert.equal(JSON.stringify(batch), after)
assert.equal(disposeIsolatedDrug({ ...batch, codes: [] }, { ...payload, codes: undefined }), null)
console.log('Isolated stock disposal validates quantity and code state before mutation')
