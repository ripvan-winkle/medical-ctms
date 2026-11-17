import assert from 'node:assert/strict'
import { aiVerdict, compareLab, setVerdictOverride, clearVerdictOverrides } from '../../src/data/recruitmentAi.js'
const group = { id: 'DEMO-GROUP', projectNo: 'DEMO-PROJECT-1', protocolNo: 'DEMO-PROTOCOL-1', protocolVersion: 'v1', criteria: { labItem: 'A', labOperator: '>=', labValue: 10, medication: 'X', medicationRule: 'NOT' } }
const base = { patientId: 'DEMO-P', labs: { A: 12 }, medications: [], medicationsRecorded: true, priorTumor: false, imaging: '存在可测量病灶' }
const row = (patient, groupValue, fragment) => aiVerdict(patient, groupValue).rows.find(r => r.text.includes(fragment))
for (const v of [null, undefined, '', ' ', 'unknown', NaN, Infinity, true, [], {}, '0x10']) assert.equal(compareLab(v, '>=', 10), null)
for (const v of [null, undefined, '', ' ', 'unknown', NaN, Infinity, true, [], {}, '0x10']) assert.equal(compareLab(12, '>=', v), null)
assert.equal(compareLab(12, 'invalid', 10), null)
assert.equal(compareLab(12, '>=', 10), true)
assert.equal(compareLab(9, '>=', 10), false)
assert.equal(row({ ...base, age: 50 }, { ...group, criteria: { ageMin: ' ' } }, '年龄').verdict, 'na')
assert.equal(row({ ...base, labs: {} }, group, 'A ≥').verdict, 'na')
assert.equal(row(base, { ...group, criteria: { ...group.criteria, labValue: '' } }, 'A ≥').verdict, 'na')
assert.equal(row(base, { ...group, criteria: { ...group.criteria, labValue: null } }, 'A ≥').verdict, 'na')
assert.equal(row({ ...base, labs: { A: 9 } }, group, 'A ≥').verdict, 'no')
assert.equal(row(base, group, 'A ≥').verdict, 'ok')
assert.equal(row({ ...base, medications: undefined, medicationsRecorded: undefined }, group, '用药').verdict, 'na')
assert.equal(row({ ...base, medications: undefined, medicationsRecorded: true }, group, '用药').verdict, 'na')
assert.equal(row({ ...base, medications: [null], medicationsRecorded: true }, group, '用药').verdict, 'na')
assert.equal(row({ ...base, medications: [], medicationsRecorded: undefined }, group, '用药').verdict, 'na')
assert.equal(row({ ...base, medications: ['Y'], medicationsRecorded: undefined }, group, '用药').verdict, 'na')
assert.equal(row({ ...base, medications: ['X'] }, group, '用药').verdict, 'no')
assert.equal(row(base, group, '用药').verdict, 'ok')
assert.equal(row({ ...base, priorTumor: undefined }, group, '恶性肿瘤').verdict, 'na')
assert.equal(row({ ...base, priorTumor: true }, group, '恶性肿瘤').verdict, 'no')
assert.equal(row(base, group, '恶性肿瘤').verdict, 'ok')
assert.equal(row({ ...base, imaging: '未见可测量病灶' }, group, '可测量病灶').verdict, 'no')
assert.equal(row({ ...base, imaging: '可测量病灶待评估' }, group, '可测量病灶').verdict, 'na')
const incomplete = { ...base, priorTumor: undefined }
assert.equal(aiVerdict(incomplete, group).conclusion, 'pending')
const originalRow = row(incomplete, group, '恶性肿瘤')
const criterion = originalRow.text
assert.equal(setVerdictOverride(base.patientId, criterion, 'ok', '', group, originalRow.evidence), false)
assert.equal(aiVerdict(incomplete, group).conclusion, 'pending')
assert.equal(setVerdictOverride(base.patientId, criterion, 'ok', '合成病史记录 DEMO-1', group, originalRow.evidence), true)
assert.match(row(incomplete, group, '恶性肿瘤').evidence, /DEMO-1/)
assert.equal(aiVerdict(incomplete, group).conclusion, 'pass')
assert.equal(aiVerdict(incomplete, { ...group, id: 'OTHER' }).conclusion, 'pending')
for (const changed of [{ ...group, projectNo: 'DEMO-PROJECT-2' }, { ...group, protocolNo: 'DEMO-PROTOCOL-2' }, { ...group, protocolVersion: 'v2' }, { ...group, criteria: { ...group.criteria, labValue: 11 } }, { ...group, version: 'v2' }]) {
  assert.equal(row(incomplete, changed, '恶性肿瘤').verdict, 'na', 'changed context cannot reuse the old review')
}
assert.equal(row({ ...incomplete, patientId: 'OTHER-PATIENT' }, group, '恶性肿瘤').verdict, 'na')
const labGroup = { ...group, criteria: { ...group.criteria, labValue: null } }
const missingLab = row(incomplete, labGroup, 'A ≥')
assert.equal(setVerdictOverride(base.patientId, missingLab.text, 'ok', '检验来源', labGroup, missingLab.evidence), true)
assert.equal(row(incomplete, labGroup, 'A ≥').verdict, 'ok')
assert.equal(row({ ...incomplete, labs: { A: '无效' } }, labGroup, 'A ≥').verdict, 'na', 'changed evidence must not reuse review')
assert.equal(row(incomplete, { ...labGroup, criteria: { ...labGroup.criteria, labValue: NaN } }, 'A ≥').verdict, 'na', 'NaN and null thresholds must not share a review')
assert.equal(row(incomplete, { ...group, projectNo: '', protocolNo: '' }, '恶性肿瘤').verdict, 'na')
const unlinkedProjectGroup = { ...group, protocolNo: '', protocolVersion: '', sourceFile: null }
const unlinkedRow = row(incomplete, unlinkedProjectGroup, '恶性肿瘤')
assert.equal(setVerdictOverride(base.patientId, unlinkedRow.text, 'ok', '来源', unlinkedProjectGroup, unlinkedRow.evidence), false, 'project group without protocol identity fails closed')
clearVerdictOverrides(base.patientId)
assert.equal(aiVerdict(incomplete, group).conclusion, 'pending')

