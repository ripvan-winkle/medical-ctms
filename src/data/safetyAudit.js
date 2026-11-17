import { createAuditStore } from './auditFactory.js'

/**
 * 安全事件 —— 审计留痕
 *
 * 监管关注点（本模块最严）：
 *  - SAE 上报有法定时限（首次报告 24 小时内、SUSAR 7/15 日），
 *    上报时间、上报人、接收方必须留痕，是核查第一顺位证据
 *  - 严重程度、与药物相关性判定若被修改，须记录前后值
 *  - SUSAR 报告生成与递交须可追溯
 *  - 事件相关试验参与者信息的访问属隐私访问
 */
export const SAFETY_AUDIT_ACTIONS = [
  '安全事件登记',
  '安全事件修改',
  '严重程度判定变更',
  '相关性判定变更',
  'SAE 首次上报',
  'SAE 随访报告',
  'SUSAR 报告生成',
  'SUSAR 递交药监',
  '事件流程处理',
  '事件关闭',
  '查看试验参与者隐私信息',
  '导出安全事件清单',
  'EDC 同步'
]

const seed = [
  { id: 'SE-20260918-014', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:58', operator: 'PI-沈某', role: 'PI',
    action: '严重程度判定变更', target: 'SAE-260918-02 / S001-022 陈**',
    detail: '严重程度由「中度」变更为「重度」；依据：肝功能指标持续升高并需住院处理。前后值已留存', ip: '10.20.30.15',
    before: '中度', after: '重度' },

  { id: 'SE-20260918-013', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:30', operator: '赵某', role: 'CRC',
    action: 'SAE 首次上报', target: 'SAE-260918-02 / S001-022 陈**',
    detail: '获知事件后 2 小时内完成首次上报（法定 24 小时）；接收方：申办方药物警戒部、伦理委员会', ip: '10.20.31.55' },

  { id: 'SE-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:22', operator: '赵某', role: 'CRC',
    action: '安全事件登记', target: 'SAE-260918-02 / S001-022 陈**',
    detail: '登记新发 SAE：肝功能异常伴黄疸，事件发生时间 2026-09-17，来源「院内」', ip: '10.20.31.55' },

  { id: 'SE-20260917-011', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:45', operator: '药物警戒-苏某', role: '业务管理员',
    action: 'SUSAR 递交药监', target: 'SUSAR-260915-01 / S001-024 陈**',
    detail: '向国家药品监督管理局递交 SUSAR 报告；致死/危及生命 7 日内递交，本次于第 2 日完成', ip: '10.20.34.7' },

  { id: 'SE-20260917-010', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:10', operator: '药物警戒-苏某', role: '业务管理员',
    action: 'SUSAR 报告生成', target: 'SUSAR-260915-01 / S001-024 陈**',
    detail: '基于 SAE 记录与揭盲分组信息生成 SUSAR 报告（可疑且非预期严重不良反应）', ip: '10.20.34.7' },

  { id: 'SE-20260917-009', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:26', operator: 'PI-沈某', role: 'PI',
    action: '相关性判定变更', target: 'SAE-260915-01 / S001-024 陈**',
    detail: '与试验药物相关性由「可能有关」变更为「很可能有关」；依据：停药后症状缓解、再次用药后复现', ip: '10.20.30.15',
    before: '可能有关', after: '很可能有关' },

  { id: 'SE-20260916-008', projectNo: 'CTMS-2026-003', time: '2026-09-16 14:05', operator: '示例受试者020', role: 'CRC',
    action: 'SAE 随访报告', target: 'SAE-260910-03 / S003-018 王**',
    detail: '提交首次随访报告：试验参与者症状好转，生命体征平稳，继续原方案随访', ip: '10.20.31.77' },

  { id: 'SE-20260916-007', projectNo: 'CTMS-2026-001', time: '2026-09-16 10:40', operator: 'CRA-孙某', role: 'CRA',
    action: '导出安全事件清单', target: '安全事件台账（12 条）',
    detail: '导出含事件编号与上报时效的安全事件清单，用于中心监查核对上报合规性', ip: '10.20.35.12' },

  { id: 'SE-20260915-006', projectNo: 'CTMS-2026-001', time: '2026-09-15 16:30', operator: '赵某', role: 'CRC',
    action: '查看试验参与者隐私信息', target: 'S001-024 陈**',
    detail: 'SAE 上报前核对试验参与者身份与联系方式，查看脱敏身份证号', ip: '10.20.31.55' },

  { id: 'SE-20260915-005', projectNo: 'CTMS-2026-001', time: '2026-09-15 09:18', operator: '系统', role: '系统管理员',
    action: 'EDC 同步', target: 'AE-260914-07 / S001-020 王*',
    detail: 'EDC 接口自动同步 1 条 AE 记录，系统按严重程度自动判定为「非 SAE」', ip: '—' },

  { id: 'SE-20260914-004', projectNo: 'CTMS-2026-001', time: '2026-09-14 15:52', operator: 'PI-沈某', role: 'PI',
    action: '事件流程处理', target: 'SAE-260910-03 / S003-018 王**',
    detail: '流程推进至「研究者评估完成」，判定事件与试验药物「可能无关」，试验参与者继续研究', ip: '10.20.30.15' },

  { id: 'SE-20260913-003', projectNo: 'CTMS-2026-001', time: '2026-09-13 11:07', operator: '赵某', role: 'CRC',
    action: '安全事件修改', target: 'AE-260912-05 / S001-018 张**',
    detail: '补充事件描述与合并用药信息（依据原始病历与用药记录）', ip: '10.20.31.55',
    before: '事件描述/合并用药缺失', after: '已补充完整' },

  { id: 'SE-20260912-002', projectNo: 'CTMS-2026-001', time: '2026-09-12 16:20', operator: 'PI-沈某', role: 'PI',
    action: '事件关闭', target: 'AE-260905-02 / S001-019 李**',
    detail: '事件转归「痊愈」，确认无需继续随访，关闭事件', ip: '10.20.30.15' },

  { id: 'SE-20260911-001', projectNo: 'CTMS-2026-001', time: '2026-09-11 09:05', operator: '赵某', role: 'CRC',
    action: '安全事件登记', target: 'AE-260911-06 / S001-021 赵**',
    detail: '登记 AE：轻度恶心，事件发生时间 2026-09-11，来源「院内」', ip: '10.20.31.55' }
]

export const safetyAuditStore = createAuditStore({
  prefix: 'SE',
  actions: SAFETY_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 上报类动作：监管第一顺位关注
    reported: data.filter(r => /上报|递交/.test(r.action)).length,
    // 判定变更：严重程度 / 相关性
    judged: data.filter(r => /判定变更/.test(r.action)).length,
    privacy: data.filter(r => /隐私|导出/.test(r.action)).length
  })
})

export const logSafetyAudit = safetyAuditStore.log
