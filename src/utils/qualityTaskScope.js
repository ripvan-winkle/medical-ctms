/** Locate a unique task within its project, never across projects. */
export function scopedQualityTask(rows, projectNo, taskNo) {
  if (!projectNo || !taskNo) return null
  const matches = rows.filter(row => row.projectNo === projectNo && String(row.taskNo) === String(taskNo))
  return matches.length === 1 ? matches[0] : null
}
export function canSaveQualityTask({ allowed, projectNo, openedProject, source, snapshot, creating, mayEdit }) {
  if (!allowed || !projectNo || projectNo !== openedProject) return false
  return creating || (!!source && mayEdit && JSON.stringify(source) === snapshot)
}
