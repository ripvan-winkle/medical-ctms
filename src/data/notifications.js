import { computed, reactive } from 'vue'

/**
 * 提醒信息（顶栏铃铛）
 *
 * 原型里的提醒来自各模块的「待处理」事项：质控逾期 / 重大问题待审批 / 监查待回复 /
 * 稽查 CAPA 待验证 / 立项待审批 / SAE 时限 / 计划触发 / 文档待归档。
 *
 * `target` 是「去处理」的落点：`{ segment, view?, projectNo? }`，segment 为工作区模块段
 * （quality / safety / document …），特殊值 `project` 表示项目列表。
 * 模块级 reactive 单例 —— 已读状态在本次会话内跨页面共享。
 */
const SEED = [
  { id: 'N1', category: '质控', level: 'danger', title: '质控任务已逾期', detail: 'QC-260903-09 整改期限已过 3 天，责任人赵某尚未回复', time: '2026-10-24 09:12', read: false, target: { projectNo: 'CTMS-2026-001', segment: 'quality', view: 'tracking' } },
  { id: 'N2', category: '质控', level: 'warning', title: '重大问题待审批', detail: 'QC-260903-01 登记 1 条重大质控问题，等待质控管理员审批', time: '2026-10-23 16:40', read: false, target: { projectNo: 'CTMS-2026-001', segment: 'quality', view: 'tracking' } },
  { id: 'N3', category: '监查', level: 'warning', title: '监查待回复', detail: 'MON-2609-01 有 2 条 SDV 差异待中心回复', time: '2026-10-23 11:05', read: false, target: { projectNo: 'CTMS-2026-001', segment: 'quality', view: 'monitoring' } },
  { id: 'N4', category: '稽查', level: 'info', title: '稽查 CAPA 待验证', detail: 'AUD-2609-01 的 CAPA 已提交，等待有效性验证', time: '2026-10-22 17:30', read: true, target: { projectNo: 'CTMS-2026-001', segment: 'quality', view: 'auditRecord' } },
  { id: 'N5', category: '审批', level: 'warning', title: '立项申请待审批', detail: 'CT-101 实体瘤 I 期项目的立项申请已提交，等待您审批', time: '2026-10-22 10:20', read: false, target: { segment: 'project' } },
  { id: 'N6', category: '安全', level: 'danger', title: 'SAE 模拟提醒临近', detail: '1 例 SAE 距内部模拟 24 小时提醒阈值仅剩 3 小时；按适用要求立即报告', time: '2026-10-24 13:00', read: false, target: { segment: 'safety' } },
  { id: 'N7', category: '质控', level: 'info', title: '质控计划已触发', detail: '计划 QCP-2607-001 达到「入组过半」触发条件，已生成质控任务', time: '2026-10-21 09:00', read: true, target: { projectNo: 'CTMS-2026-001', segment: 'quality', view: 'tasks' } },
  { id: 'N8', category: '文档', level: 'info', title: '文件待归档', detail: 'TMF 目录「03 方案与伦理」新增 2 份文件待归档', time: '2026-10-20 15:45', read: true, target: { segment: 'document' } }
]

export const notifications = reactive(SEED.map(x => ({ ...x })))

/** 分类筛选（「全部」+ 各类） */
export const notificationCategories = ['全部', '质控', '监查', '稽查', '审批', '安全', '文档']

/** 未读数（顶栏角标） */
export const notificationUnread = computed(() => notifications.filter(x => !x.read).length)

export function markNotificationRead(id) {
  const n = notifications.find(x => x.id === id)
  if (n) n.read = true
}

export function markAllNotificationsRead() {
  notifications.forEach(x => { x.read = true })
}
