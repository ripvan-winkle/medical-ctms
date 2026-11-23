import { closingDrugEvidence } from './closingDrugReconciliation.js'
import { executionDate, executionIdentity as x } from '../utils/interviewExecutionRoutes.js'

export const demoConsent = Object.freeze({ record: 'DEMO-ICF-001', version: 'V2.0', effective: '2026-06-12', date: executionDate.execution })
export const demoVisit = Object.freeze({ id: x.visit, plan: executionDate.execution, from: '2026-11-22', to: '2026-11-24' })
export const demoCriteria = [
  { id: 'P1', label: '核对合成组织病理支持实体瘤', source: 'TUM-SYN-001-R1' },
  { id: 'P2', label: '核对方案演示分层为 L1', source: 'TUM-SYN-001-R2' }
]
export const demoDispense = Object.freeze({
  id: x.dispense, centerId: x.centerId, projectNo: x.projectNo, participant: x.participant, visit: x.visit, batch: x.batch, unit: x.unit, quantity: 2, date: executionDate.execution
})
export const demoRecovery = Object.freeze({
  id: x.recovery, centerId: x.centerId, projectNo: x.projectNo, dispense: x.dispense, participant: x.participant, visit: x.visit, batch: x.batch, unit: x.unit, quantity: 1, date: executionDate.execution
})

export function closingDayFixtures() {
  const drugs = closingDrugEvidence.filter(record => record.projectNo === x.projectNo).map(row => {
    if (row.batch !== x.batch) return { ...row, centerId: x.centerId, sources: { ...row.sources } }
    // The later center snapshot includes reconciled movements and physical counts.
    return { ...row, centerId: x.centerId, recovered: 1, participantUsed: 1, returned: 9, stock: 0, counted: true,
      sources: { ...row.sources, counted: 'DEMO-COUNT-02' } }
  })
  return {
    projectNo: x.projectNo, centerId: x.centerId, participantDenominator: 3, drugDenominator: 2,
    participants: [
      { id: x.participant, screening: x.screening, centerId: x.centerId, status: '已结束', source: 'DEMO-END-001' },
      { id: 'DEMO-SUB-M3-02', screening: 'DEMO-SCR-002', centerId: x.centerId, status: '已结束', source: 'DEMO-END-002' },
      { id: 'DEMO-SUB-M3-03', screening: 'DEMO-SCR-003', centerId: x.centerId, status: '已退出', source: 'DEMO-END-003' }
    ],
    drugs,
    issues: [{ id: 'DEMO-ISSUE-001', status: '已关闭', source: 'DEMO-ISSUE-001-R1' }],
    report: { id: 'DEMO-DOC-002', status: '已签署' },
    finance: { id: 'DEMO-FIN-M3-01', balance: 0, status: '已结算' },
    documents: { id: x.archive, required: 2, records: ['DEMO-DOC-001', 'DEMO-DOC-002'] }
  }
}
