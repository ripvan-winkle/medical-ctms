/**
 * 随访任务管理 —— 数据与口径
 *
 * 与「访视管理」同级的工作区模块，分**计划内**与**计划外**两类：
 *  · 计划内：由方案访视计划里的随访期节点派生（安全随访 / 研究结束 / 电话随访…）
 *  · 计划外：临时发起的电话随访、AE/SAE 跟进、失访追踪等
 *
 * ⚠️ 原「访视管理 → 访视计划」里的随访**暂时保留**，本模块不替代它；
 *    两者是「任务视角」与「访视执行视角」的关系。
 */

/** 参考「今天」——原型固定日期，保证截图与演示结果稳定（与访视管理一致） */
export const FOLLOW_UP_REFERENCE_DATE = '2026-09-03'

export const FOLLOW_UP_CATEGORIES = ['安全性随访', '疗效随访', '电话随访', 'AE/SAE 随访', '失访追踪', '研究结束随访', '其他']

export const FOLLOW_UP_STATUS = ['待随访', '随访中', '已完成', '已失访', '已取消']

/** 随访执行人（原型人员固定，角色随人带出） */
export const FOLLOW_UP_OWNERS = [
  { name: '赵某', role: 'CRC' },
  { name: '陈某', role: 'CRC' },
  { name: '杨某', role: 'CRC' },
  { name: '吴某', role: 'CRC' },
  { name: '施某', role: 'CRC' },
  { name: '褚某', role: 'CRA' }
]

/** 初始任务（计划内 + 计划外） */
export const initialFollowUpTasks = [
  // ---------- 计划内 ----------
  { id: 1, taskNo: 'FU-2026-001', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-019', subjectName: '李**', type: '计划内', category: '安全性随访', source: '访视计划 · 安全随访', plannedDate: '2026-09-04', windowStart: '2026-09-01', windowEnd: '2026-09-07', owner: '赵某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '末次给药后安全性随访' },
  { id: 2, taskNo: 'FU-2026-002', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-028', subjectName: '何**', type: '计划内', category: '安全性随访', source: '访视计划 · 安全随访', plannedDate: '2026-08-29', windowStart: '2026-08-26', windowEnd: '2026-09-01', owner: '杨某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '电话未接通，需再次联系' },
  { id: 3, taskNo: 'FU-2026-003', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-025', subjectName: '孙**', type: '计划内', category: '研究结束随访', source: '访视计划 · 研究结束', plannedDate: '2026-08-30', windowStart: '2026-08-23', windowEnd: '2026-09-06', owner: '杨某', ownerRole: 'CRC', status: '已完成', actualDate: '2026-08-30', remark: '完成 EOS 评估' },
  { id: 4, taskNo: 'FU-2026-004', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-031', subjectName: '罗**', type: '计划内', category: '研究结束随访', source: '访视计划 · 研究结束', plannedDate: '2026-08-25', windowStart: '2026-08-18', windowEnd: '2026-09-01', owner: '杨某', ownerRole: 'CRC', status: '已完成', actualDate: '2026-08-25', remark: '完成末次研究访视' },
  { id: 5, taskNo: 'FU-2026-005', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-018', subjectName: '张**', type: '计划内', category: '安全性随访', source: '访视计划 · 安全随访', plannedDate: '2026-09-10', windowStart: '2026-09-07', windowEnd: '2026-09-13', owner: '赵某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '末次给药后第 50 天' },
  { id: 6, taskNo: 'FU-2026-006', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-022', subjectName: '陈**', type: '计划内', category: '安全性随访', source: '访视计划 · 安全随访', plannedDate: '2026-09-08', windowStart: '2026-09-05', windowEnd: '2026-09-11', owner: '赵某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '' },
  { id: 7, taskNo: 'FU-2026-007', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', screenNo: 'S003-006', subjectName: '孙**', type: '计划内', category: '电话随访', source: '访视计划 · 第12周电话随访', plannedDate: '2026-09-10', windowStart: '2026-09-08', windowEnd: '2026-09-12', owner: '吴某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '第 12 周电话随访' },
  { id: 8, taskNo: 'FU-2026-008', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', screenNo: 'S005-057', subjectName: '吴**', type: '计划内', category: '安全性随访', source: '访视计划 · D28', plannedDate: '2026-09-01', windowStart: '2026-08-30', windowEnd: '2026-09-03', owner: '施某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '接种后 D28 安全性随访' },

  // ---------- 计划外 ----------
  { id: 101, taskNo: 'FU-2026-101', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-018', subjectName: '张**', type: '计划外', category: '电话随访', source: '临时电话随访', plannedDate: '2026-09-02', windowStart: '2026-09-02', windowEnd: '2026-09-02', owner: '赵某', ownerRole: 'CRC', status: '已完成', actualDate: '2026-09-02', remark: '受试者咨询用药方法' },
  { id: 102, taskNo: 'FU-2026-102', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-022', subjectName: '陈**', type: '计划外', category: 'AE/SAE 随访', source: 'AE 跟进', plannedDate: '2026-09-03', windowStart: '2026-09-03', windowEnd: '2026-09-05', owner: '赵某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '皮疹不良事件跟进' },
  { id: 103, taskNo: 'FU-2026-103', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-024', subjectName: '周**', type: '计划外', category: '失访追踪', source: '失访追踪', plannedDate: '2026-09-01', windowStart: '2026-09-01', windowEnd: '2026-09-01', owner: '杨某', ownerRole: 'CRC', status: '已失访', actualDate: '', remark: '连续 3 次电话未接通' },
  { id: 104, taskNo: 'FU-2026-104', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', screenNo: 'S001-027', subjectName: '郑**', type: '计划外', category: '其他', source: '计划外随访', plannedDate: '2026-09-05', windowStart: '2026-09-05', windowEnd: '2026-09-06', owner: '赵某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '受试者要求提前咨询' },
  { id: 105, taskNo: 'FU-2026-105', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', screenNo: 'S003-041', subjectName: '郑**', type: '计划外', category: 'AE/SAE 随访', source: '出血事件跟进', plannedDate: '2026-09-02', windowStart: '2026-09-02', windowEnd: '2026-09-03', owner: '吴某', ownerRole: 'CRC', status: '已完成', actualDate: '2026-09-02', remark: '出血事件专项评估' },
  { id: 106, taskNo: 'FU-2026-106', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', screenNo: 'S005-057', subjectName: '吴**', type: '计划外', category: '电话随访', source: '临时电话随访', plannedDate: '2026-09-04', windowStart: '2026-09-04', windowEnd: '2026-09-05', owner: '施某', ownerRole: 'CRC', status: '待随访', actualDate: '', remark: '接种后不适随访' }
]

/** 是否超窗：未完结且允许时间窗已过参考日 */
export function isFollowUpOverdue(task) {
  if (!task) return false
  if (['已完成', '已失访', '已取消'].includes(task.status)) return false
  const end = String(task.windowEnd || task.plannedDate || '')
  return !!end && end < FOLLOW_UP_REFERENCE_DATE
}

/** 状态标签颜色 */
export function followUpStatusType(status) {
  if (status === '已完成') return 'success'
  if (status === '已失访' || status === '已取消') return 'info'
  if (status === '随访中') return 'warning'
  return 'primary'
}

/** 允许时间窗显示 */
export function followUpWindowText(task) {
  const start = task?.windowStart || task?.plannedDate || ''
  const end = task?.windowEnd || task?.plannedDate || ''
  if (!start && !end) return '—'
  return start === end ? start : `${start} ~ ${end}`
}
