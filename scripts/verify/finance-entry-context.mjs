import assert from 'node:assert/strict'
import { financeEntryContextValid, nextFinanceEntryContext } from '../../src/utils/financeEntryContext.js'
const contracts = [{ id: 1, projectNo: 'A', status: '已生效' }], subjects = [{ code: 'F1', enabled: true }]
const context = { mode: 'expense', projectNo: 'A', role: '财务', contracts: JSON.stringify(contracts), subjects: JSON.stringify(subjects) }
const args = { context, mode: 'expense', allowed: true, projectNo: 'A', role: '财务', payload: { projectNo: 'A' }, contracts, subjects }
assert.equal(financeEntryContextValid(args), true)
assert.equal(financeEntryContextValid({ ...args, projectNo: 'B' }), false)
assert.equal(financeEntryContextValid({ ...args, role: 'PI' }), false)
subjects[0].enabled = false
assert.equal(financeEntryContextValid(args), false)
subjects[0].enabled = true
contracts[0].status = '已驳回'
assert.equal(financeEntryContextValid(args), false)
console.log('Finance entry rejects changed project, role, contracts and subjects')

const opening = { mode: 'expense', allowed: true, projectNo: 'A', role: '财务', contracts, subjects }
const saved = nextFinanceEntryContext(null, opening)
assert.equal(nextFinanceEntryContext(saved, { ...opening, allowed: false, projectNo: '' }), saved)
assert.equal(nextFinanceEntryContext(saved, { ...opening, projectNo: 'B' }), saved)
assert.equal(nextFinanceEntryContext(saved, { ...opening, role: 'CRC' }), saved)
assert.equal(nextFinanceEntryContext(saved, { ...opening, mode: '' }), null)
assert.equal(nextFinanceEntryContext(null, { ...opening, allowed: false }), null)
assert.equal(nextFinanceEntryContext(saved, { ...opening, mode: 'income' }).mode, 'income')
console.log('Finance entry keeps its opening context through temporary scope or role changes')
