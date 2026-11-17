import { ref } from 'vue'
import { financeContractRows, financeExpenseRows, financeIncomeRows, financeProjectRows, financeSubjectRows } from './financeManagement.js'

// Shared only for this browser session; a full refresh restores the mock seed data.
export const financeSessionProjects = ref(financeProjectRows.map(row => ({ ...row })))
export const financeSessionSubjects = ref(financeSubjectRows.map(row => ({ ...row })))
export const financeSessionContracts = ref(financeContractRows.map(row => ({ ...row })))
export const financeSessionIncomes = ref(financeIncomeRows.map(row => ({ ...row })))
export const financeSessionExpenses = ref(financeExpenseRows.map(row => ({ ...row })))

export function financeProjectSummary(projectNo, contracts, incomes, expenses) {
  const contractAmount = contracts.filter(row => row.projectNo === projectNo && row.status === '已生效').reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const received = incomes.filter(row => row.projectNo === projectNo).reduce((sum, row) => sum + Number(row.amount || 0), 0)
  const expense = expenses.filter(row => row.projectNo === projectNo && ['审批通过', '已支付'].includes(row.status)).reduce((sum, row) => sum + Number(row.amount || 0), 0)
  return { contractAmount, received, expense, balance: received - expense }
}
