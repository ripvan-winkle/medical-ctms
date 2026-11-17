import assert from 'node:assert/strict'
import { resolveProjectContracts, resolveProjectContract } from '../../src/data/financeOverviewDrilldown.js'
import { financeSessionProjects, financeSessionContracts, financeSessionIncomes, financeSessionExpenses, financeProjectSummary } from '../../src/data/financeSessionStore.js'
const projects = financeSessionProjects.value, contracts = financeSessionContracts.value
for (const id of ['CTMS-2026-001', 'CTMS-2026-003']) {
  const result = resolveProjectContracts(id, projects, contracts)
  assert.equal(result.error, '')
  assert.equal(result.contracts.filter(c => c.status === '已生效').reduce((sum, c) => sum + c.amount, 0), financeProjectSummary(id, contracts, financeSessionIncomes.value, financeSessionExpenses.value).contractAmount)
}
assert.match(resolveProjectContract('CTMS-2026-003', 101, projects, contracts).error, /不属于/)
assert.match(resolveProjectContracts('CTMS-2026-001', projects, [...contracts, {...contracts[0], projectNo: 'CTMS-2026-003'}]).error, /重复/)
assert.match(resolveProjectContracts('missing', projects, contracts).error, /不存在/)
console.log('Finance drilldown keeps contract identities and totals project-scoped')
