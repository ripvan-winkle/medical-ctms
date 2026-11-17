/**
 * CTMS 角色与菜单权限矩阵（优化版 V2，2026-09-23 确认口径）
 *
 * ⚠️ **本文件是「角色 → 菜单权限」的唯一数据源**，由
 *    `CTMS角色菜单权限矩阵-优化版V2.xlsx` 转写而来。
 *    `modules.js` 的顶层模块可见性、各视图的 MENU_ROLES、`platformManagement.js` 的
 *    `rolePermissionTree` / `defaultRolePermissionKeys` **全部由这里派生**
 *    —— 要改权限只改这一处。
 *
 * perm 字符串：18 个字符，第 i 位对应 ROLE_LIST[i]，取值：
 *   E = 查看 √ + 编辑 √（该角色可写）
 *   V = 查看 √ + 编辑 —（页面本身没有写操作，所有角色都不可编辑）
 *   v = 查看 √ + 编辑 空（页面可写，但未授予该角色）
 *   . = 查看 空 + 编辑 空（不可见）
 *
 * ⚠️ 矩阵「使用说明」sheet 里的《角色权限数量汇总》是这 99 行的**计数校验和**，
 *    改动 MENUS 里的 perm 后必须重新核对（脚本见提交说明）。
 *    （2026-10-22 删除「启动管理 · 中心管理」后由 100 行降为 99 行，校验和已同步重算。）
 *
 * ⚠️ 其中 8 个菜单（`inheritedFrom` 有值的）**不在这版矩阵里** —— 是 09-22/23 及 10-21 新加的页面，
 *    按「跟随最相近菜单」继承权限（2026-09-23 决定）。矩阵下一版出来后再替换。
 */

/** 矩阵列顺序 —— perm 字符串的每一位对应这里的下标，**不要重排** */
export const ROLE_LIST = ['申办方', 'CRA', 'CRC', '国家局监察员', 'PI', 'Sub-I', '机构主任', '机构办秘书', '系统管理员', '执行护士', '伦理委员', '伦理秘书', '科研处', '药品管理员', '样本管理员', '资料管理员', '财务人员', '质控管理员']

/** 角色分组（矩阵「使用说明」的院外 / 院内划分） */
export const ROLE_GROUPS = {
  院外: ['申办方', 'CRA', 'CRC', '国家局监察员'],
  院内: ['PI', 'Sub-I', '机构主任', '机构办秘书', '系统管理员', '执行护士', '伦理委员',
    '伦理秘书', '科研处', '药品管理员', '样本管理员', '资料管理员', '财务人员', '质控管理员']
}

/** 模块顺序与标签（`key` = 菜单 key 的前缀，如 `startup.project-archive` → `startup`） *//**
 * 🔴 **校验和** —— 矩阵「使用说明」sheet 里《角色权限数量汇总》的原文数字。
 *    格式：`[项目外查看, 项目外编辑, 项目内查看, 项目内编辑]`。
 *
 * ⚠️ 改 `MENUS` 里的 perm 字符串后**必须重跑校验**（只统计 `inheritedFrom` 为空的 99 条，
 *    8 个继承菜单不计入）。校验逻辑见 `verifyMatrixChecksum()`。
 */
export const MATRIX_CHECKSUM = {
  '申办方': [8, 4, 22, 6], CRA: [4, 0, 46, 8], CRC: [3, 0, 48, 20],
  '国家局监察员': [6, 0, 72, 0], PI: [9, 2, 52, 18], 'Sub-I': [4, 0, 45, 12],
  '机构主任': [11, 1, 42, 7], '机构办秘书': [14, 8, 34, 12], '系统管理员': [19, 15, 80, 51],
  '执行护士': [3, 0, 26, 12], '伦理委员': [6, 0, 16, 2], '伦理秘书': [7, 0, 16, 2],
  '科研处': [9, 0, 80, 1], '药品管理员': [5, 2, 26, 8], '样本管理员': [3, 0, 19, 3],
  '资料管理员': [5, 2, 17, 5], '财务人员': [2, 0, 11, 6], '质控管理员': [4, 0, 69, 8]
}

