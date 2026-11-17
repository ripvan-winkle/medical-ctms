import assert from 'node:assert/strict'
import { applyHospitalDrugBatch, drugBatchOptionKey as key, hospitalBatchVisits, prepareHospitalDrugBatch } from '../../src/utils/hospitalDrugBatchPlan.js'
import { visitSchedules, visitVersions } from '../../src/data/visitManagement.js'
import { subjectRows } from '../../src/data/subjectManagement.js'
import { drugInventoryRows } from '../../src/data/drugManagement.js'

const currentPlan = hospitalBatchVisits(visitSchedules, visitVersions)
assert.ok(currentPlan.some(row => row.projectNo === 'CTMS-2026-001' && row.visitName === 'C1D1'))
assert.ok(currentPlan.every(row => row.version !== 'V1.0' || row.projectNo !== 'CTMS-2026-001'), 'historical versions are excluded')
assert.equal(hospitalBatchVisits(visitSchedules, [...visitVersions, { ...visitVersions[0] }]).some(row => row.projectNo === 'CTMS-2026-001'), false, 'ambiguous current versions are excluded')
const realBatch = drugInventoryRows.find(row => row.projectNo === 'CTMS-2026-001')
const realSubject = subjectRows.find(row => row.projectNo === realBatch.projectNo && row.screenNo)
const realVisit = currentPlan.find(row => row.projectNo === realBatch.projectNo && row.visitName === 'C1D1')
const actualPlan = prepareHospitalDrugBatch([realBatch], subjectRows, currentPlan, [key(realSubject.projectNo, realSubject.screenNo)], [key(realVisit.projectNo, realVisit.visitName)], 1)
assert.equal(actualPlan.error, '', 'real seeded schedules can be selected and prepared')
assert.equal(actualPlan.operations[0].payload.visit, 'C1D1')

const subjects = [{ projectNo: 'A', screenNo: 'S1' }, { projectNo: 'A', screenNo: 'S2' }, { projectNo: 'B', screenNo: 'S1' }]
const visits = [{ projectNo: 'A', visitName: 'V1' }, { projectNo: 'A', visitName: 'V2' }, { projectNo: 'B', visitName: 'V1' }]
const screens = subjects.map(s => key(s.projectNo, s.screenNo))
const selectedVisits = visits.map(v => key(v.projectNo, v.visitName))
const batches = [
  { id: 1, projectNo: 'A', batch: 'A1', availableQty: 8, codes: Array.from({ length: 8 }, (_, i) => ({ code: `C${i}`, status: '在库' })), logs: [] },
  { id: 2, projectNo: 'B', batch: 'B1', availableQty: 2, codes: null, logs: [] }
]
const before = structuredClone(batches)
const insufficient = structuredClone(batches)
insufficient[1].availableQty = 1
const insufficientBefore = structuredClone(insufficient)
assert.match(applyHospitalDrugBatch(insufficient, subjects, visits, screens, selectedVisits, 2, 'now').error, /库存不足/)
assert.deepEqual(insufficient, insufficientBefore)
assert.ok(applyHospitalDrugBatch(batches, [...subjects, subjects[0]], visits, screens, selectedVisits, 2, 'now').error)
assert.deepEqual(batches, before)
const result = applyHospitalDrugBatch(batches, subjects, visits, screens, selectedVisits, 2, 'now')
assert.equal(result.error, '')
assert.equal(result.operations.length, 5)
assert.equal(batches[0].availableQty, 0)
assert.equal(batches[1].availableQty, 0)
assert.deepEqual(batches[0].codes.map(c => c.dispensedTo), ['S1', 'S1', 'S1', 'S1', 'S2', 'S2', 'S2', 'S2'])
assert.equal(new Set(batches[0].logs.flatMap(log => log.codes)).size, 8)
assert.match(batches[1].logs[0].remark, /S1 \/ V1/)
console.log('Hospital batch dispensing validates all projects before allocating per subject and visit')
