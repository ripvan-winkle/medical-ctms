import { ref } from 'vue'

// Legacy demo rows have no reliable project attribution.
export const startupContracts = ref([
  { id: 1, contractNo: 'CTR-2026-001', name: 'CT-101临床试验合同', type: '主合同', amount: '¥ 5,200,000', signDate: '2026-07-01', endDate: '2027-07-01', status: '生效中', counterparty: '华创医药', legal: '已通过', finance: '已通过', budget: '¥ 5,200,000' },
  { id: 2, contractNo: 'CRO-2026-001', name: 'CT-101 CRO服务合同', type: 'CRO服务', amount: '¥ 1,800,000', signDate: '2026-07-10', endDate: '2027-07-10', status: '生效中', counterparty: '远**临床研究', legal: '已通过', finance: '已通过', budget: '¥ 1,800,000' },
  { id: 3, contractNo: 'LAB-2026-001', name: '中心实验室服务协议', type: '服务合同', amount: '¥ 320,000', signDate: '2026-07-20', endDate: '2027-01-20', status: '待签署', counterparty: '康源医学检验', legal: '已通过', finance: '审批中', budget: '¥ 320,000' },
  { id: 4, contractNo: 'STAT-2026-001', name: '统计分析服务协议', type: '服务合同', amount: '¥ 280,000', signDate: '2026-08-01', endDate: '2027-02-01', status: '已归档', counterparty: '统计师团队', legal: '已通过', finance: '已通过', budget: '¥ 280,000' }
])

export function startupContractsForProject(projectNo) {
  return projectNo ? startupContracts.value.filter(row => row.projectNo === projectNo) : []
}

export function addStartupContract(projectNo, payload) {
  const contractNo = String(payload?.contractNo || '').trim()
  if (!projectNo || !contractNo) return { error: '当前项目或合同编号无法确认' }
  if (startupContractsForProject(projectNo).some(row => row.contractNo === contractNo)) return { error: '合同编号已存在' }
  const amount = Number(payload.amount)
  if (!Number.isFinite(amount) || amount < 0) return { error: '请输入有效合同金额' }
  if (payload.signDate && payload.endDate && payload.endDate < payload.signDate) return { error: '合同到期日期不能早于签订日期' }
  let id = Date.now()
  while (startupContracts.value.some(row => row.id === id)) id++
  const formatted = '¥ ' + amount.toLocaleString('zh-CN')
  const row = { id, projectNo, contractNo, name: payload.name, type: payload.type, amount: formatted, signDate: payload.signDate || '', endDate: payload.endDate || '', status: '待生效', counterparty: payload.counterparty, legal: '审核中', finance: '审核中', budget: formatted, remark: payload.remark || '' }
  startupContracts.value.push(row)
  return { row }
}
