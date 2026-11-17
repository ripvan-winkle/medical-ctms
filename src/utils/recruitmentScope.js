/** Standalone candidates have no project; an invalid project route has no scope. */
export function candidateInScope(candidate, projectNo, standalone) {
  if (!candidate) return false
  if (standalone) return candidate.projectNo === ''
  return Boolean(projectNo) && candidate.projectNo === projectNo
}

/** Never substitute another project's criteria when an association is missing. */
export function candidateCriteriaGroup(candidate, groups) {
  if (!candidate?.criteriaGroupId || !Array.isArray(groups)) return null
  return groups.find(group => group.id === candidate.criteriaGroupId && group.projectNo === candidate.projectNo) || null
}

/** A route or action may only target one candidate in its already-scoped queue. */
export function uniqueReviewCandidate(rows, id) {
  if (!Array.isArray(rows) || id == null || Array.isArray(id) || String(id) === '') return null
  const matches = rows.filter(row => row?.candidateNo != null && String(row.candidateNo) === String(id))
  return matches.length === 1 ? matches[0] : null
}
