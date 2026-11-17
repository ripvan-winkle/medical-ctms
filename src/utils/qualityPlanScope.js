/** Replace only one project's plans after checking that its original snapshot is current. */
export function replaceProjectPlans(all, projectNo, replacement, snapshot) {
  if (!projectNo || !Array.isArray(replacement) || replacement.some(row => row.projectNo !== projectNo)) return null
  const current = all.filter(row => row.projectNo === projectNo)
  if (JSON.stringify(current) !== snapshot) return null
  return [...all.filter(row => row.projectNo !== projectNo), ...replacement.map(row => ({ ...row }))]
}
