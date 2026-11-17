import { ref, reactive } from 'vue'

// Existing demonstration documents lack trustworthy project attribution.
export const startupProtocolDocuments = ref([
  { id: 1, name: '临床试验方案_V3.2.pdf', no: 'PRO-2026-001', version: 'V3.2', size: '4.8 MB', owner: '赵某', updated: '2026-08-28 14:33', status: '生效', stage: '申办方已确认' },
  { id: 2, name: '研究者手册_IB_V5.0.pdf', no: 'PRO-2026-002', version: 'V5.0', size: '8.2 MB', owner: '褚某', updated: '2026-08-20 09:16', status: '生效', stage: '申办方已确认' },
  { id: 3, name: '病例报告表_CRF_V2.1.pdf', no: 'PRO-2026-003', version: 'V2.1', size: '2.1 MB', owner: '郑某', updated: '2026-08-15 10:20', status: '待审核', stage: '项目组内部审核中' },
  { id: 4, name: '知情同意书_ICF_V3.0.pdf', no: 'PRO-2026-004', version: 'V3.0', size: '1.2 MB', owner: '赵某', updated: '2026-08-10 16:00', status: '生效', stage: '申办方已确认' },
  { id: 5, name: '随机化方案_V1.0.pdf', no: 'PRO-2026-005', version: 'V1.0', size: '980 KB', owner: '系统管理员', updated: '2026-07-20 09:00', status: '生效', stage: '申办方已确认' },
  { id: 6, name: '统计分析计划_SAP_V2.0.pdf', no: 'PRO-2026-006', version: 'V2.0', size: '1.5 MB', owner: '统计师', updated: '2026-07-15 14:30', status: '待审核', stage: '统计审核中' }
])

export const startupProtocolChanges = reactive(new Map())
