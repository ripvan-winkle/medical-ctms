import assert from 'node:assert/strict'
import { canDownloadReimbursement } from '../../src/utils/financeReimbursement.js'
import { csvText } from '../../src/utils/csvExport.js'

const row = { id: 1, projectNo: 'P1', status: '审批通过', reimbursementNo: 'BX-1' }
const state = { row, expenses: [row], projectNo: 'P1', allowed: true }
assert.equal(canDownloadReimbursement(state), true)
for (const change of [{ allowed: false }, { projectNo: 'P2' }, { expenses: [] }, { expenses: [row, { ...row }] }, { row: { ...row } }]) {
  assert.equal(canDownloadReimbursement({ ...state, ...change }), false)
}
assert.equal(canDownloadReimbursement({ ...state, row: Object.assign(row, { status: '待审批' }) }), false)
assert.equal(canDownloadReimbursement({ ...state, row: Object.assign(row, { status: '已支付', reimbursementNo: '' }) }), false)
assert.equal(csvText(['收款方', '甲,乙'], [['审批意见', '=公式']]), '\ufeff"收款方","甲,乙"\r\n"审批意见","\'=公式"')
console.log('Reimbursement requires a scoped approved record and CSV preserves field boundaries')
