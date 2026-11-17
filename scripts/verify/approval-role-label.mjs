import assert from 'node:assert/strict'
import { approvalRoleLabel } from '../../src/utils/approvalRoleLabel.js'

const groups = [{ id: 'ROLE_A', name: '机构办秘书' }, { id: 'ROLE_B', name: '专业组长' }]
assert.equal(approvalRoleLabel({ candidateGroups: ['ROLE_A', 'ROLE_B'] }, groups), '机构办秘书、专业组长')
assert.equal(approvalRoleLabel({ candidateGroups: ['UNKNOWN'] }, groups), '未识别角色')
assert.equal(approvalRoleLabel({ assignee: '${initiator}' }, groups), '申请人')
assert.equal(approvalRoleLabel({ assignee: '${approver}' }, groups), '待分配审批人')
assert.equal(approvalRoleLabel({ assignee: '钱某' }, groups), '钱某')
assert.equal(approvalRoleLabel({ type: 'serviceTask' }, groups), '系统')
console.log('Approval roles display readable names without internal expressions')
