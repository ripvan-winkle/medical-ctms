/**
 * 项目人员变更申请（Personnel Change Request）—— **单一数据来源**
 *
 * 依据《CTMS 系统操作手册》「八．项目人员变更」：
 *   · 发生人员变更时，可在项目人员菜单下发起变更；
 *   · **机构人员审核通过后**，试验申请进度下即有项目权限；
 *   · CRA 离职未交接的，可联系机构进行授权；
 *   · 应及时将 CRC 拉入项目中，以便 CRC 维护试验参与者。
 *
 * ⚠️ 与「研究团队」的分工（两个模块不重复）：
 *   · `studyTeam.js` = **已生效**的团队成员（谁真的有项目权限）
 *   · 本模块          = **在途**的变更申请；审核通过后由 `applyChangeToTeam()`
 *                       真正写进研究团队 ⇒ 不会出现「审批通过了、团队列表没变」。
 *
 * ⚠️ 两条手册明写的硬约束，在这里做真校验（不是提示文案）：
 *   ① 「人员信息中的邮箱一定要为**注册账号绑定的邮箱**」
 *      —— 项目权限是按邮箱匹配账号后授予的，填错就授不到人。
 *   ② 「只有分配了**业务权限**，该人员才可登录系统」
 *      —— 业务权限为空则提交不了。
 *
 * ⚠️ 「业务权限」≠「GCP 授权活动」：前者是**系统功能权限**（能进哪些菜单），
 *    后者是**试验相关活动授权**（知情同意、体格检查…，即 Delegation Log）。
 *    两者维度不同，审批通过只授予前者；后者仍由 PI 在「研究团队」里维护。
 */

import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { userRows } from './platformManagement.js'
import { teamRowsForProject, upsertTeamMember, removeTeamMember, todayISO } from './studyTeam.js'

/** 变更类型 —— 覆盖手册提到的三种情形 */
export const CHANGE_TYPES = ['新增人员', '信息变更', '离职交接']

/** 审核状态 */
export const CHANGE_STATUS = ['待机构审核', '审核通过', '已驳回']

/** 组织角色（人员归属的组织类型） */
export const ORG_ROLE_OPTIONS = ['申办方/CRO', '机构', 'SMO', '第三方（数据/统计/检测）']

/** 业务权限 —— 分配后该人员才可登录系统并进入对应功能 */
export const BUSINESS_PERMISSIONS = [
  '项目管理', '试验参与者管理', '药物管理', '样本管理',
  '数据录入', '监查/SDV', '统计分析', '只读查看'
]

/** 项目人员变更申请台账 */
export const personnelChangeRows = reactive([
  {
    id: 1, no: 'CHG-2026-001', type: '新增人员',
    account: 'user09', name: '柏某', role: 'CRC',
    orgRole: '机构', org: '医药**附属医院',
    email: 'user09@ctms-demo.cn', contact: '135****6621',
    startDate: '2026-10-08', permissions: ['试验参与者管理', '数据录入'],
    handoverTo: '', attachment: 'CRC 资质与 GCP 证书.pdf',
    reason: '原 CRC 休产假，需增补一名 CRC 维护试验参与者随访与数据录入。',
    applicant: '赵某', applyDate: '2026-09-22',
    status: '待机构审核', reviewer: '', reviewDate: '', opinion: ''
  },
  {
    id: 2, no: 'CHG-2026-002', type: '信息变更',
    account: 'user06', name: '郑某', role: 'CRA',
    orgRole: '申办方/CRO', org: '启明临床服务（北京）有限公司',
    email: 'user06@ctms-demo.cn', contact: '135****9920',
    startDate: '2026-06-25', permissions: ['监查/SDV'],
    handoverTo: '', attachment: '变更说明函.pdf',
    reason: '所属机构由「启****服务有限公司」变更为「启明临床服务（北京）有限公司」，联系电话同步变更。',
    applicant: '示例受试者020', applyDate: '2026-09-21',
    status: '待机构审核', reviewer: '', reviewDate: '', opinion: ''
  },
  {
    id: 3, no: 'CHG-2026-003', type: '信息变更',
    account: 'user08', name: '姜某', role: '数据管理员',
    orgRole: '第三方（数据/统计/检测）', org: '益**生物统计',
    email: 'user08@ctms-demo.cn', contact: '133****1188',
    startDate: '2026-07-10', permissions: ['统计分析', '只读查看'],
    handoverTo: '', attachment: 'GCP 培训证书（2026-2028）.pdf',
    reason: '补充 GCP 培训证书有效期，原证书 2026-09-30 到期。',
    applicant: '赵某', applyDate: '2026-09-15',
    status: '审核通过', reviewer: '机构办 · 卫主任', reviewDate: '2026-09-16',
    opinion: '资质齐全，同意备案。'
  },
  {
    id: 4, no: 'CHG-2026-004', type: '离职交接',
    account: 'user07', name: '金某', role: '样本管理员',
    orgRole: '机构', org: '医药**附属医院',
    email: 'user07@ctms-demo.cn', contact: '132****7765',
    startDate: '2026-07-02', permissions: ['样本管理'],
    handoverTo: '', attachment: '离职申请.pdf',
    reason: '金某离职，申请将其移出本项目研究团队。',
    applicant: '钱某', applyDate: '2026-09-12',
    status: '已驳回', reviewer: '机构办 · 卫主任', reviewDate: '2026-09-13',
    opinion: '交接清单与承接人培训记录缺失，请补齐后重新提交。'
  }
])

