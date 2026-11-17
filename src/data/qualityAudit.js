import { createAuditStore } from './auditFactory.js'

/**
 * 质控管理 —— 审计留痕
 *
 * 监管关注点：
 *  - 质控结论（无问题关闭 / 登记问题）直接决定项目风险评级，须可追溯
 *  - 问题等级判定与整改关闭是稽查重点
 *  - SOP 模板变更会影响后续任务的核查口径，须留痕
 */
export const QUALITY_AUDIT_ACTIONS = [
  '质控任务新建',
  '质控任务修改',
  '开始质控核查',
  '保存 SOP Checklist',
  '登记质控问题',
  '整改回复',
  '复核关闭问题',
  '无问题完成',
  '生成质控报告',
  '导出质控报告',
  '质控计划变更',
  '问题目录变更',
  '质控分析导出'
]

const seed = [
  { id: 'QA-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:20', operator: '质控管理员-周某', role: 'QC',
    action: '复核关闭问题', target: 'QC-260901-06 / 首例筛选日志',
    detail: '复核整改材料后确认问题已闭环，关闭问题并生成质控报告 QC-260901-06_质控报告.pdf', ip: '10.20.32.41' },

  { id: 'QA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:35', operator: '赵某', role: 'CRC',
    action: '整改回复', target: 'QC-260901-06 / 首例筛选日志',
    detail: '补全首例筛选日志备注字段，附筛选期日志自查记录', ip: '10.20.31.55',
    before: '首例筛选日志备注：空', after: '已补全备注 + 自查记录' },

  { id: 'QA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:48', operator: '质控管理员-周某', role: 'QC',
    action: '登记质控问题', target: 'QC-260901-06 / 首例筛选日志',
    detail: '登记「一般」等级问题：首例筛选日志中备注字段填写不完整，已发出整改通知，责任人 赵某', ip: '10.20.32.41' },

  { id: 'QA-20260918-009', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:15', operator: '质控管理员-周某', role: 'QC',
    action: '保存 SOP Checklist', target: 'QC-260901-06 / SOP-QC-002',
    detail: '按 SOP-QC-002 首例入组专项质控检查表记录 5 项：符合 4 项、不符合 1 项', ip: '10.20.32.41' },

  { id: 'QA-20260917-008', projectNo: 'CTMS-2026-003', time: '2026-09-17 16:40', operator: '质控管理员-王某', role: 'QC',
    action: '无问题完成', target: 'QC-260902-07 / 常规检查',
    detail: '核查未发现问题，关闭任务并自动生成质控报告', ip: '10.20.32.44' },

  { id: 'QA-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:22', operator: 'PM-许某', role: 'PM',
    action: '质控分析导出', target: '质控分析（各类型完成率与质控管理员工作量）',
    detail: '导出质控分析报表，用于月度项目质量回顾会', ip: '10.20.30.21' },

  { id: 'QA-20260917-006', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:05', operator: '质控管理员-周某', role: 'QC',
    action: '开始质控核查', target: 'QC-260903-01 / 入组过半',
    detail: '任务状态由「待执行」置为「进行中」，开始执行阶段质控核查', ip: '10.20.32.41' },

  { id: 'QA-20260916-005', projectNo: 'CTMS-2026-001', time: '2026-09-16 14:30', operator: '系统管理员', role: '系统管理员',
    action: '问题目录变更', target: '质控问题目录',
    detail: '新增问题条目 QC-IP-005「药品账物不一致」（重大），统一账物差异的分级口径', ip: '10.20.30.9',
    before: '问题目录 4 项', after: '问题目录 5 项（新增 QC-IP-005）' },

  { id: 'QA-20260916-004', projectNo: 'CTMS-2026-001', time: '2026-09-16 10:12', operator: '系统管理员', role: '系统管理员',
    action: '质控计划变更', target: 'QCP-2607-002 / 例行质控',
    detail: '例行质控频次由「每季度」调整为「每月」，依据项目质量风险评级上调', ip: '10.20.30.9',
    before: '每季度', after: '每月' },

  { id: 'QA-20260915-003', projectNo: 'CTMS-2026-003', time: '2026-09-15 09:40', operator: '质控管理员-王某', role: 'QC',
    action: '生成质控报告', target: 'QC-260831-12 / 常规检查',
    detail: '基于结构化 Checklist 结果生成质控报告', ip: '10.20.32.44' },

  { id: 'QA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 16:50', operator: '质控管理员-周某', role: 'QC',
    action: '质控任务修改', target: 'QC-260903-09 / 知情同意',
    detail: '调整质控范围与整改责任人（改为 赵某），完成期限顺延至 2026-09-20', ip: '10.20.32.41',
    before: '责任人（原）/ 期限（原）', after: '赵某 / 2026-09-20' },

  { id: 'QA-20260914-001', projectNo: 'CTMS-2026-001', time: '2026-09-14 08:30', operator: '系统', role: '系统管理员',
    action: '质控任务新建', target: 'QC-260903-01 / 入组过半',
    detail: '由质控计划 QCP-2607-001 触发（入组人数达到计划入组数 50%）自动生成任务', ip: '—' }
]

export const qualityAuditStore = createAuditStore({
  prefix: 'QA',
  actions: QUALITY_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    privacy: 0,
    changed: data.filter(r => /计划变更|目录变更|任务修改/.test(r.action)).length,
    closed: data.filter(r => /关闭|完成/.test(r.action)).length
  })
})

export const logQualityAudit = qualityAuditStore.log
