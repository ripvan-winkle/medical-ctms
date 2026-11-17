import { createAuditStore } from './auditFactory.js'

/**
 * 启动管理 —— 审计留痕
 *
 * 监管关注点：
 *  - **伦理批件与机构批件的有效期**是启动的前置条件，过期后继续入组属重大合规问题
 *  - 遗传办审批（HGRAC）涉及人类遗传资源，审批未通过不得开展相关活动
 *  - 研究团队授权表、方案版本与合同预算的变更须留痕
 */
export const STARTUP_AUDIT_ACTIONS = [
  '项目档案建立',
  '方案版本发布',
  '研究团队授权',
  '项目人员变更',
  '中心启动确认',
  '机构审查提交',
  '机构批件登记',
  '伦理审查提交',
  '伦理批件登记',
  '批件有效期预警',
  '遗传办审批提交',
  '遗传办批件登记',
  '合同预算登记',
  '启动前准备确认',
  '导出启动清单'
]

const seed = [
  { id: 'TA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:15', operator: '业务管理员', role: '业务管理员',
    action: '批件有效期预警', target: 'CT-101实体瘤I期 / 伦理批件 EC-2025-118',
    detail: '伦理批件将于 2026-10-15 到期（剩余 27 天），已提醒 PI 与机构提交年度审查材料', ip: '10.20.30.9' },

  { id: 'TA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:05', operator: 'CRC-陈某', role: 'CRC',
    action: '启动前准备确认', target: 'CT-101实体瘤I期 / 医药**附属医院',
    detail: '确认启动前清单 18 项：批件有效、药品到位、人员授权、设备校准均符合', ip: '10.20.31.62' },

  { id: 'TA-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:40', operator: 'PI-沈某', role: 'PI',
    action: '研究团队授权', target: 'CT-101实体瘤I期 / 授权表 V3',
    detail: '新增授权 CRC 陈某（试验参与者管理、药品发放）；授权表 V3 已签署并归档', ip: '10.20.30.15',
    before: '授权表 V2（不含 陈某）', after: '授权表 V3（新增 CRC 陈某）' },

  { id: 'TA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:20', operator: '业务管理员', role: '业务管理员',
    action: '方案版本发布', target: 'CT-101实体瘤I期 / V2.0',
    detail: '发布方案 V2.0（来源 V1.0）：调整治疗期与安全随访时间窗；同步更新访视计划与质控模板', ip: '10.20.30.9',
    before: '方案 V1.0', after: '方案 V2.0' },

  { id: 'TA-20260916-007', projectNo: 'CTMS-2026-001', time: '2026-09-16 16:10', operator: '业务管理员', role: '业务管理员',
    action: '伦理批件登记', target: 'CT-101实体瘤I期 / EC-2025-118',
    detail: '登记伦理批件：批准方案 V2.0，有效期至 2026-10-15；批件扫描件已归档', ip: '10.20.30.9' },

  { id: 'TA-20260916-006', projectNo: 'CTMS-2026-001', time: '2026-09-16 14:35', operator: '业务管理员', role: '业务管理员',
    action: '机构批件登记', target: 'CT-101实体瘤I期 / IRB-2026-0231',
    detail: '登记机构批件：同意开展，有效期至 2027-09-15', ip: '10.20.30.9' },

  { id: 'TA-20260915-005', projectNo: 'CTMS-2026-003', time: '2026-09-15 15:05', operator: 'PM-许某', role: 'PM',
    action: '遗传办审批提交', target: 'CT-102 / HGRAC-2026-0098',
    detail: '提交人类遗传资源审批申请；涉及试验参与者生物样本采集与检测', ip: '10.20.30.21' },

  { id: 'TA-20260915-004', projectNo: 'CTMS-2026-003', time: '2026-09-15 10:20', operator: '业务管理员', role: '业务管理员',
    action: '遗传办批件登记', target: 'CT-102 / HGRAC-2026-0098',
    detail: '登记遗传办批件：批准生物样本采集与检测，有效期至 2028-09-14', ip: '10.20.30.9' },

  { id: 'TA-20260914-003', projectNo: 'CTMS-2026-001', time: '2026-09-14 16:30', operator: '财务人员', role: '财务人员',
    action: '合同预算登记', target: 'CT-101实体瘤I期 / 主合同 + 中心预算',
    detail: '登记主合同金额与 3 个中心的分中心预算；付款节点按入组里程碑设置', ip: '10.20.30.30' },

  { id: 'TA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 11:05', operator: 'CRA-孙某', role: 'CRA',
    action: '中心启动确认', target: 'CT-101实体瘤I期 / 华**临床中心',
    detail: '确认中心启动完成：启动会已召开、人员培训完成、物资到位', ip: '10.20.35.12' },

  { id: 'TA-20260913-001', projectNo: 'CTMS-2026-001', time: '2026-09-13 09:30', operator: 'PM-许某', role: 'PM',
    action: '项目档案建立', target: 'CT-101实体瘤I期',
    detail: '建立项目档案：项目编号 CTMS-2026-001，申办方正**新药，计划入组 60 例 / 3 个中心', ip: '10.20.30.21' }
]

export const startupAuditStore = createAuditStore({
  prefix: 'TA',
  actions: STARTUP_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 批件类：启动合规的前置条件
    approvals: data.filter(r => /批件|审查|遗传办/.test(r.action)).length,
    // 有效期预警：过期后继续入组属重大合规问题
    warnings: data.filter(r => /预警/.test(r.action)).length,
    exportCount: data.filter(r => /导出/.test(r.action)).length
  })
})

export const logStartupAudit = startupAuditStore.log
