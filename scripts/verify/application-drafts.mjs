import assert from 'node:assert/strict'
import { copyApplicationForm, saveApplicationDraft, updateApplicationFromForm, findUniqueApplication, isApplicationSourceCurrent, resolveApplicationProject, uniqueSessionId, updateApplicationFlowStatus } from '../../src/utils/applicationDrafts.js'
import { findApprovedIntention, approvedIntentionOptions } from '../../src/utils/intentionSource.js'
const intention = { id: 'INT-1', status: '已通过' }
const pending = { id: 'INT-2', status: '待评审' }
assert.equal(findApprovedIntention([intention, pending], 'INT-1'), intention)
assert.deepEqual(approvedIntentionOptions([intention, pending]), [intention])
assert.equal(findApprovedIntention([intention, { ...pending, id: 'INT-1' }], 'INT-1'), null, 'duplicates in any status are ambiguous')
assert.deepEqual(approvedIntentionOptions([intention, { ...pending, id: 'INT-1' }]), [])
assert.equal(findApprovedIntention([pending], 'INT-2'), null)
intention.status = '已退回'
assert.equal(findApprovedIntention([intention], 'INT-1'), null, 'changed review status cannot be submitted')
const file = { name: 'protocol.pdf' }
const form = { projectName: '研究 A', sponsor: '申办方', projectType: '药物', projectSubType: '注册', phase: 'III期', pi: '甲', department: '肿瘤科', uploadedDocuments: { protocol: { name: 'protocol.pdf', raw: file } } }
const rows = [{ id: 'APP-1', status: '已退回', projectName: '原名称' }]
const drafts = new Map()
const draft = saveApplicationDraft(rows, drafts, '', form, 'now')
assert.equal(draft.status, '草稿')
assert.equal(drafts.get(draft.id).uploadedDocuments.protocol.raw, file)
form.uploadedDocuments.protocol.name = 'changed.pdf'
assert.equal(drafts.get(draft.id).uploadedDocuments.protocol.name, 'protocol.pdf', 'draft must not share mutable upload metadata')
saveApplicationDraft(rows, drafts, 'APP-1', form, 'now')
assert.equal(rows.find(row => row.id === 'APP-1').projectName, '原名称', 'saving an edit draft must not modify the submitted record')
assert.equal(saveApplicationDraft(rows, drafts, 'missing', form, 'now'), null)
assert.equal(findUniqueApplication([...rows, { id: 'APP-1' }], 'APP-1'), null)
assert.equal(saveApplicationDraft([...rows, { id: 'APP-1' }], drafts, 'APP-1', form, 'now'), null)
assert.equal(saveApplicationDraft([{ id: 'locked', status: '审批中' }], drafts, 'locked', form, 'now'), null)
const clone = copyApplicationForm(drafts.get(draft.id))
clone.uploadedDocuments.protocol.name = 'edit.pdf'
assert.equal(drafts.get(draft.id).uploadedDocuments.protocol.name, 'protocol.pdf')
const target = rows.find(row => row.id === 'APP-1')
const snapshot = JSON.stringify(target)
assert.equal(isApplicationSourceCurrent(rows, 'APP-1', target, snapshot), true)
const projects = [{ id: 1, name: '同名研究', projectNo: '待生成' }, { id: 2, name: '同名研究', projectNo: '待生成' }]
assert.equal(resolveApplicationProject(projects, { projectId: '2' }).project, projects[1])
assert.equal(resolveApplicationProject(projects, { projectName: '同名研究' }).status, 'unlinked')
assert.equal(resolveApplicationProject([...projects, { id: 2 }], { projectId: 2 }).status, 'invalid')
assert.equal(resolveApplicationProject(projects, { projectId: 3 }).status, 'invalid')
assert.equal(resolveApplicationProject(projects, { projectId: 2 }, [{ projectId: 2 }, { projectId: '2' }]).status, 'invalid')
assert.equal(resolveApplicationProject([{ id: 2, projectNo: 'CTMS-1' }], { projectId: 2 }).status, 'invalid')
assert.equal(uniqueSessionId([{ id: 'X' }, { id: 'X-1' }], 'X'), 'X-2')
assert.equal(isApplicationSourceCurrent([...rows, { ...target }], 'APP-1', target, snapshot), false)
target.status = '审批中'
assert.equal(isApplicationSourceCurrent(rows, 'APP-1', target, snapshot), false)
target.status = '已退回'
assert.equal(isApplicationSourceCurrent(rows, 'APP-1', target, snapshot), true)
updateApplicationFromForm(target, form, [], 100, 'later')
assert.equal(target.projectName, '研究 A')
assert.equal(target.status, '已退回', 'editing a returned application must not re-enable acceptance before resubmission')
assert.equal(updateApplicationFlowStatus(rows, 'APP-1', 'resubmit'), true)
assert.equal(target.status, '审批中')
assert.equal(updateApplicationFlowStatus(rows, 'APP-1', 'reject'), true)
assert.equal(target.status, '已退回')
assert.equal(updateApplicationFlowStatus([...rows, { ...target }], 'APP-1', 'resubmit'), false)
assert.equal(rows.filter(row => row.id === 'APP-1').length, 1)
console.log('Application drafts and edit submission preserve record identity')
