import assert from 'node:assert/strict'
import { validateDrugDeliveryReview, validateDrugDeliveryIdentity, applyDrugDeliveryReview } from '../../src/utils/drugDeliveryReview.js'
const item = { drug: '试验药', spec: '10mg', batch: 'B1', qty: 2, hasCode: true, codeMode: 'free', codes: ['C2', 'C3'] }
const delivery = { id: 'D1', projectNo: 'P1', status: '待审核', items: [item] }
const inventory = [{ projectNo: 'P1', drug: item.drug, spec: item.spec, batch: item.batch, codes: [{ code: 'C1' }] }]
const validate = (d = delivery, ds = [delivery], rows = inventory, scope = 'P1', allowed = true) => validateDrugDeliveryReview(d, ds, rows, scope, allowed)
assert.deepEqual(validate().lines[0].codes, ['C2', 'C3'])
assert.match(validate(delivery, [delivery], inventory, 'P2').error, /项目/)
assert.match(validate(delivery, [delivery], inventory, 'P1', false).error, /权限/)
assert.match(validate(delivery, [delivery, { ...delivery }]).error, /状态或权限/)
assert.match(validate(delivery, [delivery], [...inventory, { ...inventory[0] }]).error, /重复批次/)
const conflict = { ...delivery, items: [{ ...item, codes: ['C1', 'C3'] }] }
assert.match(validate(conflict, [conflict]).error, /编码重复/)
const mismatched = { ...delivery, items: [{ ...item, qty: 3 }] }
assert.match(validate(mismatched, [mismatched]).error, /数量/)
const repeated = { ...delivery, items: [item, { ...item, codes: ['C3', 'C4'] }] }
assert.match(validate(repeated, [repeated]).error, /编码重复/)
assert.equal(validateDrugDeliveryIdentity(delivery, [delivery], null, true), '')
assert.match(validateDrugDeliveryIdentity({ ...delivery, status: '已入库' }, [delivery], null, true), /状态/)
const toReceive = structuredClone(delivery)
toReceive.items[0].attachments = [{ type: '药检报告', name: '报告.pdf' }]
const stock = [{ ...structuredClone(inventory[0]), id: 1, totalQty: 1, availableQty: 1, logs: [], reports: [] }]
assert.equal(applyDrugDeliveryReview(toReceive, [toReceive], stock, 'P1', true, '2026-10-31 10:00').error, '')
assert.equal(stock[0].totalQty, 3)
assert.equal(stock[0].availableQty, 3)
assert.deepEqual(stock[0].codes.map(row => row.code), ['C1', 'C2', 'C3'])
assert.equal(stock[0].reports[0].fileName, '报告.pdf')
assert.equal(stock[0].logs.length, 1)
assert.equal(toReceive.status, '已入库')
const snapshot = JSON.stringify(stock)
assert.match(applyDrugDeliveryReview(toReceive, [toReceive], stock, 'P1', true, '2026-10-31').error, /状态/)
assert.equal(JSON.stringify(stock), snapshot, 'repeat approval cannot change stock')
const invalid = { ...structuredClone(delivery), items: [item, { ...item, codes: ['C3', 'C4'] }] }
const pristine = structuredClone(inventory)
const before = JSON.stringify(pristine)
assert.match(applyDrugDeliveryReview(invalid, [invalid], pristine, 'P1', true, '2026-10-31').error, /编码重复/)
assert.equal(JSON.stringify(pristine), before, 'a late conflict cannot partially change stock')
assert.equal(invalid.status, '待审核')
const newDelivery = structuredClone(delivery)
newDelivery.items[0].qty = '2'
const otherStock = [{ id: Date.now(), projectNo: 'P2', drug: '其他药', spec: '10mg', batch: 'B1' }]
assert.equal(applyDrugDeliveryReview(newDelivery, [newDelivery], otherStock, 'P1', true, '2026-10-31').error, '')
assert.equal(otherStock[0].totalQty, 2)
assert.notEqual(otherStock[0].id, otherStock[1].id)
assert.deepEqual(otherStock[0].codes.map(row => row.code), ['C2', 'C3'])
console.log('Delivery review rejects stale scope and conflicting inventory codes')
