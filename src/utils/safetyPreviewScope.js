export function safetyPreviewRecords(rows, projectNo, allowed, eventType) {
  if (!allowed || !projectNo) return []
  return rows.filter(row => row.projectNo === projectNo && row.eventType === eventType)
}
