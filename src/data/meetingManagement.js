import { ref } from 'vue'
import { dayText, nowText } from '../utils/datetime.js'

/**
 * 会议管理（所有会议的单一台账）
 *
 * 设计目标：
 *   ① **会议是独立业务对象**，不再散落在各模块里（启动会原先只是启动准备页的一个门槛项）；
 *   ② 会议类型可覆盖启动会 / 伦理会 / 方案讨论会 等，后续新增类型只改 MEETING_TYPES；
 *   ③ 会议走统一的审批流（`CTMS_MeetingApproval`），审批通过后才可召开；
 *   ④ 会议记录（纪要、签到表等）以附件形式挂在会议上，支持批量上传。
 *
 * ⚠️ 会议编号是**业务号**：`MT-<年>-<3位序号>`。真实系统由机构统一编号规则生成，
 *    原型按现有数据取最大序号 +1（见 `nextMeetingNo`）。
 */

/** 会议类型（可按需扩展；真实系统建议由数据字典维护） */
export const MEETING_TYPES = ['启动会', '伦理会', '方案讨论会', '数据审核会', '中期总结会', '结题会', '其他']

/** 会议形式 */
export const MEETING_MODES = ['现场', '线上', '混合']

/**
 * 会议状态流转（业务状态）：
 *   草稿 → 待审批 → 已批准 → 已召开 → 已归档
 *                ↘ 已退回（重新提交回到待审批）
 *
 * ⚠️ 「待审批 / 已批准」由审批流驱动（EngineApprovalPanel 的 processed 事件回写）；
 *    「已召开 / 已归档」是业务动作（开会、归档留痕）。
 */
export const MEETING_STATUS = ['草稿', '待审批', '已批准', '已召开', '已归档', '已退回']

/** 状态 → el-tag type */
export const MEETING_STATUS_TAG = {
  草稿: 'info',
  待审批: 'warning',
  已批准: 'primary',
  已召开: 'success',
  已归档: 'success',
  已退回: 'danger'
}

/** 会议编号：`MT-<年>-<3位序号>`（同一年内递增） */
export function nextMeetingNo(rows = meetingRows.value, year = new Date().getFullYear()) {
  const seq = rows
    .map(r => /^MT-(\d{4})-(\d+)$/.exec(r.meetingNo || ''))
    .filter(m => m && Number(m[1]) === year)
    .map(m => Number(m[2]))
  const next = (seq.length ? Math.max(...seq) : 0) + 1
  return `MT-${year}-${String(next).padStart(3, '0')}`
}

/**
 * 会议种子数据
 *
 * ⚠️ `CTMS-2026-001` 的启动会（MT-2026-001）是**从启动准备页迁移过来的**：
 *    启动准备页的「启动会」门槛现在读这条记录，不再自己写死 done=true。
 */
