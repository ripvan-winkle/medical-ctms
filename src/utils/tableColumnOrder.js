// Reconcile saved keys with the current columns, ignoring removed and duplicate keys.
export function effectiveColumnOrder(natural, stored) {
  if (!Array.isArray(stored) || !stored.length) return [...natural]
  const valid = new Set(natural)
  const kept = [...new Set(stored.filter(key => valid.has(key)))]
  const missing = natural.filter(key => !kept.includes(key))
  const result = [...kept]
  for (const key of missing) {
    let anchor = -1
    for (let i = natural.indexOf(key) - 1; i >= 0; i--) {
      const position = result.indexOf(natural[i])
      if (position >= 0) { anchor = position; break }
    }
    result.splice(anchor + 1, 0, key)
  }
  return result
}
