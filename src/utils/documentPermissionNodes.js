/** Exclude ambiguous IDs and their descendants from permission configuration. */
export function documentPermissionNodeIndex(library) {
  const rows = [], counts = new Map()
  const walk = (nodes, parentId, names, projectNo, ancestors) => {
    for (const node of nodes || []) {
      const project = node.projectNo || projectNo
      const path = [...names, node.name]
      const id = String(node.id || '')
      if (!id) continue
      counts.set(id, (counts.get(id) || 0) + 1)
      rows.push({ id, name: node.name, nodeType: node.nodeType, category: node.category, projectNo: project, parentId, path: path.join(' / '), ancestors })
      walk(node.children, id, path, project, [...ancestors, id])
    }
  }
  walk(library, '', [], '', [])
  const result = Object.create(null)
  for (const { ancestors, ...row } of rows) if (counts.get(row.id) === 1 && ancestors.every(id => counts.get(id) === 1)) result[row.id] = row
  return result
}
