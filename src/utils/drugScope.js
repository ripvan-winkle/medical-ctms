/** null means hospital-wide; an empty string means an unresolved project. */
export function inventoryForScope(rows, projectNo) {
  if (projectNo === null) return rows
  if (!projectNo) return []
  return rows.filter(row => row.projectNo === projectNo)
}

/** Never substitute a different batch when the requested ID is invalid. */
export function inventoryBatchForScope(rows, projectNo, batchId) {
  if (batchId == null || Array.isArray(batchId) || String(batchId) === '') return null
  const matches = inventoryForScope(rows, projectNo).filter(row => row.id != null && String(row.id) === String(batchId))
  return matches.length === 1 ? matches[0] : null
}
