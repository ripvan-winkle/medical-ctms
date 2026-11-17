import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { sameEvidenceLocation } from '../../src/utils/evidenceHistory.js'
import { evidenceSources, evidenceCases, linkedVisit } from '../../src/data/participantEvidenceDemo.js'
const project = 'CTMS-2026-001', subject = 'DEMO-REL-01', id = 'DEMO-DRUG-011'
const drug = evidenceSources.find(s => s.id === id)
const visit = evidenceSources.find(s => s.id === 'DEMO-VIS-011')
assert.equal(linkedVisit(project, subject, id)?.visit, visit)
assert.equal(linkedVisit('CTMS-2026-003', subject, id), null)
assert.equal(linkedVisit(project, 'DEMO-REL-02', id), null)
function changed(object, key, value, test) { const old = object[key]; object[key] = value; try { test() } finally { object[key] = old } }
for (const value of [undefined, '', ['DEMO-VIS-011'], 'DEMO-VIS-012', 'DEMO-VIS-031']) changed(drug, 'visitId', value, () => assert.equal(linkedVisit(project, subject, id), null))
for (const [object, key, value] of [[drug,'type','visit'], [drug,'projectNo','CTMS-2026-003'], [drug,'subjectNo','DEMO-REL-02'], [drug,'batch',''], [visit,'type','drug'], [visit,'projectNo','CTMS-2026-003'], [visit,'subjectNo','DEMO-REL-02']]) changed(object, key, value, () => assert.equal(linkedVisit(project, subject, id), null))
for (const duplicate of [drug, visit]) { evidenceSources.push({ ...duplicate }); try { assert.equal(linkedVisit(project, subject, id), null) } finally { evidenceSources.pop() } }
evidenceCases.push({ projectNo: project, subjectNo: subject }); try { assert.equal(linkedVisit(project, subject, id), null) } finally { evidenceCases.pop() }
console.log('Linked visit rejects missing, duplicate, mismatched and cross-scope evidence')

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/workspace/:id/subject', component: {} }] })
const destination = { path: '/workspace/1/subject', query: { view: 'subjects', evidence: 'overview', evidenceQ: 'REL-01', evidenceCase: 'DEMO-REL-01', evidenceType: 'drug', evidenceSource: 'DEMO-DRUG-011' } }
const reordered = '/workspace/1/subject?view=subjects&evidence=overview&evidenceQ=REL-01&evidenceSource=DEMO-DRUG-011&evidenceType=drug&evidenceCase=DEMO-REL-01'
assert.equal(sameEvidenceLocation(router, reordered, destination), true)
assert.equal(sameEvidenceLocation(router, router.resolve(destination).fullPath, destination), true)
assert.equal(sameEvidenceLocation(router, reordered + '&evidenceType=drug', destination), false)
assert.equal(sameEvidenceLocation(router, reordered.replace('DEMO-REL-01', 'DEMO-REL-02'), destination), false)
assert.equal(sameEvidenceLocation(router, reordered.replace('/workspace/1/', '/workspace/3/'), destination), false)
assert.equal(sameEvidenceLocation(router, 'https://example.com', destination), false)
assert.equal(sameEvidenceLocation(router, '/workspace/1/subject?a=1&a=2', { path: '/workspace/1/subject', query: { a: ['2', '1'] } }), false)
assert.equal(sameEvidenceLocation(router, '/workspace/1/subject?a=1&a=2', { path: '/workspace/1/subject', query: { a: ['1', '2'] } }), true)
assert.equal(sameEvidenceLocation(router, '/workspace/1/subject?a', { path: '/workspace/1/subject', query: { a: '' } }), false)
console.log('Evidence history compares route and typed query values without depending on key order')
