// Independent synthetic grants and records; these do not authorize any real account.
export const demoScopeGrants = [
  { identity: 'DEMO-CRA-A', projectNo: 'CTMS-2026-001', grant: 'DEMO-GRANT-A' },
  { identity: 'DEMO-CRA-B', projectNo: 'CTMS-2026-003', grant: 'DEMO-GRANT-B' }
]
export const demoScopeRecords = [
  { projectNo: 'CTMS-2026-001', id: 'DEMO-SCOPE-01', type: '访视记录', description: '项目 001 的合成访视记录。', source: 'DEMO-SOURCE-001' },
  { projectNo: 'CTMS-2026-001', id: 'DEMO-SCOPE-02', type: '参与者记录', description: '项目 001 的合成参与者记录。', source: 'DEMO-SOURCE-002' },
  { projectNo: 'CTMS-2026-003', id: 'DEMO-SCOPE-01', type: '访视记录', description: '项目 003 的合成访视记录。', source: 'DEMO-SOURCE-031' },
  { projectNo: 'CTMS-2026-003', id: 'DEMO-SCOPE-03', type: '参与者记录', description: '项目 003 的合成参与者记录。', source: 'DEMO-SOURCE-033' }
]
export function demoGrant(identity, missing = false) {
  if (missing || typeof identity !== 'string') return null
  const matches = demoScopeGrants.filter(g => g.identity === identity)
  return matches.length === 1 ? matches[0] : null
}
export function demoRecordsForGrant(grant) { return grant ? demoScopeRecords.filter(r => r.projectNo === grant.projectNo) : [] }
export function demoScopedRecord(grant, projectNo, recordId) {
  if (!grant || typeof projectNo !== 'string' || typeof recordId !== 'string' || projectNo !== grant.projectNo || !recordId) return null
  const matches = demoRecordsForGrant(grant).filter(r => r.projectNo === projectNo && r.id === recordId)
  return matches.length === 1 ? matches[0] : null
}
