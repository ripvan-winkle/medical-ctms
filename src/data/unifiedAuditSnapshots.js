import { qualityAuditStore } from './qualityAudit.js'
import { visitAuditRows } from './visitAudit.js'
import { logRows } from './platformManagement.js'

// 固定展示应用启动时的六条原始样本；后续业务操作不会追加到此列表。
const snapshot = (rows, ids, source) => ids.map(id => {
  const row = rows.find(item => item.id === id)
  return row ? Object.freeze({ ...JSON.parse(JSON.stringify(row)), source }) : null
}).filter(Boolean)
export const unifiedAuditSnapshots = Object.freeze([
  ...snapshot(qualityAuditStore.rows, ['QA-20260918-011', 'QA-20260917-008'], 'quality'),
  ...snapshot(visitAuditRows, ['VA-20260918-012', 'VA-20260918-009'], 'visit'),
  ...snapshot(logRows, ['PL-003', 'PL-009'], 'system')
])
