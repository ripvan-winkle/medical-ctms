import assert from 'node:assert/strict'
import { remoteVisits, accessApplications, checkRemoteVisitAccess, documentGrantedByAuthorization } from '../../src/data/remoteMonitoring.js'
const visit = remoteVisits[0]
const application = accessApplications.find(item => item.requestNo === visit.requestNo)
const scope = visit.scopes[0]
const access = (v = visit, a = application, role = 'CRA', s = scope) => checkRemoteVisitAccess(v, s, role, a)
assert.equal(access().ok, true)
assert.equal(access(visit, { ...application, status: '已终止' }).ok, false)
assert.equal(access(visit, { ...application, applicant: '其他人员' }).ok, false)
assert.equal(access(visit, application, '质控管理员').ok, false)
assert.equal(access({ ...visit, projectNo: 'OTHER' }).ok, false)
assert.equal(access({ ...visit, siteNo: 'OTHER' }).ok, false)
assert.equal(access(visit, { ...application, accessEnd: '2026-01-01 00:00' }).ok, false)
assert.equal(access(visit, { ...application, scope: [] }).ok, false)
assert.equal(access(visit, application, 'CRA', { category: '未知范围' }).ok, false)
assert.equal(access({ ...visit, status: '已完成' }).ok, false)
const subjectFile = { folder: '试验参与者文件', subject: 'S001-018' }
assert.equal(documentGrantedByAuthorization(subjectFile, application, 'CRA'), true)
assert.equal(documentGrantedByAuthorization({ ...subjectFile, subject: 'S999-999' }, application, 'CRA'), false)
assert.equal(documentGrantedByAuthorization(subjectFile, { ...application, scope: ['脱敏病历'] }, 'CRA'), false)
assert.equal(documentGrantedByAuthorization({ folder: '研究者文件', subject: '-' }, application, 'CRA'), true)
assert.equal(documentGrantedByAuthorization({ folder: '未知文件' }, application, 'CRA'), false)
console.log('Remote visit authorization and document scope checks passed')
