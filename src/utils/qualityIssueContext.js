export function scopedQualityIssue(tasks, projectNo, taskNo, uid) {
  if (!projectNo || !taskNo || uid === undefined || uid === null || uid === '') return null
  const matches = tasks.filter(task => task.projectNo === projectNo && String(task.taskNo) === String(taskNo))
  if (matches.length !== 1) return null
  const task = matches[0]
  const issues = (task.issueItems || []).filter(item => String(item.uid) === String(uid))
  return issues.length === 1 ? { task, item: issues[0] } : null
}

export function pendingTaskApprovals(task) {
  return (task?.issueItems || []).filter(item => item.status === '待审批' && item.source !== 'audit')
}

export function qualityIssueContextValid({ tasks, projectNo, taskNo, uid, openedProject, snapshot, allowed, role, openedRole }) {
  if (!allowed || !projectNo || projectNo !== openedProject || role !== openedRole) return false
  const hit = scopedQualityIssue(tasks, projectNo, taskNo, uid)
  return !!hit && hit.item.source !== 'audit' && !['待审批', '已退回', '已关闭'].includes(hit.item.status) && JSON.stringify(hit.task) === snapshot
}
