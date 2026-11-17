/**
 * 访视管理 —— 审计留痕数据
 *
 * 记录访视全流程的关键操作：计划生成 → 访视执行（登记完成/改期）→
 * 计划外访视 → 数据导出 → 试验参与者隐私查看。
 *
 * 合规依据：
 *  - GCP / ICH E6(R3)：访视时间窗、超窗处理、方案偏离须可追溯
 *  - 21 CFR Part 11：记录不可篡改，含操作人、角色、时间、对象、详情、来源 IP
 *
 * 说明：本文件导出的是**可变数组**，`logVisitAudit()` 会把实际发生的动作追加进来，
 * 因此「审计留痕」页能看到本次会话中真实做过的操作（刷新页面后重置为种子数据）。
 */

import { reactive } from 'vue'

/** 操作类型（下拉筛选用） */
export const VISIT_AUDIT_ACTIONS = [
  '访视计划生成',
  '访视登记完成',
  '批量登记完成',
  '访视改期',
  '批量改期',
  '新增计划外访视',
  '访视信息修改',
  '查看试验参与者信息',
  '导出访视清单',
  '时间窗规则变更',
  '方案版本发布'
]

/** 操作角色 */
export const VISIT_AUDIT_ROLES = [
  'CRC',
  'PI',
  'CRA',
  'PM',
  '数据管理员',
  '系统管理员',
  '业务管理员',
  '安全审计员'
]

/** 种子数据：按项目区分，页面按当前工作区项目过滤 */
export const visitAuditRows = reactive([
  { id: 'VA-20260918-012', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:42', operator: '陈某', role: 'CRC',
    action: '访视改期', target: 'S001-027 / C2D1',
    detail: '试验参与者临时出差，计划日期由 2026-09-03 改期至 2026-09-06，按当前版本重算时间窗', ip: '10.20.31.62',
    before: '计划日期 2026-09-03', after: '计划日期 2026-09-06' },

  { id: 'VA-20260918-011', projectNo: 'CTMS-2026-001', time: '2026-09-18 10:15', operator: '赵某', role: 'CRC',
    action: '查看试验参与者信息', target: 'S001-018 张**',
    detail: '登记 C2D1 访视完成前核对试验参与者身份，仅查看脱敏姓名与筛选号', ip: '10.20.31.55' },

  { id: 'VA-20260918-010', projectNo: 'CTMS-2026-001', time: '2026-09-18 09:50', operator: '赵某', role: 'CRC',
    action: '访视登记完成', target: 'S001-018 / C2D1',
    detail: '实际访视日期 2026-09-03，在允许时间窗 2026-09-02 ~ 2026-09-04 内', ip: '10.20.31.55' },

  { id: 'VA-20260918-009', projectNo: 'CTMS-2026-003', time: '2026-09-18 09:12', operator: '示例受试者020', role: 'CRC',
    action: '批量登记完成', target: '3 条访视（S003-011 / S003-018 / S003-021）',
    detail: '批量登记完成：S003-011 第12周电话随访、S003-018 访视 V4、S003-021 访视 V3', ip: '10.20.31.77' },

  { id: 'VA-20260917-008', projectNo: 'CTMS-2026-001', time: '2026-09-17 16:20', operator: '杨某', role: 'CRC',
    action: '新增计划外访视', target: 'S001-024 / 计划外访视-安全性复查',
    detail: '试验参与者出现新发皮疹，按 PI 意见增加计划外安全性复查访视', ip: '10.20.31.88' },

  { id: 'VA-20260917-007', projectNo: 'CTMS-2026-001', time: '2026-09-17 15:05', operator: 'PM-许某', role: 'PM',
    action: '导出访视清单', target: '访视待办清单（12 条）',
    detail: '导出含筛选号与脱敏姓名的待访视清单，用于周例会跟进超窗风险', ip: '10.20.30.21' },

  { id: 'VA-20260917-006', projectNo: 'CTMS-2026-001', time: '2026-09-17 11:38', operator: '赵某', role: 'CRC',
    action: '访视信息修改', target: 'S001-021 / C1D1',
    detail: '补录未完成原因：试验参与者因个人原因未按计划到院，已电话联系并约定补访', ip: '10.20.31.55',
    before: '未完成原因：空', after: '已补录（个人原因，已约补访）' },

  { id: 'VA-20260916-005', projectNo: 'CTMS-2026-001', time: '2026-09-16 14:22', operator: '系统管理员', role: '系统管理员',
    action: '时间窗规则变更', target: '安全随访（V2.0）',
    detail: '时间窗由 ±2 天调整为 ±3 天，依据方案 V3.2 修订；已随版本发布生效', ip: '10.20.30.9',
    before: '±2 天', after: '±3 天' },

  { id: 'VA-20260916-004', projectNo: 'CTMS-2026-001', time: '2026-09-16 14:10', operator: '系统管理员', role: '系统管理员',
    action: '方案版本发布', target: 'CT-101实体瘤I期 / V2.0',
    detail: '发布方案版本 V2.0（来源 V1.0）：治疗期与安全随访时间窗调整', ip: '10.20.30.9' },

  { id: 'VA-20260915-003', projectNo: 'CTMS-2026-001', time: '2026-09-15 09:30', operator: 'CRA-孙某', role: 'CRA',
    action: '查看试验参与者信息', target: 'S001-020 王*',
    detail: '远程监查核对基线访视执行情况，查看脱敏试验参与者资料', ip: '10.20.35.12' },

  { id: 'VA-20260914-002', projectNo: 'CTMS-2026-003', time: '2026-09-14 16:45', operator: '示例受试者020', role: 'CRC',
    action: '访视改期', target: 'S003-018 / 访视 V4',
    detail: '试验参与者抗凝治疗调整，访视顺延 2 天，时间窗同步重算', ip: '10.20.31.77',
    before: '原计划日期', after: '顺延 2 天' },

  { id: 'VA-20260914-001', projectNo: 'CTMS-2026-001', time: '2026-09-14 08:50', operator: '系统', role: '系统管理员',
    action: '访视计划生成', target: 'CT-101实体瘤I期（新入组 2 人）',
    detail: '按方案 V2.0 访视计划自动生成 S001-026、S001-027 的访视安排', ip: '—' }
])

/** 顶部指标 */
export function visitAuditSummary(rows, now = new Date()) {
  const list = rows || visitAuditRows
  const pad = n => String(n).padStart(2, '0')
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  return {
    total: list.length,
    today: list.filter(r => String(r.time).startsWith(today)).length,
    // 隐私相关：查看试验参与者信息 / 导出清单
    privacy: list.filter(r => r.action === '查看试验参与者信息' || r.action === '导出访视清单').length,
    // 计划变更：改期（含批量）
    changed: list.filter(r => r.action.includes('改期')).length,
    operators: new Set(list.map(r => r.operator)).size
  }
}

/**
 * 写入一条留痕
 * 由 useVisitManagement 里的实际动作调用（登记完成 / 改期 / 新增计划外 / 导出）。
 * @returns 新记录（便于调用方提示）
 */
export function logVisitAudit({ projectNo, action, target, detail, operator = '当前用户', role = 'CRC', before, after }) {
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  const time = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
  const seq = String(visitAuditRows.length + 1).padStart(3, '0')
  const row = {
    id: `VA-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${seq}`,
    projectNo,
    time,
    operator,
    role,
    action,
    target,
    detail,
    before: before ?? '',
    after: after ?? '',
    ip: '10.20.31.10'
  }
  visitAuditRows.unshift(row)
  return row
}
