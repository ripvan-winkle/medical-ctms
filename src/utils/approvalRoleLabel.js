export function approvalRoleLabel(node, groups) {
  if (node.candidateGroups?.length) {
    return node.candidateGroups.map(id => groups.find(group => group.id === id)?.name || '未识别角色').join('、')
  }
  const assignee = String(node.assignee || '').trim()
  if (assignee === '${initiator}') return '申请人'
  if (/^\$\{.*\}$/.test(assignee)) return '待分配审批人'
  return assignee || (node.type === 'serviceTask' ? '系统' : '未指定审批人')
}
