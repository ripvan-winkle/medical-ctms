// Resolve only unambiguous session records within the selected project.
export function resolveProjectContracts(projectNo, projects, contracts) {
  const matches = projects.filter(p => p.projectNo === projectNo)
  if (matches.length !== 1) return { error: '项目不存在或项目编号重复，无法查看合同。', project: null, contracts: [] }
  const rows = contracts.filter(c => c.projectNo === projectNo)
  const ids = new Set()
  for (const row of rows) {
    const id = String(row.id ?? '')
    if (!id || ids.has(id) || contracts.filter(c => String(c.id ?? '') === id).length !== 1) return { error: '合同标识缺失或重复，无法安全定位合同。', project: matches[0], contracts: [] }
    ids.add(id)
  }
  return { error: '', project: matches[0], contracts: rows }
}
export function resolveProjectContract(projectNo, id, projects, contracts) {
  const result = resolveProjectContracts(projectNo, projects, contracts)
  if (result.error) return { ...result, contract: null }
  const found = result.contracts.filter(c => String(c.id) === String(id))
  return found.length === 1 ? { ...result, contract: found[0] } : { ...result, error: '合同不存在或不属于当前项目。', contract: null }
}