/** 逐角色核对《角色权限数量汇总》—— 返回不一致的明细（空数组 = 全部对上） */
export function verifyMatrixChecksum() {
  const bad = []
  const rows = MENUS.filter((m) => !m.inheritedFrom)
  ROLE_LIST.forEach((role, i) => {
    const count = (mods) => rows.filter((m) => mods.includes(m.key.split('.')[0]) && 'VEv'.includes(m.perm[i]))
    const outerView = count(['project', 'platform']).length
    const outerEdit = rows.filter((m) => ['project', 'platform'].includes(m.key.split('.')[0]) && m.perm[i] === 'E').length
    const innerView = count(MODULE_ORDER.filter((k) => !['project', 'platform'].includes(k))).length
    const innerEdit = rows.filter((m) => !['project', 'platform'].includes(m.key.split('.')[0]) && m.perm[i] === 'E').length
    const actual = [outerView, outerEdit, innerView, innerEdit]
    const expected = MATRIX_CHECKSUM[role]
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      bad.push({ role, actual, expected })
    }
  })
  return bad
}

export const MODULE_ORDER = ['project', 'platform', 'workbench', 'startup', 'meeting', 'recruitment', 'subject', 'visit', 'followup', 'drug', 'sample', 'finance', 'quality', 'remote', 'safety', 'document', 'closing']
export const MODULE_LABEL = { project: '项目管理', platform: '系统平台', workbench: '工作台', startup: '启动管理', meeting: '会议管理', recruitment: '智能患者招募', subject: '试验参与者管理', visit: '访视管理', followup: '随访任务管理', drug: '药品管理', sample: '生物样本管理', finance: '财务管理', quality: '质控管理', remote: '远程监查', safety: '安全事件管理', document: '文档管理', closing: '阶段管理', 'drug-batch': '全院药品管理', 'finance-overview': '全院财务总览' }

/**
 * 全部菜单（19 项目外 + 89 项目内 = 108 条），**按界面显示顺序**排列。
 * 前 19 条是项目外（项目管理 / 系统平台），其余是项目内。
 */
