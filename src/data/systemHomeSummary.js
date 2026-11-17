// Every row counts, including stopped or duplicate entries; no inferred identity or de-duplication.
export function summarizeSystemSamples({ projects = [], users = [], roles = [], companies = [], logs = [] } = {}) {
  const rows = Array.isArray(projects) ? projects : []
  const frequencies = new Map()
  for (const row of rows) {
    const key = typeof row?.projectNo === 'string' ? row.projectNo.trim() : ''
    if (key) frequencies.set(key, (frequencies.get(key) || 0) + 1)
  }
  const missingProjectNumbers = rows.filter(row => typeof row?.projectNo !== 'string' || !row.projectNo.trim()).length
  const duplicateProjectRows = rows.filter(row => typeof row?.projectNo === 'string' && row.projectNo.trim() && frequencies.get(row.projectNo.trim()) > 1).length
  return {
    projects: rows.length, users: Array.isArray(users) ? users.length : 0, roles: Array.isArray(roles) ? roles.length : 0,
    companies: Array.isArray(companies) ? companies.length : 0, logs: Array.isArray(logs) ? logs.length : 0,
    missingProjectNumbers, duplicateProjectRows
  }
}
