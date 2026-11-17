/**
 * 研究团队（Study Team / 项目组人员）—— **单一数据来源**
 *
 * 原本内联在 `StudyTeamView.vue` 里。但「项目人员变更」审核通过后
 * **必须真正把人员写进研究团队**，两个视图要读同一份数据，
 * 否则会出现「审批通过了、团队列表却没变」的两张皮。
 * ⇒ 抽成独立模块。
 *
 * ⚠️ 人员来源受约束：只能从「系统平台 · 用户管理」的**已有账号**里选人，
 *    研究团队不凭空造人 —— 姓名 / 单位 / 联系方式都取自账号。
 *
 * ⚠️ 研究团队是「项目内授权」的**唯一编辑入口**（项目内授权本就是 PI 的职责），
 *    用户管理不再重复配置。数据仍存在 `userRows[].projectRoles`，
 *    读取路径（getUserProjectRoles）保持不变，避免牵动登录与模块导航。
 *
 * ⚠️ GCP 授权活动（Delegation of Authority Log）与「角色管理」里的系统功能权限
 *    **不是一回事**：这里授权的是**试验相关活动**（知情同意、体格检查…），
 *    是监管必查的授权分工表；角色管理管的是能不能用系统的某个功能。
 *    两者维度不同、不能互相替代。
 */

import { reactive } from 'vue'
import { userRows } from './platformManagement.js'

/** GCP 授权活动（Delegation of Authority Log） */
export const GCP_ACTIVITIES = [
  '知情同意', '体格检查', '试验参与者筛选', '数据录入', '样本采集', '样本处理', '样本入库',
  '药物接收', '药物发放', '药物回收', '中心监查', 'SDV', 'SAE 报告', '项目管理', '资源协调', '统计分析'
]

/** 团队成员与授权状态 */
export const teamRows = reactive([
  { id: 1, no: 'AUTH-2026-001', account: 'user01', name: '钱某', role: 'PI', org: '医药**附属医院', contact: '138****8821', gcp: '2027-06-30', authStatus: '已授权', authDate: '2026-06-20', center: '全部中心', activities: ['知情同意', '体格检查', 'SAE 报告'] },
  { id: 2, no: 'AUTH-2026-002', account: 'user05', name: '沈某', role: 'Sub-I', org: '医药**附属医院', contact: '139****3172', gcp: '2026-11-15', authStatus: '已授权', authDate: '2026-06-20', center: '医药**附属医院', activities: ['知情同意', '体格检查', '样本采集'] },
  { id: 3, no: 'AUTH-2026-003', account: 'user04', name: '示例受试者020', role: 'CRC', org: '华**医药有限公司', contact: '137****5632', gcp: '2027-03-10', authStatus: '已授权', authDate: '2026-06-22', center: '医药**附属医院', activities: ['试验参与者筛选', '数据录入', '样本采集'] },
  { id: 4, no: 'AUTH-2026-004', account: 'user06', name: '郑某', role: 'CRA', org: '启****服务有限公司', contact: '135****9920', gcp: '2026-10-08', authStatus: '已授权', authDate: '2026-06-25', center: '全部中心', activities: ['中心监查', 'SDV'] },
  { id: 5, no: 'AUTH-2026-005', account: 'user02', name: '赵某', role: 'PM', org: '华**临床服务', contact: '136****4417', gcp: '2027-01-20', authStatus: '已授权', authDate: '2026-06-18', center: '全部中心', activities: ['项目管理', '资源协调'] },
  { id: 6, no: 'AUTH-2026-006', account: 'user03', name: '褚某', role: '药品管理员', org: '启****服务有限公司', contact: '131****2208', gcp: '2026-12-01', authStatus: '待授权', authDate: '', center: '医药**附属医院', activities: ['药物接收', '药物发放', '药物回收'] },
  { id: 7, no: 'AUTH-2026-007', account: 'user07', name: '金某', role: '样本管理员', org: '医药**附属医院', contact: '132****7765', gcp: '2027-05-18', authStatus: '已授权', authDate: '2026-07-02', center: '医药**附属医院', activities: ['样本采集', '样本处理', '样本入库'] },
  { id: 8, no: 'AUTH-2026-008', account: 'user08', name: '姜某', role: '数据管理员', org: '益**生物统计', contact: '133****1188', gcp: '2026-09-30', authStatus: '已授权', authDate: '2026-07-10', center: '—', activities: ['统计分析'] }
])

