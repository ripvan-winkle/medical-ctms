import assert from 'node:assert/strict'
import { financeProgress, financeSubjectStats } from '../../src/utils/financeStatistics.js'
assert.deepEqual(financeProgress(150, 100), { rate: 150, barRate: 100 })
assert.deepEqual(financeProgress(0, 0), { rate: null, barRate: 0 })
const rows = financeSubjectStats([{ name: '检查费', budget: 100 }], [
  { subject: '检查费', amount: 120, status: '已支付' },
  { subject: '检查费', amount: 30, status: '待审批' },
  { subject: '检查费', amount: 50, status: '已驳回' },
  { subject: '无预算', amount: 5, status: '审批通过' }
])
assert.deepEqual(rows[0], { name: '检查费', budget: 100, used: 120, pending: 30, count: 3, remain: -20, rate: 120, barRate: 100 })
assert.equal(rows[1].rate, null)
assert.equal(rows[1].remain, null)
assert.equal(rows[1].budget, null)
assert.equal(financeSubjectStats([{ name: '零预算', budget: 0 }], [{ subject: '零预算', amount: 5, status: '已支付' }])[0].remain, -5)
console.log('Finance statistics exclude rejected expenses and show over-budget and undefined rates')
