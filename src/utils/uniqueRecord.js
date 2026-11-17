// A route or action identifier must identify exactly one shared record.
export function findUniqueRecord(rows, id) {
  if (id == null || String(id) === '') return null
  const matches = rows.filter(row => String(row.id) === String(id))
  return matches.length === 1 ? matches[0] : null
}
