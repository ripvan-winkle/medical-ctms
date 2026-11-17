import { findUniqueRecord } from './uniqueRecord.js'

// Check uniqueness across all intentions, including records that have not passed review.
export function findApprovedIntention(rows, id) {
  const row = findUniqueRecord(rows, id)
  return row?.status === '已通过' ? row : null
}

export function approvedIntentionOptions(rows) {
  return rows.filter(row => findApprovedIntention(rows, row.id) === row)
}
