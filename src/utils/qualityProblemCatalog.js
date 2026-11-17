/** Apply a shared catalogue update only against the version that was opened. */
export function updateSharedProblemCatalog(current, replacement, snapshot) {
  if (!Array.isArray(current) || !Array.isArray(replacement) || JSON.stringify(current) !== snapshot) return null
  if (new Set(replacement.map(row => row.id)).size !== replacement.length) return null
  return replacement.map(row => ({ ...row }))
}
