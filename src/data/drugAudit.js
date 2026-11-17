import { createAuditStore } from './auditFactory.js'

/**
 * 药品管理 —— 审计留痕
 *
 * 监管关注点（GCP 2020 试验用药品管理）：
 *  - 药品接收、发放、回收、退回/销毁的**数量与批号**必须账物一致，任一环节差异都是稽查重点
 *  - 温控记录（冷链）异常须留痕并说明处理
 *  - 盲法项目的药品分配与揭盲操作须留痕
 *  - 近效期/过期药品的隔离与处理须可追溯
 */
export const DRUG_AUDIT_ACTIONS = [
  '药品接收',
  '药品发放',
  '药品回收',
  '药品退回',
  '药品销毁',
  '药品隔离',
  '解除隔离',
  '库存盘点',
  '温控记录登记',
  '温控异常处理',
  '药品预警处理',
  '质检报告上传',
  '包装规格备案',
  '设盲包装维护',
  '导出药品台账'
]

const seed = [
  { id: 'DA-20260918-013', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:05', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品发放', target: 'S001-031 / 批次 KX260501',
    detail: '按随机号 R-001-031 发放 1 盒（4 支/盒）；发药人 尤某、核对人 陈某双人签字', ip: '10.20.31.90' },

  { id: 'DA-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:22', operator: '药品管理员-尤某', role: '药品管理员',
    action: '温控记录登记', target: '冷链冰箱 A-01',
    detail: '记录温度 2~8℃（实测 4.2℃），本日 3 次记录均在范围内', ip: '10.20.31.90' },

  { id: 'DA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:40', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品接收', target: '批次 KX260915 / 20 盒',
    detail: '接收申办方发运 20 盒；核对批号、数量、效期与冷链温度记录（2~8℃）均符合', ip: '10.20.31.90' },

  { id: 'DA-20260917-010', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:30', operator: '药品管理员-尤某', role: '药品管理员',
    action: '温控异常处理', target: '冷链冰箱 B-02',
    detail: '温度短时升至 9.1℃（持续 25 分钟），已隔离该批次并报申办方；申办方评估后判定可继续使用', ip: '10.20.31.90' },

  { id: 'DA-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:12', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品隔离', target: '批次 KX260312 / 3 盒',
    detail: '效期不足 90 天，按 SOP 隔离待处理；隔离区标签已更新', ip: '10.20.31.90',
    before: '可发放', after: '已隔离（待处理）' },

  { id: 'DA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:48', operator: '赵某', role: 'CRC',
    action: '药品回收', target: 'S001-024 / 批次 KX260501',
    detail: '试验参与者退出研究，回收剩余 2 盒（含空盒 1 盒）；回收数量与发放记录一致', ip: '10.20.31.55' },

  { id: 'DA-20260916-007', projectNo: 'CTMS-2026-001', time: '2026-09-16 15:20', operator: 'CRA-孙某', role: 'CRA',
    action: '库存盘点', target: 'CT-101实体瘤I期 / 全部批次',
    detail: '监查盘点：账面 118 盒，实盘 118 盒，账物一致；核对发放与回收流水无差异', ip: '10.20.35.12' },

  { id: 'DA-20260916-006', projectNo: 'CTMS-2026-001', time: '2026-09-16 10:35', operator: '药品管理员-尤某', role: '药品管理员',
    action: '质检报告上传', target: '批次 KX260501',
    detail: '上传批次放行检验报告（报告号 QC-260501），结论：符合质量标准', ip: '10.20.31.90' },

  { id: 'DA-20260915-005', projectNo: 'CTMS-2026-003', time: '2026-09-15 14:10', operator: '药品管理员-赵磊', role: '药品管理员',
    action: '药品退回', target: '批次 KX260408 / 5 盒',
    detail: '剩余药品退回申办方；退回数量与台账一致，冷链运输单已附', ip: '10.20.31.92' },

  { id: 'DA-20260915-004', projectNo: 'CTMS-2026-001', time: '2026-09-15 09:30', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品预警处理', target: '批次 KX260312',
    detail: '近效期预警（剩余 82 天），已优先安排发放并在系统标注', ip: '10.20.31.90' },

  { id: 'DA-20260914-003', projectNo: 'CTMS-2026-001', time: '2026-09-14 16:45', operator: 'PM-许某', role: 'PM',
    action: '导出药品台账', target: '药品台账（118 盒 / 6 批次）',
    detail: '导出药品收发存台账，用于月度药物管理合规检查', ip: '10.20.30.21' },

  { id: 'DA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 11:20', operator: '药品管理员-尤某', role: '药品管理员',
    action: '解除隔离', target: '批次 KX260312 / 3 盒',
    detail: '经申办方确认该批次可继续使用，解除隔离并恢复可发放状态', ip: '10.20.31.90',
    before: '已隔离', after: '可发放' },

  { id: 'DA-20260913-001', projectNo: 'CTMS-2026-001', time: '2026-09-13 09:15', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品销毁', target: '批次 KX260108 / 2 盒',
    detail: '过期药品按 SOP 销毁，销毁记录经 PI 与机构药房双签确认', ip: '10.20.31.90',
    before: '在库（2 盒）', after: '已销毁' }
]

export const drugAuditStore = createAuditStore({
  prefix: 'DA',
  actions: DRUG_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 收发回收类：账物一致性是核心
    movement: data.filter(r => /接收|发放|回收|退回|销毁/.test(r.action)).length,
    // 温控与隔离：冷链合规
    coldchain: data.filter(r => /温控|隔离/.test(r.action)).length,
    exportCount: data.filter(r => /导出/.test(r.action)).length
  })
})

export const logDrugAudit = drugAuditStore.log
