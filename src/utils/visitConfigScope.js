export const visitConfigScope = (projectNo, version) => ({ projectNo, version })
export const matchesVisitConfigScope = (row, scope) => !!scope?.projectNo && !!scope?.version && row?.projectNo === scope.projectNo && row?.version === scope.version
export const isActiveVisitConfigScope = (scope, projectNo, version, allowed) => !!allowed && !!scope?.projectNo && !!scope?.version && scope.projectNo === projectNo && scope.version === version
export const visitConfigSnapshot = (scope, ...collections) => JSON.stringify(collections.map(rows => rows.filter(row => matchesVisitConfigScope(row, scope))))
export function nextVisitConfigId(rows) {
  let id = Date.now()
  while (rows.some(row => row.id === id)) id++
  return id
}