const seed = [
  {
    id: 1,
    meetingNo: 'MT-2026-001',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    title: 'CT-101 项目启动会（SIV）',
    type: '启动会',
    mode: '现场',
    plannedDate: '2026-06-18',
    plannedTime: '09:00-11:30',
    location: '肿瘤科 3 楼会议室',
    host: '钱某',
    organizer: '机构办',
    attendees: '钱某、孙老师、李某、赵某、周某',
    agenda: '1. 方案与访视流程培训；2. 药品管理与设盲；3. CRF 与原始资料要求；4. 授权分工确认',
    status: '已归档',
    actualDate: '2026-06-18',
    minutes: '启动会按计划召开，方案 V2.1 已培训；药品管理员确认首批药品接收与温控记录；授权分工表已签署归档。',
    records: [
      { uid: 'seed-1-1', name: '启动会会议记录_20260618.pdf', size: 486000, uploadedAt: '2026-06-18 15:20', by: '赵某' },
      { uid: 'seed-1-2', name: '启动会签到表_20260618.pdf', size: 132000, uploadedAt: '2026-06-18 15:22', by: '赵某' }
    ],
    createdAt: '2026-06-10 10:12'
  },
  {
    id: 2,
    meetingNo: 'MT-2026-002',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    title: 'CT-101 第 8 次伦理审查会议',
    type: '伦理会',
    mode: '现场',
    plannedDate: '2026-08-15',
    plannedTime: '14:00-16:00',
    location: '伦理委员会会议室',
    host: '伦理主任委员',
    organizer: '伦理秘书',
    attendees: '伦理委员 7 人、钱某',
    agenda: '审查 CT-101 初始审查申请及知情同意书',
    status: '已召开',
    actualDate: '2026-08-15',
    minutes: '经投票，同意开展 CT-101 临床试验，批件 ETH-2026-001 已签发。',
    records: [
      { uid: 'seed-2-1', name: '伦理会议纪要_20260815.pdf', size: 320000, uploadedAt: '2026-08-15 17:05', by: '伦理秘书' }
    ],
    createdAt: '2026-08-05 09:30'
  },
  {
    id: 3,
    meetingNo: 'MT-2026-003',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    title: 'CT-101 方案 V3.2 修订讨论会',
    type: '方案讨论会',
    mode: '混合',
    plannedDate: '2026-11-05',
    plannedTime: '10:00-12:00',
    location: '腾讯会议（线上）+ 肿瘤科会议室',
    host: '钱某',
    organizer: '机构办',
    attendees: '钱某、申办方医学部、统计师',
    agenda: '讨论方案 V3.2 剂量爬坡调整与知情同意书修订',
    status: '已批准',
    actualDate: '',
    minutes: '',
    records: [],
    createdAt: '2026-10-12 16:40'
  },
  {
    id: 4,
    meetingNo: 'MT-2026-004',
    projectNo: 'CTMS-2026-002',
    projectName: 'ABX-102联合标准治疗随机对照研究',
    title: 'ABX-102 数据审核会（第一次）',
    type: '数据审核会',
    mode: '线上',
    plannedDate: '2026-10-28',
    plannedTime: '15:00-17:00',
    location: '腾讯会议 885-XXX-XXX',
    host: '数据管理员',
    organizer: '统计部',
    attendees: '数据管理员、CRA、PI',
    agenda: '审核 EDC 数据清理进度与质疑回复情况',
    status: '待审批',
    actualDate: '',
    minutes: '',
    records: [],
    createdAt: '2026-10-15 11:08'
  }
]

/** 会议台账（响应式：新建 / 状态推进 / 上传记录都改这里） */
export const meetingRows = ref(seed)

/** 某项目的会议（按计划日期倒序，最近的在前） */
export function meetingsOfProject(projectNo) {
  const list = projectNo
    ? meetingRows.value.filter(m => m.projectNo === projectNo)
    : meetingRows.value
  return list.slice().sort((a, b) => String(b.plannedDate || '').localeCompare(String(a.plannedDate || '')))
}

/** 某项目的启动会 —— 会议管理是启动会的**唯一来源** */
export function kickoffMeetingOf(projectNo) {
  return meetingRows.value.find(m => m.projectNo === projectNo && m.type === '启动会') || null
}

/** 会议是否已召开（已召开 / 已归档都算） */
export function isMeetingHeld(m) {
  return !!m && (m.status === '已召开' || m.status === '已归档')
}

/** 参会人数：按顿号 / 逗号 / 分号 / 空白分隔估算 */
export function attendeeCount(m) {
  const text = String(m?.attendees || '').trim()
  if (!text) return 0
  // Free-text group counts cannot be reconciled with named attendees (they
  // may overlap); do not count the words as individual people.
  if (/[0-9０-９一二三四五六七八九十百多几]+\s*[人位名]/.test(text)) return null
  return text.split(/[、,，;；\s]+/).filter(Boolean).length
}

/** 新建一条会议记录（统一入口，保证编号与默认字段一致） */
export function createMeeting(payload, ctx = {}) {
  let id = Date.now()
  while (meetingRows.value.some(row => String(row.id) === String(id))) id++
  const records = (payload.files || []).map((f, i) => ({
    uid: `new-${Date.now()}-${i}`,
    name: f.name,
    size: f.size || 0,
    uploadedAt: nowText(),
    by: '当前用户'
  }))
  const row = {
    id,
    meetingNo: nextMeetingNo(),
    projectNo: ctx.projectNo || '',
    projectName: ctx.projectName || '',
    title: payload.title,
    type: payload.type,
    mode: payload.mode || '现场',
    plannedDate: payload.plannedDate || dayText(),
    plannedTime: payload.plannedTime || '',
    location: payload.location || '',
    host: payload.host || '',
    organizer: payload.organizer || '',
    attendees: payload.attendees || '',
    agenda: payload.agenda || '',
    status: '草稿',
    actualDate: '',
    minutes: '',
    records,
    createdAt: nowText()
  }
  meetingRows.value.unshift(row)
  return row
}
