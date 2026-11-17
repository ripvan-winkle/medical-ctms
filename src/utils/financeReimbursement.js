export function canDownloadReimbursement({ row, expenses, projectNo, allowed }) {
  return Boolean(allowed && row && projectNo && row.projectNo === projectNo && Array.isArray(expenses) &&
    expenses.includes(row) && expenses.filter(item => String(item.id) === String(row.id)).length === 1 &&
    ['审批通过', '已支付'].includes(row.status) && String(row.reimbursementNo || '').trim())
}
