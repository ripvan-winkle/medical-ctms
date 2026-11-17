import { createAuditStore } from './auditFactory.js'

/**
 * 试验参与者管理 —— 审计留痕
 *
 * 监管关注点：
 *  - 试验参与者状态变更（入组/退出/筛选失败）直接影响入组数据与统计口径，须可追溯
 *  - 退出/脱落必须记录原因，是方案偏离与安全性评价的依据
 *  - 盲法项目的分组信息访问须留痕（防止破盲）
 *  - 试验参与者身份信息（身份证号、住院号）的查看属隐私访问，须记录
 */
export const SUBJECT_AUDIT_ACTIONS = [
  '试验参与者新增',
  '试验参与者转入',
  '试验参与者信息修改',
  '试验参与者状态变更',
  '批量数据导入',
  '查看试验参与者隐私信息',
  '查看盲底分组',
  '入组计划变更',
  '导出试验参与者清单',
  '试验参与者删除',
  // 试验参与者源文件的维护（唯一写入口：试验参与者详情 → 试验参与者文件）
  '试验参与者文件上传',
  '试验参与者文件新版本',
  '试验参与者文件作废',
  '试验参与者文件目录变更'
]

const seed = [
  { id: 'SA-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:35', operator: '陈某', role: 'CRC',
    action: '试验参与者状态变更', target: 'S001-031 何**',
    detail: '状态由「筛选中」变更为「入组」；随机号 R-001-031 已分配', ip: '10.20.31.62',
    before: '筛选中', after: '入组' },

  { id: 'SA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 11:32', operator: '陈某', role: 'CRC',
    action: '批量数据导入', target: '试验参与者数据导入（2 条）',
    detail: '导入 S001-031 方**、S001-032 何**；来源：中心筛选登记表 Excel', ip: '10.20.31.62' },

  { id: 'SA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:20', operator: '赵某', role: 'CRC',
    action: '查看试验参与者隐私信息', target: 'S001-021 赵**',
    detail: '状态变更前核对试验参与者身份，查看脱敏身份证号与住院号', ip: '10.20.31.55' },

  { id: 'SA-20260918-009', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:55', operator: '赵某', role: 'CRC',
    action: '试验参与者状态变更', target: 'S001-021 赵**',
    detail: '状态由「随访」变更为「退出」；原因：试验参与者撤回知情同意（个人原因）', ip: '10.20.31.55',
    before: '随访', after: '退出（撤回知情同意）' },

  { id: 'SA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:40', operator: 'PI-沈某', role: 'PI',
    action: '试验参与者状态变更', target: 'S001-024 陈**',
    detail: '状态由「给药中」变更为「退出」；原因：发生不良事件，研究者判断需终止研究治疗', ip: '10.20.30.15',
    before: '给药中', after: '退出（AE 终止治疗）' },

  { id: 'SA-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 14:12', operator: 'CRA-孙某', role: 'CRA',
    action: '导出试验参与者清单', target: '试验参与者档案（32 例）',
    detail: '导出含筛选号与脱敏姓名的试验参与者清单，用于中心监查核对入组进度', ip: '10.20.35.12' },

  { id: 'SA-20260917-006', projectNo: 'CTMS-2026-001', time: '2026-09-17 10:05', operator: '陈某', role: 'CRC',
    action: '试验参与者信息修改', target: 'S001-018 张**',
    detail: '修正住院号录入错误（MZ26090108 → MZ26090180），依据原始病历', ip: '10.20.31.62',
    before: '住院号 MZ26090108', after: '住院号 MZ26090180' },

  { id: 'SA-20260916-005', projectNo: 'CTMS-2026-001', time: '2026-09-16 15:30', operator: '系统管理员', role: '系统管理员',
    action: '入组计划变更', target: 'CT-101实体瘤I期 / 入组计划',
    detail: '中心 CTR-002 计划入组数由 20 例调整为 15 例，依据方案 V3.2 修订', ip: '10.20.30.9',
    before: '计划入组 20 例', after: '计划入组 15 例' },

  { id: 'SA-20260916-004', projectNo: 'CTMS-2026-001', time: '2026-09-16 11:18', operator: '数据管理员-卫某', role: '数据管理员',
    action: '查看盲底分组', target: 'CT-101实体瘤I期（双盲）',
    detail: '因 SAE 揭盲流程需要，经 PI 授权查看 S001-024 的分组信息；操作已双人复核', ip: '10.20.33.28' },

  { id: 'SA-20260915-003', projectNo: 'CTMS-2026-003', time: '2026-09-15 16:22', operator: '示例受试者020', role: 'CRC',
    action: '试验参与者状态变更', target: 'S003-018 王**',
    detail: '状态由「入组」变更为「筛选失败」；原因：抗凝治疗调整后不符合入排标准', ip: '10.20.31.77',
    before: '入组', after: '筛选失败' },

  { id: 'SA-20260914-002', projectNo: 'CTMS-2026-001', time: '2026-09-14 09:40', operator: '赵某', role: 'CRC',
    action: '试验参与者新增', target: 'S001-030 周**',
    detail: '新增试验参与者，状态「筛选中」；已签署知情同意（2026-09-14）', ip: '10.20.31.55' },

  { id: 'SA-20260914-001', projectNo: 'CTMS-2026-001', time: '2026-09-14 08:25', operator: '系统', role: '系统管理员',
    action: '试验参与者新增', target: 'S001-029 吴**',
    detail: '由 EDC 筛选登记接口自动同步创建试验参与者记录', ip: '—' }
]

export const subjectAuditStore = createAuditStore({
  prefix: 'SA',
  actions: SUBJECT_AUDIT_ACTIONS,
  seed,
  summary: data => ({
    // 隐私访问：查看身份信息 / 查看盲底 / 导出清单
    privacy: data.filter(r => /隐私|盲底|导出/.test(r.action)).length,
    // 状态变更与退出
    changed: data.filter(r => r.action === '试验参与者状态变更').length,
    exited: data.filter(r => /退出|筛选失败/.test(r.detail)).length
  })
})

export const logSubjectAudit = subjectAuditStore.log
