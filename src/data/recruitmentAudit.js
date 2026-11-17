/**
 * 智能招募 —— 审计留痕（Mock，内存态）
 *
 * 为什么需要：临床试验受 GCP / 21 CFR Part 11 约束，**患者隐私数据的每一次访问与判定都必须可追溯**。
 * 因此本模块记录：谁、以什么角色、在什么时间、对哪个对象、做了什么操作。
 *
 * 说明：当前为前端内存态（刷新即重置），真实实现应落到后端不可篡改的审计表。
 */
import { reactive } from 'vue'
import { nowTextSec } from '../utils/datetime.js'

export const RECRUITMENT_HOSPITAL_SCOPE = '@hospital'
// Context is kept separately so existing mock record fields and seed data stay unchanged.
const auditScopeById = reactive(new Map())

/** 审计动作类型 */
export const AUDIT_ACTIONS = [
  '查看患者病历',
  '查看方案文件',
  '入排判定',
  '采纳 推荐',
  '驳回 推荐',
  '提交 PI',
  '新建条件组',
  '修改条件组',
  '停用条件组',
  '解析方案',
  '导出试验参与者名单',
  // —— 生物样本管理 ——
  '查看样本详情',
  '样本录入',
  '样本批量导入',
  '样本入库',
  '样本出库',
  '样本转运',
  '样本接收',
  '样本销毁',
  '样本返还',
  '冷链告警处理',
  '合规状态更新'
]

/**
 * 演示基准日 —— 与种子数据同一天（其他模块的审计 store 也都传 `today: '2026-09-18'`）
 *
 * ⚠️ 不能用真实今天：mock 数据冻结在 2026-09-18，按真实今天聚合会一条都算不到。
 *    原实现还叠加了格式错误（`toLocaleString('zh-CN')` 产出 `2026/9/23 ...`），
 *    导致「今日操作」KPI **恒为 0**。
 */
export const DEMO_TODAY = '2026-09-18'
// 用带秒版本：本文件的种子记录是 `2026-09-18 09:12:41`，精度要对齐
const nowText = () => nowTextSec(DEMO_TODAY)

let seq = 2026091800

/** 审计记录（按时间倒序） */
export const recruitmentAuditRows = reactive([
  { id: 'AUD-20260918-0007', time: '2026-09-18 09:12:41', operator: '钱某', role: 'PI', action: '入排判定', target: 'P260903001 赵**', detail: '综合符合度 96%，结论：待确认（2 项需人工）', ip: '172.26.12.31' },
  { id: 'AUD-20260918-0006', time: '2026-09-18 09:12:38', operator: '钱某', role: 'PI', action: '查看患者病历', target: 'P260903001 赵**', detail: '非小细胞肺癌（C34.90）· 住院 · 脱敏展示', ip: '172.26.12.31' },
  { id: 'AUD-20260918-0005', time: '2026-09-18 09:05:02', operator: '示例受试者020', role: 'CRC', action: '采纳 推荐', target: 'P260903002 钱**', detail: '推送至研究团队进一步评估', ip: '172.26.12.44' },
  { id: 'AUD-20260918-0004', time: '2026-09-18 08:58:19', operator: '示例受试者020', role: 'CRC', action: '驳回 推荐', target: 'P260903008 陈**', detail: 'eGFR 44 < 50，肾功能条件不满足，样本回流迭代', ip: '172.26.12.44' },
  { id: 'AUD-20260918-0003', time: '2026-09-18 08:41:07', operator: '谢某', role: '业务管理员', action: '解析方案', target: 'CT-101方案V2.0.pdf', detail: '抽取 6 条纳排标准，综合置信度 87%，2 条待人工校对', ip: '172.26.12.18' },
  { id: 'AUD-20260918-0002', time: '2026-09-18 08:40:55', operator: '谢某', role: '业务管理员', action: '新建条件组', target: 'CRG-20260918-009', detail: '肺癌候选患者实时组 · 纳入 3 条 / 排除 1 条', ip: '172.26.12.18' },
  { id: 'AUD-20260918-0001', time: '2026-09-18 08:30:12', operator: '谢某', role: '业务管理员', action: '修改条件组', target: 'CRG-20260902-002', detail: 'eGFR 阈值 50 → 60；影响匹配人数 4 → 2', ip: '172.26.12.18', before: 'eGFR 阈值 50 / 匹配 4 人', after: 'eGFR 阈值 60 / 匹配 2 人' },
  { id: 'AUD-20260917-0031', time: '2026-09-17 17:22:36', operator: '赵某', role: 'CRA', action: '导出试验参与者名单', target: '条件组 CRG-20260903-004', detail: '导出 2 条候选（脱敏）· 用途：中心监查', ip: '172.26.13.7' }
])

/** 记录一条审计 */
export function logAudit({ action, target, detail = '', operator = '钱某', role = 'PI', ip = '172.26.12.31', before, after }, scope = null) {
  seq += 1
  const id = 'AUD-' + String(seq)
  if (scope !== null) auditScopeById.set(id, scope)
  recruitmentAuditRows.unshift({
    id,
    time: nowText(),
    operator,
    role,
    action,
    target,
    detail,
    before: before ?? '',
    after: after ?? '',
    ip
  })
  // 防止内存无限增长（Mock）
  if (recruitmentAuditRows.length > 300) {
    const removed = recruitmentAuditRows.splice(300)
    removed.forEach(row => auditScopeById.delete(row.id))
  }
}

/** Legacy rows lack reliable project attribution and are only shown in the hospital view. */
export function recruitmentAuditRowsForScope(scope) {
  if (!scope) return []
  return recruitmentAuditRows.filter(row => {
    const tagged = auditScopeById.get(row.id)
    return scope === RECRUITMENT_HOSPITAL_SCOPE ? tagged === scope || tagged === undefined : tagged === scope
  })
}

/** 审计统计（给页面顶部用） */
export function auditSummary(source = recruitmentAuditRows) {
  const today = DEMO_TODAY
  const todays = source.filter(r => String(r.time).startsWith(today))
  return {
    total: source.length,
    today: todays.length,
    patientAccess: source.filter(r => r.action === '查看患者病历' || r.action === '入排判定').length,
    operators: new Set(source.map(r => r.operator)).size
  }
}
