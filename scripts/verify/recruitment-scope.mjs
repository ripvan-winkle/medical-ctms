import assert from 'node:assert/strict'
import { logAudit, recruitmentAuditRowsForScope, RECRUITMENT_HOSPITAL_SCOPE, auditSummary } from '../../src/data/recruitmentAudit.js'
import { candidateInScope, candidateCriteriaGroup, uniqueReviewCandidate } from '../../src/utils/recruitmentScope.js'
import { candidates, recommendCandidate, approveCandidate } from '../../src/composables/useRecruitmentCandidates.js'
import { projectRows } from '../../src/data/projectManagement.js'
const hospital = { projectNo: '', criteriaGroupId: 'h' }
const project = { projectNo: 'CTMS-2026-001', criteriaGroupId: 'p' }
const groups = [{ id: 'h', projectNo: '' }, { id: 'p', projectNo: 'CTMS-2026-001' }, { id: 'p', projectNo: 'OTHER' }]
assert.equal(candidateInScope(hospital, '', true), true)
assert.equal(candidateInScope(project, '', true), false)
assert.equal(candidateInScope(hospital, '', false), false)
assert.equal(candidateInScope(project, '', false), false)
assert.equal(candidateInScope(project, 'CTMS-2026-001', false), true)
assert.equal(candidateCriteriaGroup(project, groups), groups[1])
assert.equal(candidateCriteriaGroup({ ...project, projectNo: 'UNMATCHED' }, groups), null)
const queueRow = { candidateNo: 'REC-1' }
assert.equal(uniqueReviewCandidate([queueRow], 'REC-1'), queueRow)
assert.equal(uniqueReviewCandidate([queueRow, { candidateNo: 'REC-1' }], 'REC-1'), null)
assert.equal(uniqueReviewCandidate([queueRow], ['REC-1']), null)
assert.equal(uniqueReviewCandidate([queueRow], 'missing'), null)
const patient = { patientId: 'SCOPE-TEST', maskedName: '测**', source: '门诊', age: 50, sex: '男' }
const h = recommendCandidate({ patient, group: groups[0], projectNo: '', projectName: '' })
const p = recommendCandidate({ patient, group: groups[1], projectNo: 'CTMS-2026-001', projectName: '示例' })
assert.notEqual(h, p)
assert.equal(candidates.value.filter(item => item.patientId === patient.patientId).length, 2)
assert.equal(approveCandidate(h, {}), null)
assert.equal(h.status, '待审核')
assert.equal(approveCandidate(h, { projectNo: 'CTMS-2026-002' }), null)
assert.equal(h.status, '待审核')
const target = projectRows.find(row => row.projectNo === 'CTMS-2026-001')
const duplicate = { ...target, id: 'duplicate-test' }
projectRows.push(duplicate)
try {
  assert.equal(approveCandidate(h, { projectNo: target.projectNo }), null, 'duplicate project numbers cannot receive a candidate')
  assert.equal(h.status, '待审核')
} finally { projectRows.splice(projectRows.findIndex(row => row.id === duplicate.id), 1) }
const subject = approveCandidate(h, { projectNo: 'CTMS-2026-001' })
assert.equal(subject.projectNo, 'CTMS-2026-001')
assert.equal(h.status, '已通过')
assert.equal(recommendCandidate({ patient, group: groups[0], projectNo: '', projectName: '' }), null, 'an approved candidate cannot be reset to pending')
assert.equal(h.status, '已通过')
assert.equal(p.status, '待审核')
const duplicateCandidate = { ...p, candidateNo: 'REC-DUPLICATE-TEST' }
candidates.value.push(duplicateCandidate)
try {
  assert.equal(recommendCandidate({ patient, group: groups[1], projectNo: 'CTMS-2026-001' }), null, 'duplicate candidates cannot be silently selected')
} finally { candidates.value.splice(candidates.value.findIndex(row => row.candidateNo === duplicateCandidate.candidateNo), 1) }
logAudit({ action: '测试项目留痕', target: 'project-test' }, 'CTMS-2026-001')
logAudit({ action: '测试全院留痕', target: 'hospital-test' }, RECRUITMENT_HOSPITAL_SCOPE)
const projectAudit = recruitmentAuditRowsForScope('CTMS-2026-001')
const hospitalAudit = recruitmentAuditRowsForScope(RECRUITMENT_HOSPITAL_SCOPE)
assert.equal(projectAudit.some(row => row.target === 'project-test'), true)
assert.equal(projectAudit.some(row => row.target === 'hospital-test'), false)
assert.equal(hospitalAudit.some(row => row.target === 'hospital-test'), true)
assert.equal(hospitalAudit.some(row => row.target === 'project-test'), false)
assert.equal(recruitmentAuditRowsForScope('').length, 0)
assert.equal(auditSummary(projectAudit).total, projectAudit.length)
console.log('Recruitment scope, criteria, approval and audit checks passed')
