import assert from 'node:assert/strict'
import { findApprovalTask, findApprovalTasksForProject, isApprovalTaskActionable, canEditProjectApproval, approvalProjectNo } from '../../src/utils/approvalTask.js'
import { ROLE_LIST, canEdit } from '../../src/data/roleMenuMatrix.js'
const tasks = [{ id: 'task-1', businessKey: 'CTMS-1' }, { id: 'task-2', businessKey: 'CTMS-1' }]
assert.equal(findApprovalTask(tasks, 'task-2', true), tasks[1])
assert.equal(findApprovalTask(tasks, 'CTMS-1', true), null)
assert.equal(findApprovalTask(tasks, 'task-1', false), null)
assert.equal(findApprovalTask(tasks, 'missing', true), null)
assert.equal(findApprovalTask(tasks, '', true), null)
assert.equal(findApprovalTask([...tasks, { id: 'task-1' }], 'task-1', true), null)
assert.deepEqual(findApprovalTasksForProject(tasks, 'CTMS-1'), tasks)
assert.deepEqual(findApprovalTasksForProject([...tasks, { id: 'done', businessKey: 'CTMS-1', status: '已完成' }], 'CTMS-1'), tasks)
assert.deepEqual(findApprovalTasksForProject(tasks, ''), [])
assert.equal(isApprovalTaskActionable({ status: '已完成' }), false)
assert.equal(isApprovalTaskActionable({ status: '待认领' }), true)
assert.equal(isApprovalTaskActionable(null), false)
for (const role of ROLE_LIST) assert.equal(canEditProjectApproval(role), canEdit('project.approval', role))
assert.equal(canEditProjectApproval('业务管理员'), true)
assert.equal(approvalProjectNo({ businessKey: 'CTMS-1' }, []), 'CTMS-1')
assert.equal(approvalProjectNo({ businessKey: 'APP-1' }, [{ id: 'APP-1', projectNo: 'CTMS-2' }]), 'CTMS-2')
assert.equal(approvalProjectNo({ businessKey: 'APP-1' }, [{ id: 'APP-1', projectNo: '待生成' }]), '')
assert.equal(approvalProjectNo({ businessKey: 'APP-1' }, [{ id: 'APP-1', projectNo: 'CTMS-2' }, { id: 'APP-1', projectNo: 'CTMS-3' }]), '')
assert.equal(findApprovalTasksForProject([{ businessKey: 'APP-1', projectNo: 'CTMS-2' }], 'CTMS-2').length, 1)
console.log('Approval detail resolves only allowed current task IDs')
