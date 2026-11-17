import assert from 'node:assert/strict'
import { financeSessionExpenses, financeSessionContracts, financeSessionIncomes, financeProjectSummary } from '../../src/data/financeSessionStore.js'

const row = financeSessionExpenses.value.find(item => item.projectNo === 'CTMS-2026-001' && item.status === '待审批')
assert.ok(row)
const before = financeProjectSummary(row.projectNo, financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value)
const other = financeProjectSummary('CTMS-2026-003', financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value)
row.status = '审批通过'
const after = financeProjectSummary(row.projectNo, financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value)
assert.equal(after.expense, before.expense + Number(row.amount))
assert.equal(after.balance, before.balance - Number(row.amount))
assert.deepEqual(financeProjectSummary('CTMS-2026-003', financeSessionContracts.value, financeSessionIncomes.value, financeSessionExpenses.value), other)
assert.equal((await import('../../src/data/financeSessionStore.js')).financeSessionExpenses.value.find(item => item.id === row.id).status, '审批通过')
console.log('Finance session changes are shared and summaries stay project-scoped')
