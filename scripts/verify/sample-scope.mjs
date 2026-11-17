import assert from 'node:assert/strict'
import { formatSampleLocation } from '../../src/utils/sampleLocation.js'
assert.equal(formatSampleLocation({ location: '冰箱 A', box: '', position: '' }), '冰箱 A')
assert.equal(formatSampleLocation({ location: '冰箱 A', box: '—', position: 'C5' }), '冰箱 A / C5')
assert.equal(formatSampleLocation({ location: '—', box: '', position: null }), '—')
assert.equal(formatSampleLocation({ location: '冰箱 A', box: 'BOX-1', position: 'C5' }), '冰箱 A / BOX-1 / C5')
import { sampleBelongsToProject, uniqueSubjectsForProject, sampleEntryError, sampleBatchEntryError, sampleDisposalWitnesses, sampleDisposalContextError, uniqueSampleById, sampleOperationContextValid } from '../../src/utils/sampleScope.js'
const subjects = [{ screenNo: 'S-1', projectNo: 'P-1' }, { screenNo: 'S-2', projectNo: 'P-2' }, { screenNo: 'S-3', projectNo: 'P-1' }, { screenNo: 'S-3', projectNo: 'P-2' }]
assert.equal(sampleBelongsToProject({ subjectNo: 'S-1' }, subjects, 'P-1'), true)
assert.equal(sampleBelongsToProject({ subjectNo: 'S-1' }, subjects, 'P-2'), false)
assert.equal(sampleBelongsToProject({ subjectNo: 'S-3' }, subjects, 'P-1'), false)
assert.equal(sampleBelongsToProject({ subjectNo: 'unknown' }, subjects, 'P-1'), false)
assert.equal(sampleBelongsToProject({ subjectNo: 'S-1' }, subjects, ''), false)
assert.deepEqual(uniqueSubjectsForProject(subjects, 'P-1').map(subject => subject.screenNo), ['S-1'])
console.log('Sample records require a unique participant in the current project')

const entrySubjects = [{ screenNo: 'A01', projectNo: 'A' }, { screenNo: 'B01', projectNo: 'B' }]
const entry = { id: 'NEW', subjectNo: 'A01' }
assert.equal(sampleEntryError(entry, entrySubjects, [], 'A', 'A', true), '')
assert.match(sampleEntryError(entry, entrySubjects, [{ id: 'NEW' }], 'A', 'A', true), /编号/ )
assert.match(sampleEntryError(entry, entrySubjects, [], 'B', 'A', true), /项目/ )
assert.match(sampleEntryError(entry, entrySubjects, [], 'A', 'A', false), /项目/ )

assert.equal(sampleBatchEntryError([entry], entrySubjects, [], 'A', 'A', true), '')
assert.match(sampleBatchEntryError([entry, entry], entrySubjects, [], 'A', 'A', true), /重复/ )
assert.match(sampleBatchEntryError([entry, { id: 'OTHER', subjectNo: 'B01' }], entrySubjects, [], 'A', 'A', true), /项目/ )
assert.match(sampleBatchEntryError([entry], entrySubjects, [{ id: 'NEW' }], 'A', 'A', true), /编号/ )

assert.equal(sampleDisposalWitnesses('销毁', '甲', ''), null)
assert.equal(sampleDisposalWitnesses('销毁', '甲', ' 甲 '), null)
assert.deepEqual(sampleDisposalWitnesses('销毁', '甲', '乙'), ['甲', '乙'])
assert.deepEqual(sampleDisposalWitnesses('返还', '甲', ''), ['甲'])
assert.equal(sampleDisposalWitnesses('其他', '甲', '乙'), null)
const candidate = { id: 'D-1', subjectNo: 'A01', reason: '撤回' }
const context = { row: candidate, pending: [candidate], samples: [], subjects: entrySubjects, projectNo: 'A', openedProjectNo: 'A', role: 'CRC', openedRole: 'CRC', snapshot: JSON.stringify(candidate), allowed: true }
assert.equal(sampleDisposalContextError(context), '')
assert.match(sampleDisposalContextError({ ...context, pending: [candidate, { ...candidate }] }), /不唯一/)
assert.match(sampleDisposalContextError({ ...context, role: 'QC' }), /权限/)
candidate.reason = '已变化'
assert.match(sampleDisposalContextError(context), /变化/)
const sample = { id: 'SMP-1', subjectNo: 'A01', status: '在库' }
const operation = { sample, samples: [sample], subjects: entrySubjects, projectNo: 'A', openedProjectNo: 'A', role: 'CRC', openedRole: 'CRC', snapshot: JSON.stringify(sample), allowed: true }
assert.equal(uniqueSampleById([sample], sample.id), sample)
assert.equal(uniqueSampleById([sample, { ...sample }], sample.id), null)
assert.equal(sampleOperationContextValid(operation), true)
assert.equal(sampleOperationContextValid({ ...operation, role: 'QC' }), false)
sample.status = '已出库'
assert.equal(sampleOperationContextValid(operation), false)
