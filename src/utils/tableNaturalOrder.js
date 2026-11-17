/** Preserve the template order when one DOM table is reused for several variants. */
export function createTableNaturalOrderCache() {
  const byKey = new Map()
  const byTable = new WeakMap()
  return (table, key, order, capture) => {
    const signature = JSON.stringify([...order].sort())
    let templates = byTable.get(table)
    if (!templates) { templates = new Map(); byTable.set(table, templates) }
    const existing = byKey.get(key)
    if (existing && JSON.stringify([...existing.order].sort()) === signature) {
      if (!templates.has(signature)) templates.set(signature, existing)
      return existing
    }
    const info = templates.get(signature) || capture()
    byKey.set(key, info)
    templates.set(signature, info)
    return info
  }
}
