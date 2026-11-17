import { createAuditStore } from './auditFactory.js'

/**
 * 财务管理 —— 审计留痕
 *
 * 监管关注点：
 *  - 合同金额、付款节点与发票的**一致性与审批链**须可追溯（财务合规）
 *  - 经费收支流水的凭证/报销单必须与流水一一对应
 *  - 合同变更（金额、期限、范围）须记录变更前后值
 */
export const FINANCE_AUDIT_ACTIONS = [
  '合同登记',
  '合同变更',
  '合同审批',
  '合同归档',
  '预算登记',
  '经费科目维护',
  '经费入账登记',
  '经费支出登记',
  '付款申请提交',
  '付款审批',
  '付款执行',
  '发票登记',
  '凭证上传',
  '报销单导出',
  '导出财务报表'
]

const seed = [
  { id: 'FA-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:40', operator: '财务人员-吕某', role: '财务人员',
    action: '付款审批', target: '第三期款 / KX301-2026-P03',
    detail: '审批通过第三期款付款申请（依据入组过半里程碑达成）；金额与合同节点一致', ip: '10.20.30.30' },

  { id: 'FA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:25', operator: 'PM-许某', role: 'PM',
    action: '付款申请提交', target: '第三期款 / KX301-2026-P03',
    detail: '提交第三期款付款申请：附入组进度报告与里程碑确认单', ip: '10.20.30.21' },

  { id: 'FA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:50', operator: '财务人员-吕某', role: '财务人员',
    action: '经费支出登记', target: 'OUT-20260918-01 / 检查费',
    detail: '登记中心检查费支出 12,800 元；凭证已上传（发票号 20260918-0031）', ip: '10.20.30.30' },

  { id: 'FA-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:15', operator: '财务人员-吕某', role: '财务人员',
    action: '合同变更', target: 'CT-101 主合同 / V2',
    detail: '合同金额由 480 万变更为 520 万（新增 1 个中心，依据补充协议）；变更前后值已留存', ip: '10.20.30.30',
    before: '合同金额 480 万', after: '合同金额 520 万（新增 1 中心）' },

  { id: 'FA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 14:30', operator: '财务人员-吕某', role: '财务人员',
    action: '发票登记', target: 'INV-20260917-012 / 第二期款',
    detail: '登记第二期款发票 1,300,000 元；已核验发票信息与合同一致', ip: '10.20.30.30' },

  { id: 'FA-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:05', operator: '财务人员-吕某', role: '财务人员',
    action: '付款执行', target: '第二期款 / KX301-2026-P02',
    detail: '执行付款 1,300,000 元至中心账户；银行回单已归档', ip: '10.20.30.30' },

  { id: 'FA-20260916-006', projectNo: 'CTMS-2026-001', time: '2026-09-16 15:20', operator: '财务人员-吕某', role: '财务人员',
    action: '经费入账登记', target: 'IN-20260916-01 / 第二期款',
    detail: '登记第二期款入账 1,300,000 元；与合同付款节点核对一致', ip: '10.20.30.30' },

  { id: 'FA-20260916-005', projectNo: 'CTMS-2026-003', time: '2026-09-16 10:40', operator: '财务人员-吕某', role: '财务人员',
    action: '预算登记', target: 'CT-102 / 中心预算',
    detail: '登记 2 个中心的分中心预算，合计 180 万元；按入组里程碑设置付款节点', ip: '10.20.30.30' },

  { id: 'FA-20260915-004', projectNo: 'CTMS-2026-001', time: '2026-09-15 16:50', operator: '业务管理员', role: '业务管理员',
    action: '合同审批', target: 'CT-101 主合同 / V2',
    detail: '审批通过合同变更（金额调整至 520 万）；确认补充协议已签署', ip: '10.20.30.9',
    before: '合同金额 480 万', after: '合同金额 520 万' },

  { id: 'FA-20260915-003', projectNo: 'CTMS-2026-001', time: '2026-09-15 14:10', operator: 'PM-许某', role: 'PM',
    action: '合同登记', target: 'CT-101实体瘤I期 / 主合同',
    detail: '登记主合同：申办方正**新药，合同金额 480 万，含 3 个中心', ip: '10.20.30.21' },

  { id: 'FA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 15:30', operator: 'CRA-孙某', role: 'CRA',
    action: '报销单导出', target: 'S001-021 / 交通费报销单',
    detail: '导出试验参与者交通费报销单，用于中心报销流程', ip: '10.20.35.12' },

  { id: 'FA-20260913-001', projectNo: 'CTMS-2026-001', time: '2026-09-13 09:40', operator: '财务人员-吕某', role: '财务人员',
    action: '导出财务报表', target: '经费收支报表（2026-09）',
    detail: '导出 9 月经费收支报表，用于月度财务对账', ip: '10.20.30.30' }
]

export const financeAuditStore = createAuditStore({
  prefix: 'FA',
  actions: FINANCE_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 合同变更：需记录前后值
    contractChanged: data.filter(r => /合同变更|合同审批/.test(r.action)).length,
    // 付款与入账
    payment: data.filter(r => /付款|入账/.test(r.action)).length,
    exportCount: data.filter(r => /导出/.test(r.action)).length
  })
})

export const logFinanceAudit = financeAuditStore.log