/**
 * 今天的日期（YYYY-MM-DD）
 *
 * ⚠️ 不要用 `toLocaleDateString('zh-CN')` 再替换斜杠 —— 它产出 `2026/9/23`，
 *    月份/日期不补零，与数据里既有的 `2026-09-22` 不是同一格式。
 *    「存一种格式、比另一种格式」会让日期筛选与比较静默失效。
 */
export function todayISO() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 生成下一个授权编号（AUTH-2026-NNN） */
export function nextTeamNo() {
  return `AUTH-2026-${String(teamRows.length + 1).padStart(3, '0')}`
}

/**
 * 把项目职责同步到该账号的 projectRoles
 *
 * 读取路径（getUserProjectRoles）保持不变 —— 登录后的角色与模块导航都依赖它。
 */
export function syncProjectRole(user, role, projectNo) {
  if (!user || !role || !projectNo) return
  if (!user.projectRoles) user.projectRoles = []
  let pr = user.projectRoles.find(x => x.projectId === projectNo)
  if (!pr) {
    pr = { projectId: projectNo, roles: [], centerIds: [] }
    user.projectRoles.push(pr)
  }
  if (!pr.roles.includes(role)) pr.roles.push(role)
}

/**
 * 把一名成员写入研究团队
 *
 * 两个调用方，授权状态不同（这是**有意**的，不是不一致）：
 *   · 「研究团队 · 新增成员」→ `authStatus: '待授权'`，等 PI 审核授权分工
 *   · 「人员变更申请」机构审核通过 → 默认 `'已授权'`，机构已核过资质与权限
 *
 * 幂等：同一账号已在团队中则只更新角色 / 中心 / 授权活动，不重复插入。
 * @returns {{created: boolean, member: object}}
 */
export function upsertTeamMember(input, projectNo) {
  if (!projectNo) return null
  const account = input.account
  const user = userRows.find(u => u.account === account)
  const exist = teamRows.find(r => r.account === account && r.projectNo === projectNo)

  if (exist) {
    if (input.role) exist.role = input.role
    if (input.center) exist.center = input.center
    if (input.activities?.length) exist.activities = input.activities
    if (input.gcp) exist.gcp = input.gcp
    if (user && exist.authStatus === '已授权') syncProjectRole(user, exist.role, projectNo)
    return { created: false, member: exist }
  }

  const authStatus = input.authStatus || '已授权'
  let id = Date.now()
  while (teamRows.some(row => row.id === id)) id++
  const member = {
    id,
    projectNo,
    no: nextTeamNo(),
    account,
    name: input.name || user?.name || '',
    role: input.role || '',
    org: input.org || user?.company || '',
    contact: input.contact || user?.phone || '—',
    gcp: input.gcp || '',
    authStatus,
    authDate: authStatus === '已授权' ? todayISO() : '',
    center: input.center || '—',
    activities: Array.isArray(input.activities) ? input.activities : []
  }
  teamRows.push(member)
  if (user && member.authStatus === '已授权') syncProjectRole(user, member.role, projectNo)
  return { created: true, member }
}

/** 人员离职：把成员移出研究团队（授权痕迹由人员变更申请记录承担） */
export function removeTeamMember(account, projectNo) {
  if (!projectNo) return null
  const i = teamRows.findIndex(r => r.account === account && r.projectNo === projectNo)
  if (i < 0) return null
  return teamRows.splice(i, 1)[0]
}

export function teamRowsForProject(projectNo) {
  return projectNo ? teamRows.filter(row => row.projectNo === projectNo) : []
}