const unknownVersionGroup = { ...group, protocolVersion: '', sourceFile: null }
const unknownVersionRow = row(incomplete, unknownVersionGroup, '恶性肿瘤')
assert.equal(setVerdictOverride(base.patientId, unknownVersionRow.text, 'ok', '来源', unknownVersionGroup, unknownVersionRow.evidence), false, 'missing protocol version/source metadata fails closed')
const { standaloneProtos } = await import('../../src/data/recruitmentProtocol.js')
const savedProtocols = standaloneProtos.value
try {
  const proto = { id: 'P1', protocolNo: 'DEMO-PROTO', fileName: 'DEMO-v1.pdf', updatedAt: '2026-01-01' }
  standaloneProtos.value = [proto]
  const standaloneGroup = { ...group, projectNo: '', protocolNo: proto.protocolNo }
  const initial = row(incomplete, standaloneGroup, '恶性肿瘤')
  assert.equal(setVerdictOverride(base.patientId, initial.text, 'ok', '合成来源', standaloneGroup, initial.evidence), true)
  assert.equal(row(incomplete, standaloneGroup, '恶性肿瘤').verdict, 'ok')
  standaloneProtos.value = [{ ...proto, fileName: 'DEMO-v2.pdf', updatedAt: '2026-02-01' }]
  assert.equal(row(incomplete, standaloneGroup, '恶性肿瘤').verdict, 'na', 'new protocol version must require review')
  standaloneProtos.value = []
  assert.equal(row(incomplete, standaloneGroup, '恶性肿瘤').verdict, 'na', 'missing protocol fails closed')
  standaloneProtos.value = [proto, { ...proto, id: 'P2' }]
  assert.equal(row(incomplete, standaloneGroup, '恶性肿瘤').verdict, 'na', 'ambiguous protocol fails closed')
  standaloneProtos.value = [proto]
  assert.equal(row(incomplete, standaloneGroup, '恶性肿瘤').verdict, 'ok', 'original unchanged context retains its own review')
} finally { standaloneProtos.value = savedProtocols; clearVerdictOverrides(base.patientId) }
console.log('Recruitment evidence distinguishes missing, invalid, explicit negatives, positives and sourced review')