/** 生成下一个申请编号（CHG-2026-NNN） */
export function nextChangeNo() {
  return `CHG-2026-${String(personnelChangeRows.length + 1).padStart(3, '0')}`
}

/** 该账号在用户管理中登记的邮箱（用于「邮箱必须为注册账号绑定的邮箱」校验） */
export function boundEmailOf(account) {
  return userRows.find(u => u.account === account)?.email || ''
}

/**
 * 提交人员变更申请
 *
 * ⚠️ 校验失败返回 `false`（并弹提示），调用方必须
 *   `if (submitPersonnelChange(...) === true) 关闭弹窗` ——
 *   否则会出现「校验没过但弹窗照关、用户填的内容全丢」。
 */
export function submitPersonnelChange(payload, projectNo) {
  const fail = msg => { ElMessage.warning(msg); return false }

  if (!projectNo) return fail('当前项目无法确认')
  const members = teamRowsForProject(projectNo)
  const type = payload.type
  const account = payload.account
  if (!type) return fail('请选择变更类型')
  if (!account) return fail('请选择人员（只能从已有系统账号中选择）')

  const user = userRows.find(u => u.account === account)
  if (!user) return fail('所选账号不存在，请先在「系统平台 · 用户管理」创建')

  // ① 邮箱必须为注册账号绑定的邮箱（手册硬约束）
  const email = String(payload.email || '').trim()
  if (!email) return fail('请填写人员邮箱')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('邮箱格式不正确')
  const bound = boundEmailOf(account)
  if (bound && email.toLowerCase() !== bound.toLowerCase()) {
    return fail(`邮箱须为该账号绑定的邮箱：${bound}`)
  }

  // ② 业务权限不能为空（手册：只有分配了业务权限，该人员才可登录系统）
  const permissions = Array.isArray(payload.permissions) ? payload.permissions : []
  if (!permissions.length) return fail('请至少分配一项业务权限，否则该人员无法登录系统')

  // ③ 新增人员：已在团队中的应走「信息变更」
  if (type === '新增人员' && members.some(r => r.account === account)) {
    return fail(`${user.name} 已在研究团队中，请改用「信息变更」`)
  }
  // ④ 离职交接：被交接人必须在团队中，且必须指定交接对象
  if (type === '离职交接') {
    if (!members.some(r => r.account === account)) {
      return fail(`${user.name} 不在研究团队中，无需办理离职交接`)
    }
    if (!payload.handoverTo || !members.some(member => member.name === payload.handoverTo && member.account !== account)) {
      return fail('请选择当前项目中其他团队成员作为交接人')
    }
  }
  if (!String(payload.reason || '').trim()) return fail('请填写申请原因')

  let id = Date.now()
  while (personnelChangeRows.some(row => row.id === id)) id++
  personnelChangeRows.push({
    id,
    projectNo,
    no: nextChangeNo(),
    type,
    account,
    name: user.name,
    role: payload.role || '',
    orgRole: payload.orgRole || '',
    org: payload.org || user.company || '',
    email,
    contact: payload.contact || user.phone || '—',
    startDate: payload.startDate || '',
    permissions,
    handoverTo: payload.handoverTo || '',
    attachment: payload.attachment || '',
    reason: payload.reason,
    applicant: payload.applicant || '当前用户',
    applyDate: todayISO(),
    status: '待机构审核',
    reviewer: '', reviewDate: '', opinion: ''
  })
  return true
}

/**
 * 审核通过后把变更**真正落到研究团队**
 *
 * 新增人员 → 写入团队（授权状态「已授权」）
 * 信息变更 → 更新团队成员的职责 / 机构 / 联系方式
 * 离职交接 → 把成员移出团队
 */
export function applyChangeToTeam(row, projectNo) {
  if (row.type === '新增人员') {
    upsertTeamMember({
      account: row.account, name: row.name, role: row.role,
      org: row.org, contact: row.contact, center: '全部中心'
    }, projectNo)
    return `已加入研究团队（授权编号见「研究团队」）`
  }
  if (row.type === '信息变更') {
    const m = teamRowsForProject(projectNo).find(r => r.account === row.account)
    if (m) {
      if (row.role) m.role = row.role
      if (row.org) m.org = row.org
      if (row.contact) m.contact = row.contact
      return `研究团队中 ${row.name} 的信息已同步更新`
    }
    return `研究团队中未找到 ${row.name}，未同步`
  }
  if (row.type === '离职交接') {
    const removed = removeTeamMember(row.account, projectNo)
    return removed
      ? `${row.name} 已移出研究团队${row.handoverTo ? `，职责交接给 ${row.handoverTo}` : ''}`
      : `${row.name} 已不在研究团队中`
  }
  return ''
}

/**
 * 机构审核（通过 / 驳回）
 *
 * ⚠️ 只有「待机构审核」的申请可审；通过时同步研究团队。
 * @returns {string} 结果说明，供调用方提示
 */
export function reviewPersonnelChange(row, approved, opinion, projectNo) {
  if (!projectNo || !row || row.projectNo !== projectNo || !personnelChangeRows.includes(row)) return ''
  if (row.status !== '待机构审核') return `该申请已是「${row.status}」，不可重复审核`
  row.status = approved ? '审核通过' : '已驳回'
  row.reviewer = '机构办 · 卫主任'
  row.reviewDate = todayISO()
  row.opinion = opinion || (approved ? '同意变更并备案。' : '材料不齐，予以驳回。')
  if (!approved) return `已驳回 ${row.name} 的${row.type}申请`
  const detail = applyChangeToTeam(row, projectNo)
  return `审核通过，${detail}`
}