export const MENUS = [
  // ---------- 项目外（19）----------
  { module: '项目管理', menu: '项目概览', key: 'project.overview', perm: 'VVVVVVVVVVVVVVVVVV' },
  { module: '项目管理', menu: '材料评审', key: 'project.intention', perm: 'E...E.vEE...v.....' },
  { module: '项目管理', menu: '立项申请', key: 'project.application', perm: 'E...v.vEE.vvv.....' },
  { module: '项目管理', menu: '立项资料', key: 'project.documents', perm: 'EvvvvvvEEvvvvvvE.v' },
  { module: '项目管理', menu: '立项审批', key: 'project.approval', perm: '...vE.EEE.vvvE....' },
  { module: '项目管理', menu: '退回修改', key: 'project.returned', perm: 'E...v.vEE..vv.....' },
  { module: '项目管理', menu: '项目列表', key: 'project.project', perm: 'vvvvvvvvEvvvvvvvvv' },
  { module: '项目管理', menu: '资料清单模板', key: 'project.checklist', perm: '......vEE......E..' },
  { module: '项目管理', menu: '立项批件', key: 'project.certificate', perm: 'VV.VVVVVV.VVV..V..' },
  { module: '项目管理', menu: '流程配置', key: 'project.workflow', perm: '......vvE.........' },
  { module: '项目管理', menu: '统计报表', key: 'project.report', perm: 'V..VV.VVV...V....V' },
  { module: '系统平台', menu: '角色管理', key: 'platform.role', perm: '........E.........' },
  { module: '系统平台', menu: '用户管理', key: 'platform.user', perm: '........E.........' },
  { module: '系统平台', menu: '公司管理', key: 'platform.company', perm: '.......EE.........' },
  { module: '系统平台', menu: '数据字典', key: 'platform.dictionary', perm: '.......vE.........' },
  { module: '系统平台', menu: '药品字典', key: 'platform.drugDictionary', perm: '........E....E....' },
  { module: '系统平台', menu: '研究中心', key: 'platform.clinicalCenter', perm: '.......EE.........' },
  { module: '系统平台', menu: '消息提醒', key: 'platform.message', perm: '........E.........' },
  { module: '系统平台', menu: '日志管理', key: 'platform.log', perm: '........V.........' },
  // ---------- 项目内（88 = 矩阵 80 + 继承 8）----------
  { module: '工作台', menu: '工作台', key: 'workbench.overview', perm: 'VVVVVVVVVVVVVVVVVV' },
  { module: '启动管理', menu: '项目档案', key: 'startup.project-archive', perm: 'vvvvvvvEEvvvvvvEvv' },
  { module: '启动管理', menu: '方案与研究设计', key: 'startup.protocol-design', perm: 'EvvvEvvvEvvvvvvv.v' },
  { module: '启动管理', menu: '人员变更申请', key: 'startup.personnel-change', perm: '.vvvEvvEEv..v..v.v', inheritedFrom: 'startup.study-team' },
  { module: '启动管理', menu: '研究团队', key: 'startup.study-team', perm: '.vvvEvvEEv..v..v.v' },
  { module: '启动管理', menu: '机构审查', key: 'startup.institution-review', perm: 'v..vvvEEE.vvv..v.v' },
  { module: '启动管理', menu: '伦理审查', key: 'startup.ethics-review', perm: 'v.vvvvvEE.EEv..v.v' },
  { module: '启动管理', menu: '遗传办审批', key: 'startup.hgrac-approval', perm: 'v..vv.vEE.vvE..v.v' },
  { module: '启动管理', menu: '合同与预算', key: 'startup.contract-budget', perm: 'E..vv.EEE.vvv..vEv' },
  { module: '启动管理', menu: '启动准备与启动会', key: 'startup.startup-prep', perm: 'v.EvEvEEE...v..v.v' },
  { module: '启动管理', menu: '审计留痕', key: 'startup.audit', perm: '...VV.VVV..VV..V.V' },
  // 会议管理（2026-10-21 新增）：所有会议的独立台账；启动会已从启动准备页迁移至此。
  // 尚未纳入矩阵 ⇒ 按「跟随最相近菜单」继承「启动准备与启动会」的权限（不计入校验和）。
  { module: '会议管理', menu: '会议台账', key: 'meeting.list', perm: 'v.EvEvEEE...v..v.v', inheritedFrom: 'startup.startup-prep' },
  { module: '智能患者招募', menu: '患者筛选工作台', key: 'recruitment.screening', perm: '..E.vv..E...v.....' },
  { module: '智能患者招募', menu: '待我审核', key: 'recruitment.review', perm: '..E.EE..E...v.....' },
  { module: '智能患者招募', menu: '我推荐的患者', key: 'recruitment.mine', perm: '..E.Ev..E...v.....' },
  { module: '智能患者招募', menu: '方案信息', key: 'recruitment.protocol', perm: 'VVVVVVV.V...V....V' },
  { module: '智能患者招募', menu: '纳排标准维护', key: 'recruitment.criteria', perm: '........E...v.....' },
  { module: '智能患者招募', menu: '匹配引擎', key: 'recruitment.engine', perm: '........E...v.....' },
  { module: '智能患者招募', menu: '数据概览', key: 'recruitment.overview', perm: '..VVVVV.V...V....V' },
  { module: '智能患者招募', menu: '审计留痕', key: 'recruitment.audit', perm: '...V....V...V....V' },
  // 2026-10-24 新增：项目外顶级模块（全院药品发放 / 全院财务总览）。
  // 未进矩阵，跟随最相近菜单（药品发放 / 经费管理）的权限，不计入校验和。
  { module: '全院药品发放', menu: '全院药品发放', key: 'drug-batch.overview', perm: '..vv....EE..vE...v', inheritedFrom: 'drug.dispense' },
  { module: '全院财务总览', menu: '全院财务总览', key: 'finance-overview.overview', perm: 'vv.vv.vvE...v...E.', inheritedFrom: 'finance.fund' },
  { module: '试验参与者管理', menu: '试验参与者总览', key: 'subject.overview', perm: '.VVVVVVVVVV.VVV..V' },
  { module: '试验参与者管理', menu: '试验参与者档案', key: 'subject.subjects', perm: '.vEvEE..EEv.vvv..v' },
  { module: '试验参与者管理', menu: '入组计划', key: 'subject.enrollment', perm: '.vEvEE..Ev..v....v' },
  { module: '试验参与者管理', menu: '退出与脱落', key: 'subject.exit', perm: '.VVVVV..VV..V....V' },
  { module: '试验参与者管理', menu: '筛选入组分析', key: 'subject.funnel', perm: '.VVVVVV.V...V....V' },
  { module: '试验参与者管理', menu: '审计留痕', key: 'subject.audit', perm: '.VVVVV..V...V....V' },
  { module: '访视管理', menu: '访视总览', key: 'visit.overview', perm: '.vEvEEvvEEv.vvv..v' },
  { module: '访视管理', menu: '访视计划', key: 'visit.schedule', perm: '.vEvEE..EE..vvv..v' },
  { module: '访视管理', menu: '试验参与者访视日历', key: 'visit.calendar', perm: '.vEvEE..EE..vvv..v' },
  { module: '访视管理', menu: '试验参与者轨迹', key: 'visit.timeline', perm: '.vEvEE..EE..vvv..v' },
  { module: '访视管理', menu: '依从性分析', key: 'visit.compliance', perm: '.VVVVVV.VV..V....V' },
  { module: '访视管理', menu: '时间窗规则', key: 'visit.windowRule', perm: '.vvvvv..E...v....v' },
  { module: '访视管理', menu: '访视活动项', key: 'visit.activity', perm: '.vEvvv..EE..v....v' },
  { module: '访视管理', menu: '方案版本与访视组', key: 'visit.config', perm: '.vvvvv..E...v....v' },
  // 2026-10-22 新增：临床一期访视（小时制）。未进矩阵，跟随「方案版本与访视组」权限（不计入校验和）。
  { module: '访视管理', menu: '临床一期访视', key: 'visit.phase1', perm: '.vvvvv..E...v....v', inheritedFrom: 'visit.config' },
  { module: '访视管理', menu: '审计留痕', key: 'visit.audit', perm: '.VVVVV..V...V....V' },
  // 随访任务管理（2026-10-22 新增）：与访视管理同级，分计划内 / 计划外。
  // 未进矩阵，跟随「访视计划」权限（不计入校验和）。
  { module: '随访任务管理', menu: '计划内随访', key: 'followup.planned', perm: '.vEvEE..EE..vvv..v', inheritedFrom: 'visit.schedule' },
  { module: '随访任务管理', menu: '计划外随访', key: 'followup.unplanned', perm: '.vEvEE..EE..vvv..v', inheritedFrom: 'visit.schedule' },
  { module: '药品管理', menu: '药品总览', key: 'drug.overview', perm: '.VVVVVVVVV..VV...V' },
  { module: '药品管理', menu: '包装规格备案', key: 'drug.packaging', perm: '...v....E...vE...v', inheritedFrom: 'drug.receive' },
  { module: '药品管理', menu: '设盲包装', key: 'drug.blinding', perm: '...v....E...vE...v', inheritedFrom: 'drug.receive' },
  { module: '药品管理', menu: '药品接收', key: 'drug.receive', perm: '...v....E...vE...v' },
  { module: '药品管理', menu: '库存管理', key: 'drug.inventory', perm: '.vvvvvvvEv..vE...v' },
  { module: '药品管理', menu: '药品发放', key: 'drug.dispense', perm: '..vv....EE..vE...v' },
  { module: '药品管理', menu: '药品回收', key: 'drug.recover', perm: '..Ev....EE..vE...v' },
  { module: '药品管理', menu: '药品退回', key: 'drug.return', perm: '...v....E...vE...v' },
  { module: '药品管理', menu: '药品预警', key: 'drug.warning', perm: '.VVVVV..VV..VV...V' },
  { module: '药品管理', menu: '药品隔离', key: 'drug.isolate', perm: '...v....E...vE...v' },
  { module: '药品管理', menu: '质检报告', key: 'drug.report', perm: '...v..v.E...vE...v' },
  { module: '药品管理', menu: '审计留痕', key: 'drug.audit', perm: '...V....V...VV...V' },
  { module: '生物样本管理', menu: '样本概览', key: 'sample.overview', perm: '.VVVVVVVVV..V.V..V' },
  { module: '生物样本管理', menu: '样本台账', key: 'sample.inventory', perm: '.vEvvE.vEE..v.E..v' },
  { module: '生物样本管理', menu: '流转追溯', key: 'sample.chain', perm: '.VVVVVV.VV..V.V..V' },
  { module: '生物样本管理', menu: '剩余样本处置', key: 'sample.disposal', perm: '..vvE...E...v.E..v' },
  { module: '生物样本管理', menu: '人类遗传资源合规', key: 'sample.compliance', perm: '.vEvvE.vEE..v.E..v', inheritedFrom: 'sample.inventory' },
  { module: '生物样本管理', menu: '信息对外提供', key: 'sample.export', perm: '.vEvvE.vEE..v.E..v', inheritedFrom: 'sample.inventory' },
  { module: '生物样本管理', menu: '审计留痕', key: 'sample.audit', perm: '...V....V...V.V..V' },
  { module: '财务管理', menu: '合同管理', key: 'finance.contract', perm: 'vv.vv.vvE...v...E.' },
  { module: '财务管理', menu: '合同审批', key: 'finance.contract-approval', perm: '......EvE...v...E.' },
  { module: '财务管理', menu: '经费管理', key: 'finance.fund', perm: 'vv.vv.vvE...v...E.' },
  { module: '财务管理', menu: '经费科目', key: 'finance.subject', perm: '......v.E...v...E.' },
  { module: '财务管理', menu: '支出审批', key: 'finance.expense-approval', perm: '......E.E...v...E.' },
  { module: '财务管理', menu: '审计留痕', key: 'finance.audit', perm: '...V..V.V...V...V.' },
  { module: '质控管理', menu: '质控总览', key: 'quality.overview', perm: 'VVVVVVVVV...VVV..V' },
  { module: '质控管理', menu: '质控任务', key: 'quality.tasks', perm: '.E.vvv..E...v....E' },
  { module: '质控管理', menu: '质控计划', key: 'quality.plans', perm: '...v....E...v....E' },
  { module: '质控管理', menu: '监查记录', key: 'quality.monitoring', perm: '.E.vvv..E...v....E', inheritedFrom: 'quality.tasks' },
  { module: '质控管理', menu: '稽查记录', key: 'quality.auditRecord', perm: '.E.vvv..E...v....E', inheritedFrom: 'quality.tasks' },
  { module: '质控管理', menu: '问题台账', key: 'quality.issues', perm: 'VVVVVVVVV...VVV..V' },
  { module: '质控管理', menu: '整改跟踪', key: 'quality.tracking', perm: '.EEvEE..E...vEE..E' },
  { module: '质控管理', menu: '质控分析', key: 'quality.stats', perm: 'VV.VV.VVV...V....V' },
  { module: '质控管理', menu: '问题配置', key: 'quality.problemConfig', perm: '...v....E...v....E' },
  { module: '质控管理', menu: 'SOP 与 Checklist', key: 'quality.sop', perm: '...v....E...v..v.E' },
  { module: '质控管理', menu: '检查项字典', key: 'quality.auditChecklist', perm: '...v....E...v....E', inheritedFrom: 'quality.problemConfig' },
  { module: '质控管理', menu: '审计留痕', key: 'quality.audit', perm: '...V..VVV...V....V' },
  { module: '远程监查', menu: '监查工作台', key: 'remote.overview', perm: '.VVV..VVV...V....V' }, 
  { module: '远程监查', menu: '监查申请', key: 'remote.applications', perm: '.E.v..EEE...v....E' },
  { module: '远程监查', menu: '远程访视', key: 'remote.visits', perm: '.E.v....E...v....E' },
  { module: '远程监查', menu: '病历查看', key: 'remote.medical', perm: '.V.V....V...V....V' },
  { module: '远程监查', menu: '研究者文件夹', key: 'remote.investigator', perm: '.EEv....E...v..E.v' },
  { module: '远程监查', menu: '试验参与者文件夹', key: 'remote.subject', perm: '.EEv....E...v..E.v' },
  { module: '远程监查', menu: '操作留痕', key: 'remote.logs', perm: '.VVV..VVV...V....V' },
  { module: '安全事件管理', menu: '安全事件总览', key: 'safety.overview', perm: 'VVVVVVVVVVVVVV...V' },
  { module: '安全事件管理', menu: '事件台账', key: 'safety.events', perm: 'EEEvEEvvEEvvvv...v' },
  { module: '安全事件管理', menu: 'SAE 上报时效', key: 'safety.sae', perm: 'EvEvEE.EEEvvv....v' },
  { module: '安全事件管理', menu: 'SUSAR / DSUR', key: 'safety.susar', perm: 'EvvvEvvEE.Evv....v' },
  { module: '安全事件管理', menu: '审计留痕', key: 'safety.audit', perm: 'V..VVVV.V..VV....V' },
  { module: '安全事件管理', menu: '报告模板', key: 'safety.reportTemplate', perm: 'v..vvv..E...v....v' },
  { module: '文档管理', menu: '文件管理', key: 'document.files', perm: 'vvEvEEvEEEvEvvvEvv' },
  { module: '文档管理', menu: '权限配置', key: 'document.permission', perm: '........E......E.v', inheritedFrom: 'document.files' },
  { module: '文档管理', menu: '审计留痕', key: 'document.audit', perm: '...V..VVV..VV..V.V' },
  { module: '阶段管理', menu: '项目阶段管理', key: 'closing.stage', perm: 'EEEvEvEEE.vvvvvEvE' },
  { module: '阶段管理', menu: '审计留痕', key: 'closing.audit', perm: '...V..VVV...V..V.V' },
]

