import { buildSdvRows } from '../data/qualityManagement.js'

/** Reconcile SDV scope without losing recorded results or issue references. */
export function reconcileMonitoringSdv(task, subjects, visits, ratio) {
  const existing = task.sdvRows || []
  const desired = subjects.length && visits.length ? buildSdvRows(task.taskNo, subjects, visits, false) : []
  const key = row => JSON.stringify([row.subject, row.visit, row.item])
  const desiredKeys = new Set(desired.map(key))
  const linked = new Set((task.issueItems || []).map(row => row.sdvId).filter(Boolean))
  if (existing.some(row => !desiredKeys.has(key(row)) && ((row.result && row.result !== '未核对') || row.crfValue || row.sourceValue || row.remark || linked.has(row.id)))) return null
  const existingByKey = new Map(existing.map(row => [key(row), row]))
  const used = new Set(existing.map(row => row.id))
  let sequence = 0
  const rows = desired.map(row => {
    const prior = existingByKey.get(key(row))
    if (prior) return { ...prior }
    let id
    do { id = `${task.taskNo}-SDV-${++sequence}` } while (used.has(id))
    used.add(id)
    return { ...row, id }
  })
  return { sdvPlan: subjects.length ? { subjects: [...subjects], visits: [...visits], ratio } : null, sdvRows: rows }
}
