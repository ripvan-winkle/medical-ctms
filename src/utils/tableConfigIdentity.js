/** Preserve existing table settings while separating variants of a shared component. */
export function tableConfigIdentity(store, path, stableId, variant, legacyKey, occurrence = 1, legacyOccurrence = occurrence) {
  if (!stableId) return { key: legacyKey, migrated: false }
  const baseKey = `${path}|@${stableId}`
  const scopedKey = variant ? `${baseKey}|variant:${encodeURIComponent(variant)}` : baseKey
  const key = occurrence > 1 ? `${scopedKey}#${occurrence}` : scopedKey
  if (store[key]) return { key, migrated: false }
  const oldKey = legacyOccurrence > 1 ? `${baseKey}#${legacyOccurrence}` : baseKey
  const previous = (variant && store[oldKey]) || store[legacyKey]
  if (!previous) return { key, migrated: false }
  store[key] = JSON.parse(JSON.stringify(previous))
  return { key, migrated: true }
}
