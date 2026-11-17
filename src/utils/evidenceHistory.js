// Compare parsed router locations so query key order does not create duplicate history.
export function sameEvidenceLocation(router, previous, destination) {
  if (typeof previous !== 'string' || !previous.startsWith('/')) return false
  try {
    const a = router.resolve(previous)
    // Reparse the generated URL so query values have Vue Router's URL types.
    const b = router.resolve(router.resolve(destination).fullPath)
    if (a.path !== b.path || a.hash !== b.hash) return false
    const aKeys = Object.keys(a.query).sort(), bKeys = Object.keys(b.query).sort()
    if (aKeys.length !== bKeys.length || aKeys.some((key, i) => key !== bKeys[i])) return false
    return aKeys.every(key => {
      const left = a.query[key], right = b.query[key]
      if (Array.isArray(left) || Array.isArray(right)) {
        return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, i) => value === right[i])
      }
      return left === right
    })
  } catch { return false }
}
