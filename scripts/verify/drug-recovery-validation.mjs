import assert from 'node:assert/strict'
import { validateDrugRecovery } from '../../src/utils/drugRecoveryValidation.js'
import { applyRecover } from '../../src/data/drugManagement.js'
const batch = { availableQty: 2, recoveredQty: 0, codes: [{ code: 'C1', status: '已发放', dispensedTo: 'S1' }, { code: 'C2', status: '已发放', dispensedTo: 'S2' }] }
const payload = { screenNo: 'S1', drugQty: 1, emptyQty: 1, exempt: false, codes: ['C1'] }
assert.equal(validateDrugRecovery(batch, payload), '')
assert.deepEqual(applyRecover(batch, payload, '2026-10-31'), ['C1'])
assert.equal(batch.availableQty, 3)
assert.equal(batch.recoveredQty, 2)
assert.equal(batch.codes[0].status, '在库')
assert.match(validateDrugRecovery(batch, payload), /已发放/)
assert.match(validateDrugRecovery(batch, { ...payload, codes: ['C2'] }), /参与者/)
assert.match(validateDrugRecovery(batch, { ...payload, drugQty: 2, codes: ['C2', 'C2'] }), /重复/)
assert.match(validateDrugRecovery(batch, { ...payload, exempt: true }), /免回收/)
const exempt = { ...payload, exempt: true, drugQty: 0, emptyQty: 0, codes: null }
const before = JSON.stringify(batch)
assert.equal(validateDrugRecovery(batch, exempt), '')
applyRecover(batch, exempt, '2026-10-31')
assert.equal(JSON.stringify(batch), before)
const emptyStock = { codes: null }
applyRecover(emptyStock, exempt, '2026-10-31')
assert.deepEqual(emptyStock, { codes: null })
console.log('Recovery validates coded ownership, prevents repeat recovery and leaves stock unchanged for exemptions')
