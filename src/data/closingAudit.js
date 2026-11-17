import { createAuditStore } from './auditFactory.js'

/**
 * 结项管理 —— 审计留痕
 *
 * 监管关注点：
 *  - 关中心前的**遗留问题清理**（未关闭质疑、方案偏离、SAE 随访、药品回收）
 *    必须逐项确认，是关中心放行的前置条件
 *  - 研究者文件夹与试验参与者文件的完整性核对
 *  - 数据锁库、揭盲、归档等不可逆操作须留痕
 */
export const CLOSING_AUDIT_ACTIONS = [
  '关中心检查表提交',
  '遗留问题清理确认',
  '研究者文件夹核对',
  '试验参与者文件核对',
  '药品回收确认',
  '数据锁库',
  '揭盲操作',
  '关中心申请提交',
  '关中心审批',
  '归档资料移交',
  '归档完成登记',
  '导出结项清单'
]

const seed = [
  { id: 'CA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:30', operator: 'CRA-孙某', role: 'CRA',
    action: '遗留问题清理确认', target: 'CT-101实体瘤I期 / 遗留问题清单',
    detail: '确认 12 项遗留问题中 9 项已闭环；剩余 3 项（2 项未关闭质疑、1 项 SAE 随访）已列明责任人与期限', ip: '10.20.35.12' },

  { id: 'CA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:15', operator: '药品管理员-尤某', role: '药品管理员',
    action: '药品回收确认', target: 'CT-101实体瘤I期 / 全部批次',
    detail: '核对全部批次收发存：账面与实盘一致，剩余药品已完成退回并附冷链运输单', ip: '10.20.31.90' },

  { id: 'CA-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:20', operator: 'CRC-陈某', role: 'CRC',
    action: '试验参与者文件核对', target: 'CT-101实体瘤I期 / 32 例试验参与者文件',
    detail: '逐例核对知情同意、原始病历、CRF 与检验报告；32 例中 30 例完整，2 例缺检验报告已补传', ip: '10.20.31.62' },

  { id: 'CA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 14:05', operator: 'CRA-孙某', role: 'CRA',
    action: '研究者文件夹核对', target: 'CT-101实体瘤I期 / ISF',
    detail: '核对 ISF 目录 42 项：方案及修订版、伦理批件、授权表、药品记录、监查记录均齐全且版本正确', ip: '10.20.35.12' },

  { id: 'CA-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 09:40', operator: 'CRA-孙某', role: 'CRA',
    action: '关中心检查表提交', target: 'CT-101实体瘤I期 / 医药**附属医院',
    detail: '按关中心检查表逐项核查完成并提交，共 28 项全部符合；附监查确认记录', ip: '10.20.35.12' },

  { id: 'CA-20260916-006', projectNo: 'CTMS-2026-001', time: '2026-09-16 15:30', operator: '数据管理员-卫某', role: '数据管理员',
    action: '数据锁库', target: 'CT-101实体瘤I期 / EDC 数据库',
    detail: '所有质疑已关闭、数据清理完成，执行数据库锁定；锁库后任何修改须走解锁流程', ip: '10.20.33.28',
    before: '数据库可修改', after: '数据库已锁定' },

  { id: 'CA-20260916-005', projectNo: 'CTMS-2026-001', time: '2026-09-16 11:20', operator: 'PI-沈某', role: 'PI',
    action: '揭盲操作', target: 'CT-101实体瘤I期 / 双盲',
    detail: '研究结束后按方案执行整体揭盲；经申办方与 PI 双签授权，揭盲记录已归档', ip: '10.20.30.15',
    before: '双盲（未揭盲）', after: '整体揭盲完成' },

  { id: 'CA-20260915-004', projectNo: 'CTMS-2026-003', time: '2026-09-15 16:45', operator: 'PM-许某', role: 'PM',
    action: '关中心申请提交', target: 'CT-102 / 华**临床中心',
    detail: '提交关中心申请：遗留问题已清零、药品回收完成、文件齐全', ip: '10.20.30.21' },

  { id: 'CA-20260915-003', projectNo: 'CTMS-2026-003', time: '2026-09-15 14:30', operator: '业务管理员', role: '业务管理员',
    action: '关中心审批', target: 'CT-102 / 华**临床中心',
    detail: '审批通过关中心申请；确认遗留问题清零且归档资料完整', ip: '10.20.30.9' },

  { id: 'CA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 15:10', operator: 'CRC-陈某', role: 'CRC',
    action: '归档资料移交', target: 'CT-101实体瘤I期 / 机构档案室',
    detail: '向机构档案室移交纸质资料 6 箱（试验参与者文件、ISF、药品记录、监查记录），附移交清单', ip: '10.20.31.62' },

  { id: 'CA-20260913-001', projectNo: 'CTMS-2026-001', time: '2026-09-13 10:05', operator: 'PM-许某', role: 'PM',
    action: '导出结项清单', target: '结项清单（32 例 / 6 批次 / 12 项遗留问题）',
    detail: '导出结项清单，用于与申办方核对结项状态', ip: '10.20.30.21' }
]

export const closingAuditStore = createAuditStore({
  prefix: 'CA',
  actions: CLOSING_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 遗留问题清理是关中心放行的前置条件
    cleanup: data.filter(r => /遗留问题|文件核对|药品回收/.test(r.action)).length,
    // 不可逆操作：锁库 / 揭盲 / 归档
    irreversible: data.filter(r => /锁库|揭盲|归档/.test(r.action)).length,
    exportCount: data.filter(r => /导出/.test(r.action)).length
  })
})

export const logClosingAudit = closingAuditStore.log
