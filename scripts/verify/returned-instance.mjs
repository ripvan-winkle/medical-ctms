import assert from 'node:assert/strict'
import { findReturnedInstance, findEditableReturnedApplication, canEditProjectMenu } from '../../src/utils/returnedInstance.js'
import { ROLE_LIST, canEdit } from '../../src/data/roleMenuMatrix.js'
for (const role of ROLE_LIST) for (const menu of ['returned', 'application']) assert.equal(canEditProjectMenu(role, menu), canEdit(`project.${menu}`, role))
assert.equal(canEditProjectMenu('业务管理员', 'returned'), true)
const returns = [{ instanceId: 'one', applicationId: 'APP-1' }, { instanceId: 'two', applicationId: 'APP-1' }]
assert.equal(findReturnedInstance(returns, 'two', true), returns[1])
assert.equal(findReturnedInstance(returns, 'APP-1', true), null)
assert.equal(findReturnedInstance(returns, 'one', false), null)
assert.equal(findReturnedInstance([...returns, { instanceId: 'one' }], 'one', true), null)
const applications = [{ id: 'APP-1', status: '已退回' }, { id: 'APP-2', status: '审批中' }]
assert.equal(findEditableReturnedApplication(applications, 'APP-1', true), applications[0])
assert.equal(findEditableReturnedApplication(applications, 'APP-1', false), null)
assert.equal(findEditableReturnedApplication(applications, 'APP-2', true), null)
assert.equal(findEditableReturnedApplication(applications, 'missing', true), null)
assert.equal(findEditableReturnedApplication([...applications, { id: 'APP-1', status: '审批中' }], 'APP-1', true), null)
console.log('Returned detail and editable application require matching IDs and permission')