/** 菜单 key → 模块 key */
export const MENU_MODULE = Object.fromEntries(MENUS.map(m => [m.key, m.key.split('.')[0]]))
/** 菜单 key → 菜单名 */
export const MENU_LABEL = Object.fromEntries(MENUS.map(m => [m.key, m.menu]))
/** 菜单 key → perm 字符串 */
export const MENU_PERM = Object.fromEntries(MENUS.map(m => [m.key, m.perm]))
/** 模块 key → 该模块下的菜单 key 列表（按显示顺序） */
export const MODULE_MENUS = (() => {
  const map = {}
  for (const m of MENUS) (map[m.key.split('.')[0]] ||= []).push(m.key)
  return map
})()

/** 某角色在某菜单上的权限：'edit' | 'view' | '' */
export function permOf(menuKey, role) {
  const i = ROLE_LIST.indexOf(role)
  const t = MENU_PERM[menuKey]
  if (i < 0 || !t) return ''
  const ch = t[i]
  if (ch === 'E') return 'edit'
  if (ch === 'V' || ch === 'v') return 'view'
  return ''
}

/** 该角色能否查看某菜单 */
export function canView(menuKey, role) {
  return permOf(menuKey, role) !== ''
}

/** 该角色能否编辑某菜单（`V` = 页面本身无写操作，一律 false） */
export function canEdit(menuKey, role) {
  return permOf(menuKey, role) === 'edit'
}

/** 某模块下该角色可查看的菜单 key（按显示顺序） */
export function visibleMenusOfModule(moduleKey, role) {
  return (MODULE_MENUS[moduleKey] || []).filter(k => canView(k, role))
}

/** 该角色可见的模块 key（模块下任一菜单可查看 ⇒ 模块可见），按 MODULE_ORDER 排序 */
export function visibleModulesOf(role) {
  return MODULE_ORDER.filter(m => visibleMenusOfModule(m, role).length > 0)
}

/** 该角色在某模块下是否可编辑任一菜单 */
export function canEditModule(moduleKey, role) {
  return (MODULE_MENUS[moduleKey] || []).some(k => canEdit(k, role))
}
