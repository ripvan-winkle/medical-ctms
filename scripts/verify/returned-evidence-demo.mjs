import assert from 'node:assert/strict'
import { returnedEvidence, resolveReturnedEvidence } from '../../src/data/returnedEvidenceDemo.js'
const clone = () => structuredClone(returnedEvidence)
const resolve = x => resolveReturnedEvidence(x, 'DEMO-INS-H01')
assert.equal(resolve(clone()).history.comment, '请补充演示用机构联系人信息。')
for (const key of ['applications', 'instances', 'tasks', 'histories']) {
  const missing = clone(); missing[key] = []; assert.match(resolve(missing).error, /缺失/)
  const duplicate = clone(); duplicate[key].push({ ...duplicate[key][0] }); assert.match(resolve(duplicate).error, /冲突/)
}
for (const mutate of [d => d.instances[0].projectNo = 'other', d => d.tasks[0].processInstanceId = 'other', d => d.tasks[0].node = 'other', d => d.histories[0].outcome = '通过', d => d.histories[0].processInstanceId = 'other']) {
  const d = clone(); mutate(d); const result = resolve(d); assert.match(result.error, /冲突/); assert.equal(result.history, undefined)
}
for (const id of ['', null, ['DEMO-INS-H01', 'DEMO-INS-H01'], 'other']) assert.match(resolveReturnedEvidence(clone(), id).error, /无法定位/)
const withoutProject = clone(); withoutProject.applications[0].projectNo = ''; withoutProject.instances[0].projectNo = ''
assert.match(resolve(withoutProject).error, /项目来源缺失/)
assert.equal(resolve(withoutProject).history, undefined)
const blankComment = clone(); blankComment.histories[0].comment = '   '
assert.match(resolve(blankComment).error, /历史意见来源不完整/)
assert.equal(resolve(blankComment).history, undefined)
console.log('Returned evidence rejects missing, duplicate and inconsistent sources')
