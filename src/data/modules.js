import { ROLE_LIST, MODULE_ORDER, visibleModulesOf, visibleMenusOfModule, canView } from './roleMenuMatrix.js'

import { recruitmentMenuRoles } from './sidebarMenus.js'

export function canAccessHospitalRecruitment(role) {
  return ROLE_LIST.includes(role) ? canView('recruitment.screening', role) : recruitmentMenuRoles.screening.includes(role)
}

export const platformNavItems = [
  { key: 'system-home', label: '系统首页', path: '/system-home' },
  { key: 'access-scope-demo', label: '权限与数据范围对照', path: '/access-scope-demo' },
  { key: 'org-overview', label: '机构总览', path: '/org-overview' },
  { key: 'my', label: '我的工作台', path: '/my' },
  { key: 'project', label: '项目管理', path: '/project' },
  { key: 'recruitment', label: '智能招募', path: '/recruitment' },
  { key: 'platform', label: '系统平台', path: '/platform' },
  // 全院药品批量发放：跨项目药品总览与多项目批量发药，独立于单一项目工作区
  { key: 'drug-batch', label: '全院药品管理', path: '/drug-batch' },
  // 全院财务总览：跨项目经费总貌，独立于单一项目工作区
  { key: 'finance-overview', label: '全院财务总览', path: '/finance-overview' },
  { key: 'institution-templates', label: '机构表单模板', path: '/institution-templates' },
  { key: 'archive-completeness', label: '归档材料查验', path: '/archive-completeness' },
  { key: 'audit', label: '审计留痕', path: '/audit' },
]

export const projectWorkspaceModules = [
  // 工作台置于最左侧：进入项目后的第一站，按角色聚合待办与关键指标
  { key: 'workbench', label: '工作台', segment: 'workbench' },
  { key: 'startup', label: '启动管理', segment: 'startup' },
  // 会议管理：所有会议（含启动会）的统一台账，启动会已从启动准备页迁移至此
  { key: 'meeting', label: '会议管理', segment: 'meeting' },
  // 2026-10-26 恢复：项目内招募（在项目上下文里筛选→入组本项目的候选）
  // 与项目外 /recruitment 是两套：那边不依赖项目，审核通过时才选项目
  { key: 'recruitment', label: '智能患者招募', segment: 'recruitment' },
  { key: 'subject', label: '试验参与者管理', segment: 'subject' },
  { key: 'visit', label: '访视管理', segment: 'visit' },
  // 随访任务管理：与访视管理同级，分计划内 / 计划外；原访视管理里的随访暂时保留
  { key: 'followup', label: '随访任务管理', segment: 'followup' },
  { key: 'drug', label: '药品管理', segment: 'drug' },
  { key: 'sample', label: '生物样本管理', segment: 'sample' },
  { key: 'finance', label: '财务管理', segment: 'finance' },
  { key: 'quality', label: '质控管理', segment: 'quality' },
  { key: 'remote', label: '远程监查', segment: 'remote' },
  { key: 'safety', label: '安全事件管理', segment: 'safety' },
  { key: 'document', label: '文档管理', segment: 'document' },
  { key: 'closing', label: '阶段管理', segment: 'closing' },

]

/**
 * 顶层模块可见性 —— 由 `roleMenuMatrix.js`（权限矩阵 V2）派生
 *
 * 规则：**模块下只要有任一菜单对该角色可查看，该模块就可见**。
 * 18 个矩阵角色走矩阵；原型保留的 9 个角色（不在这版矩阵里）沿用原口径。
 *
 * ⚠️ 原先这里是一张手写的 `roleModules` 表，与「角色管理」的角色名单长期不同步
 *    （表里有 24 个角色、角色管理里也是 24 个，但两边名字/口径已经对不上）。
 *    2026-09-23 起矩阵角色改为派生 —— 改权限只改 `roleMenuMatrix.js`。
 */

/**
 * 原型保留角色（**不在这版矩阵里**）的模块可见范围 —— 口径与矩阵引入前一致，未改动。
 * 等矩阵下一版覆盖这些角色后应删除本表。
 */
const LEGACY_ROLE_MODULES = {
  '业务管理员': ['project', 'platform', 'workbench', 'startup', 'meeting', 'recruitment', 'subject', 'visit', 'followup',
    'drug', 'sample', 'finance', 'quality', 'remote', 'safety', 'document', 'closing'],
  // 安全审计员需要进入「结案管理」做留痕审查，但其子菜单只开放「审计留痕」，
  // 业务页面（试验参与者 / 访视等）对其不可见 —— 见各视图的 legacyMenuRoles。
  // ⚠️ 2026-10-21「智能患者招募」移出工作区，改由 getFilteredPlatformNav 过滤，
  //    故不再出现在这张**项目内**模块表里。
  '安全审计员': ['workbench', 'document', 'closing', 'recruitment'],
  '专业组长': ['workbench', 'project', 'startup', 'meeting', 'quality', 'document'],
  '医学部': ['workbench', 'project', 'meeting', 'safety', 'quality', 'document'],
  '伦理主任委员': ['workbench', 'project', 'startup', 'meeting', 'document'],
  'PM': ['workbench', 'meeting', 'recruitment', 'subject', 'visit', 'followup', 'drug', 'sample', 'finance', 'quality',
    'safety', 'document', 'closing', 'startup'],
  'QC': ['workbench', 'subject', 'visit', 'followup', 'quality', 'remote', 'sample', 'document', 'closing', 'startup', 'meeting'],
  '数据管理员': ['workbench', 'subject', 'visit', 'followup', 'safety', 'sample', 'quality', 'document', 'closing', 'meeting'],
  '法务': ['workbench', 'project', 'finance', 'document']
}

/** 该角色可见的模块 key（矩阵角色走矩阵，保留角色走原表） */
export function allowedModuleKeys(role) {
  if (!role) return MODULE_ORDER.slice()
  return ROLE_LIST.includes(role) ? visibleModulesOf(role) : (LEGACY_ROLE_MODULES[role] || [])
}

export function getFilteredModules(role) {
  const allowed = allowedModuleKeys(role)
  return projectWorkspaceModules.filter(m => allowed.includes(m.key))
}

/**
 * 项目外顶部导航（项目管理 / 系统平台 / 智能患者招募）的按角色过滤。
 *
 * ⚠️ 矩阵里这几个模块是有权限的（如「系统平台」只对系统管理员 / 机构办秘书 / 药品管理员开放），
 *    但原型此前**从不按角色过滤** —— 任何角色都能看到前两个入口。
 *    保留角色（9 个）不限制，维持原行为。
 */
export function getFilteredPlatformNav(role) {
  const permitted = platformNavItems.filter(item => {
    if (item.key === 'system-home') return role === '系统管理员'
    if (item.key === 'recruitment') return canAccessHospitalRecruitment(role)
    return true
  })
  if (!role || !ROLE_LIST.includes(role)) return permitted
  return permitted.filter(item => item.key === 'system-home' || ['my', 'audit', 'institution-templates', 'archive-completeness', 'org-overview', 'access-scope-demo'].includes(item.key) || visibleMenusOfModule(item.key, role).length > 0)
}

// 保留旧导出名，平台级导航含项目管理、系统平台与智能患者招募。
export const navItems = platformNavItems

const commonActions = ['查看', '编辑']

export const modules = {
  project: {
    title: '项目管理',
    subtitle: '临床试验项目全生命周期与审批流程管理',
    sidebar: ['项目总览', '材料评审管理', '立项申请', '立项资料管理', '立项审批', '审批退回处理', '项目阶段管理', '流程自定义配置', '立项批件管理', '立项统计导出'],
    stats: [
      ['在研项目', 36, '较上月 +3'], ['待审批', 8, '今日新增 2'], ['实施阶段', 21, '占比 58.3%'], ['即将关中心', 5, '30 天内']
    ],
    filters: ['项目名称', '项目编号', '项目阶段', '申办方'],
    columns: [
      ['projectNo','项目编号',130], ['name','项目名称',260], ['sponsor','申办方',180], ['phase','项目阶段',120], ['pi','主要研究者',110], ['start','立项日期',120], ['status','状态',100]
    ],
    rows: [
      {projectNo:'CTMS-2026-001',name:'评价CT-101治疗晚期实体瘤的I期临床试验',sponsor:'华**医药有限公司',phase:'实施阶段',pi:'钱某',start:'2026-06-18',status:'进行中'},
      {projectNo:'CTMS-2026-002',name:'ABX-102联合标准治疗的随机对照研究',sponsor:'益诺生物技术',phase:'立项阶段',pi:'秦某',start:'2026-07-03',status:'待审批'},
      {projectNo:'CTMS-2026-003',name:'新型抗凝药在房颤患者中的安全性研究',sponsor:'明泰医药',phase:'实施阶段',pi:'蒋某',start:'2026-04-26',status:'进行中'},
      {projectNo:'CTMS-2026-004',name:'CT-201用于复发难治淋巴瘤的多中心研究',sponsor:'融远制药',phase:'关中心阶段',pi:'韩某',start:'2025-11-12',status:'关中心'},
      {projectNo:'CTMS-2026-005',name:'疫苗V21免疫原性与安全性临床试验',sponsor:'新源生物',phase:'实施阶段',pi:'李某',start:'2026-02-20',status:'进行中'}
    ],
    actions: commonActions
  },
  recruitment: {
    title: '智能患者招募',
    subtitle: '基于纳排条件与院内数据的智能筛选和候选患者推荐',
    sidebar: ['招募看板', '纳排条件配置', '结构化条件录入', '条件逻辑表达式', 'HIS智能招募引擎', '数据源监听', '潜在试验参与者推荐', 'PI审核推送', '患者隐私保护', '标准入排条件模板'],
    stats: [['今日新增候选', 42, '来自 HIS/LIS'], ['待 PI 审核', 17, '高匹配 9'], ['本月入组', 28, '目标完成 70%'], ['平均匹配度', '87%', '较上周 +2.6%']],
    filters: ['项目名称', '匹配等级', '审核状态', '患者来源'],
    columns: [['candidate','候选编号',130],['project','项目',250],['source','来源',100],['age','年龄',80],['diagnosis','主要诊断',190],['score','匹配度',100],['reason','匹配摘要',260],['status','审核状态',100]],
    rows: [
      {candidate:'P-20260903-01',project:'CT-101晚期实体瘤I期',source:'住院',age:58,diagnosis:'非小细胞肺癌',score:'96%',reason:'年龄、诊断、肝肾功能均满足',status:'待PI审核'},
      {candidate:'P-20260903-02',project:'CT-201淋巴瘤多中心研究',source:'门诊',age:46,diagnosis:'弥漫大B细胞淋巴瘤',score:'91%',reason:'既往治疗线数符合，血常规满足',status:'已推送'},
      {candidate:'P-20260903-03',project:'新型抗凝药房颤研究',source:'住院',age:71,diagnosis:'非瓣膜性房颤',score:'88%',reason:'CHA2DS2-VASc评分符合',status:'待确认'},
      {candidate:'P-20260903-04',project:'CT-101晚期实体瘤I期',source:'检验',age:63,diagnosis:'结直肠癌',score:'82%',reason:'诊断符合，需核对既往用药',status:'补充资料'}
    ],
    actions: ['查看匹配', '推送PI']
  },
  subject: {
    title: '试验参与者管理',
    subtitle: '试验参与者从筛选、入组、给药、随访到结束的状态管理',
    sidebar: ['试验参与者列表', '试验参与者添加', '状态变更', '状态筛选查询', '入组数量提醒', '数据导入'],
    stats: [['全部试验参与者', 286, '6 个项目'], ['筛选中', 31, '本周 +8'], ['已入组', 178, '入组率 62.2%'], ['随访中', 64, '今日访视 12']],
    filters: ['姓名/筛选号', '项目名称', '试验参与者状态', '研究中心'],
    columns: [['screenNo','筛选号',120],['name','姓名',100],['project','项目',220],['hospitalNo','住院号',120],['group','分组',90],['status','当前状态',100],['visit','当前访视',120],['updated','最近更新',150]],
    rows: [
      {screenNo:'S001-018',name:'张**',project:'CT-101晚期实体瘤I期',hospitalNo:'ZY2****0817021',group:'A组',status:'给药中',visit:'C2D1',updated:'2026-09-03 08:22'},
      {screenNo:'S001-019',name:'李**',project:'CT-101晚期实体瘤I期',hospitalNo:'ZY2****0821008',group:'A组',status:'随访',visit:'安全随访',updated:'2026-09-02 16:41'},
      {screenNo:'S002-006',name:'孙**',project:'新型抗凝药房颤研究',hospitalNo:'ZY2****0316',group:'试验组',status:'入组',visit:'基线访视',updated:'2026-09-03 07:55'},
      {screenNo:'S004-031',name:'周**',project:'CT-201淋巴瘤多中心研究',hospitalNo:'ZY2****0937',group:'B组',status:'结束',visit:'研究结束',updated:'2026-08-28 14:10'}
    ],
    actions: ['查看档案', '变更状态']
  },
  visit: {
    title: '访视管理',
    subtitle: '项目访视计划、活动项、时间窗与计划外访视管理',
    sidebar: ['试验参与者访视日历', '访视活动项', '超窗预警', '计划外访视', '访视版本配置', '访视组设置', '临床一期访视'],
    stats: [['今日访视', 18, '已完成 11'], ['未来7天', 76, '覆盖 42 人'], ['即将超窗', 9, '24小时内 3'], ['已超窗', 4, '需跟进']],
    filters: ['项目名称', '试验参与者', '访视阶段', '时间窗状态'],
    columns: [['date','计划日期',120],['subject','试验参与者',100],['project','项目',230],['visit','访视名称',130],['window','时间窗',120],['owner','责任CRC',100],['status','状态',100],['alert','预警',120]],
    rows: [
      {date:'2026-09-03',subject:'S001-018',project:'CT-101晚期实体瘤I期',visit:'C2D1','window':'±1天',owner:'赵某',status:'进行中',alert:'正常'},
      {date:'2026-09-03',subject:'S002-006',project:'新型抗凝药房颤研究',visit:'基线访视','window':'0天',owner:'吴某',status:'待完成',alert:'今日到期'},
      {date:'2026-09-04',subject:'S001-019',project:'CT-101晚期实体瘤I期',visit:'安全随访','window':'±3天',owner:'赵某',status:'待访视',alert:'正常'},
      {date:'2026-09-01',subject:'S003-014',project:'疫苗V21临床试验',visit:'D28','window':'±2天',owner:'施某',status:'未完成',alert:'已超窗'}
    ],
    actions: ['查看任务', '登记访视']
  },
  drug: {
    title: '药品管理',
    subtitle: '试验药品接收、库存、发放、回收、退回与预警闭环管理',
    sidebar: ['药品总览', '药品接收', '库存管理', '药品发放', '药品回收', '药品退回', '药品预警', '药品隔离', '质检报告'],
    stats: [['库存批次', 24, '6 个项目'], ['低库存', 3, '需补货'], ['近效期', 5, '90 天内'], ['今日发放', 16, '12 名试验参与者']],
    filters: ['药品名称', '项目名称', '批号', '库存状态'],
    columns: [['drug','药品名称',180],['project','项目',210],['batch','批号',120],['expire','有效期',110],['location','库存位置',130],['stock','可用库存',100],['locked','隔离数量',100],['status','状态',100]],
    rows: [
      {drug:'CT-101 50mg',project:'CT-101晚期实体瘤I期',batch:'KX260501',expire:'2027-05-31',location:'GCP药房-A01',stock:128,locked:0,status:'正常'},
      {drug:'CT-101 100mg',project:'CT-101晚期实体瘤I期',batch:'KX260422',expire:'2026-11-30',location:'GCP药房-A02',stock:26,locked:0,status:'近效期'},
      {drug:'ABX-102',project:'ABX-102随机对照研究',batch:'AB260701',expire:'2028-06-30',location:'GCP药房-B03',stock:8,locked:0,status:'低库存'},
      {drug:'CT-201',project:'CT-201淋巴瘤多中心研究',batch:'RC251201',expire:'2027-12-01',location:'隔离区-Q02',stock:0,locked:12,status:'已隔离'}
    ],
    actions: ['库存详情', '出入库']
  },
  finance: {
    title: '财务管理',
    subtitle: '合同、经费科目、入账、支出与项目财务统计',
    sidebar: ['财务总览', '合同管理', '经费科目管理', '经费入账', '经费支出', '项目财务统计'],
    stats: [['合同总额', '¥1,286万', '在执行 18 份'], ['累计到账', '¥936万', '到账率 72.8%'], ['累计支出', '¥512万', '本月 ¥47万'], ['待审批支出', '¥18.6万', '12 笔']],
    filters: ['项目名称', '费用类型', '审批状态', '发生日期'],
    columns: [['date','日期',110],['project','项目',230],['type','收支类型',110],['subject','费用科目',150],['amount','金额',120],['counterparty','往来单位/人员',180],['status','状态',100]],
    rows: [
      {date:'2026-09-02',project:'CT-101晚期实体瘤I期',type:'经费入账',subject:'申办方首付款',amount:'¥500,000',counterparty:'华创医药',status:'已入账'},
      {date:'2026-09-01',project:'新型抗凝药房颤研究',type:'经费支出',subject:'试验参与者补贴',amount:'¥18,600',counterparty:'试验参与者补贴批次09',status:'待审批'},
      {date:'2026-08-29',project:'CT-201淋巴瘤多中心研究',type:'经费支出',subject:'研究者观察费',amount:'¥64,000',counterparty:'心血管研究团队',status:'已支付'},
      {date:'2026-08-28',project:'疫苗V21临床试验',type:'经费入账',subject:'二期进度款',amount:'¥300,000',counterparty:'新源生物',status:'已入账'}
    ],
    actions: ['查看凭证', '审批']
  },
  quality: {
    title: '质控管理',
    subtitle: '质控计划、任务、问题跟踪、监查稽查与统计分析',
    sidebar: ['质控总览', '质控计划', '质控核查', '问题配置', '质控任务', '问题跟踪', '质控报告', '监查稽查', '质控分析'],
    stats: [['本月质控任务', 24, '完成 17'], ['开放问题', 36, '重大 4'], ['逾期问题', 7, '最长 5 天'], ['整改完成率', '81.4%', '较上月 +4.2%']],
    filters: ['项目名称', '问题等级', '整改状态', '责任人'],
    columns: [['issueNo','问题编号',120],['project','项目',220],['level','等级',90],['content','问题内容',260],['owner','责任人',100],['due','整改期限',120],['status','状态',100]],
    rows: [
      {issueNo:'QC-260903-01',project:'CT-101晚期实体瘤I期',level:'重大',content:'原始病历与CRF中既往用药日期不一致',owner:'赵某',due:'2026-09-05',status:'整改中'},
      {issueNo:'QC-260902-07',project:'新型抗凝药房颤研究',level:'一般',content:'知情同意签署日期缺少研究者确认',owner:'吴某',due:'2026-09-06',status:'待回复'},
      {issueNo:'QC-260831-12',project:'疫苗V21临床试验',level:'提示',content:'访视记录上传延迟超过24小时',owner:'施某',due:'2026-09-03',status:'已逾期'},
      {issueNo:'QC-260829-03',project:'CT-201淋巴瘤多中心研究',level:'一般',content:'药品回收记录数量需复核',owner:'褚某',due:'2026-09-02',status:'已关闭'}
    ],
    actions: ['查看问题', '跟踪整改']
  },
  remote: {
    title: '远程监查',
    subtitle: '远程监查申请、脱敏病历查看、文件访问与操作留痕',
    sidebar: ['监查工作台', '监查申请', '病历查看', '操作留痕', '水印功能', '国家局权限', '研究者文件夹', '试验参与者文件夹', '数据脱敏', '时间窗限制', '权限分级'],
    stats: [['有效监查授权', 9, 'CRA 7 / 核查 2'], ['今日查阅', 48, '病历/报告'], ['即将到期授权', 3, '7 天内'], ['异常访问', 0, '近 30 天']],
    filters: ['项目名称', '申请人', '授权状态', '访问时间'],
    columns: [['requestNo','申请编号',130],['project','项目',220],['applicant','申请人',110],['role','角色',100],['range','授权范围',200],['period','授权期限',190],['status','状态',100]],
    rows: [
      {requestNo:'RM-20260901-01',project:'CT-101晚期实体瘤I期',applicant:'孙某',role:'CRA',range:'脱敏试验参与者文件/病历',period:'2026-09-01 ~ 2026-09-07',status:'有效'},
      {requestNo:'RM-20260830-02',project:'新型抗凝药房颤研究',applicant:'何某',role:'CRA',range:'研究者文件夹/脱敏病历',period:'2026-08-30 ~ 2026-09-05',status:'有效'},
      {requestNo:'RM-20260828-03',project:'疫苗V21临床试验',applicant:'钱老师',role:'质控管理员',range:'非脱敏文件及历史记录',period:'2026-08-28 ~ 2026-09-03',status:'即将到期'},
      {requestNo:'RM-20260822-04',project:'CT-201淋巴瘤多中心研究',applicant:'郑某',role:'CRA',range:'脱敏试验参与者文件',period:'2026-08-22 ~ 2026-08-29',status:'已结束'}
    ],
    actions: ['查看授权', '访问记录']
  },
  safety: {
    title: '安全事件管理（流程中心）',
    subtitle: 'SAE/SUSAR/DSUR事件上报、审核、随访、时效预警与EDC同步',
    sidebar: ['安全事件总览', 'SAE事件管理', '事件时效预警', 'SUSAR报告生成', 'DSUR事件管理', 'SAE/SUSAR统计', '数据同步'],
    stats: [['开放 SAE', 12, '随访中 5'], ['待 CRA 审核', 4, '最早剩余 2h'], ['待申办方审核', 3, '今日新增 1'], ['SUSAR', 2, '均在时限内']],
    filters: ['事件编号', '项目名称', '事件状态', '严重程度'],
    columns: [['eventNo','事件编号',135],['subject','试验参与者',100],['project','项目',215],['event','事件名称',170],['occurred','发生时间',150],['deadline','上报时限',120],['status','流程状态',120],['sync','EDC同步',100]],
    rows: [
      {eventNo:'SAE-260903-001',subject:'S001-018',project:'CT-101晚期实体瘤I期',event:'III级中性粒细胞减少',occurred:'2026-09-03 05:42',deadline:'剩余 2h 39m',status:'待CRA审核',sync:'已同步'},
      {eventNo:'SAE-260902-004',subject:'S002-006',project:'新型抗凝药房颤研究',event:'消化道出血',occurred:'2026-09-02 14:20',deadline:'已上报',status:'随访中',sync:'已同步'},
      {eventNo:'SUSAR-260901-01',subject:'S004-031',project:'CT-201淋巴瘤多中心研究',event:'严重过敏反应',occurred:'2026-09-01 09:11',deadline:'模拟阈值内',status:'已上报',sync:'已同步'},
      {eventNo:'SAE-260831-003',subject:'S003-014',project:'疫苗V21临床试验',event:'高热伴惊厥',occurred:'2026-08-31 20:05',deadline:'已完成',status:'已结束',sync:'已同步'}
    ],
    actions: ['查看事件', '流程处理']
  },
  document: {
    title: '文档管理',
    subtitle: '按GCP规范管理项目、机构与伦理文档及版本归档',
    sidebar: ['文档工作台', '项目文件夹', '机构文件夹', '伦理文件夹', '文档版本管理', '自动归档'],
    stats: [['项目文档', 1286, '36 个项目'], ['本周新增', 83, '自动归档 61'], ['待更新版本', 14, '需处理'], ['即将到期', 9, '证书/文件']],
    filters: ['文件名称', '文件夹类型', '项目名称', '版本状态'],
    columns: [['name','文件名称',280],['folder','目录',160],['project','项目',210],['version','版本',90],['owner','上传人',100],['updated','更新时间',150],['status','状态',100]],
    rows: [
      {name:'临床试验方案_V3.2.pdf',folder:'项目文件夹/方案',project:'CT-101晚期实体瘤I期',version:'V3.2',owner:'赵某',updated:'2026-09-02 14:33',status:'生效'},
      {name:'伦理批件_20260818.pdf',folder:'伦理文件夹/批件',project:'新型抗凝药房颤研究',version:'V1.0',owner:'吴某',updated:'2026-08-18 16:12',status:'已归档'},
      {name:'实验室正常值范围_2026.pdf',folder:'机构文件夹/正常值',project:'通用',version:'V2.0',owner:'管理员',updated:'2026-08-30 09:20',status:'生效'},
      {name:'研究者手册_IB_V5.0.pdf',folder:'项目文件夹/研究者手册',project:'CT-201淋巴瘤多中心研究',version:'V5.0',owner:'褚某',updated:'2026-08-27 11:06',status:'待确认'}
    ],
    actions: ['预览', '版本记录']
  },

  startup: {
    title: '启动管理',
    subtitle: '项目启动前的档案、审查、合同、预算及启动准备工作管理',
    sidebar: ['项目档案', '方案与研究设计', '机构审查', '伦理审查', '合同与预算', '启动准备与启动会'],
    stats: [['待归档文档', 12, '本周新增 3'], ['伦理批件', 1, '已获批'], ['待签合同', 2, '金额 ¥80万'], ['启动里程碑', '3/6', '进行中']],
    filters: ['文档类型', '审查状态', '合同状态'],
    columns: [],
    rows: [],
    actions: []
  },
  closing: {
    title: '结项管理',
    subtitle: '项目结题申请、中心关闭与文档归档的全流程管理',
    sidebar: ['结题与关中心', '归档管理'],
    stats: [['待结题项目', 5, '30 天内到期 2'], ['已归档文档', 1247, '本项目 312'], ['待审核归档', 8, '需处理'], ['已关闭中心', 3, '累计']],
    filters: ['项目名称', '中心编号', '结题状态', '归档状态'],
    columns: [['projectNo','项目编号',130],['name','项目名称',260],['siteNo','中心编号',100],['siteName','中心名称',200],['pi','主要研究者',100],['status','状态',100]],
    rows: [
      {projectNo:'CTMS-2026-001',name:'CT-101实体瘤I期',siteNo:'001',siteName:'京**临床中心',pi:'钱某',status:'待结题'},
      {projectNo:'CTMS-2026-004',name:'CT-201淋巴瘤多中心',siteNo:'001',siteName:'浦江临床中心',pi:'韩某',status:'已关闭'}
    ],
    actions: ['查看', '结题']
  },

  platform: {
    title: '系统平台',
    subtitle: '系统级与项目级账号、角色、公司、字典、消息和日志管理',
    sidebar: ['平台概览', '角色管理', '用户管理', '公司管理', '数据字典', '消息提醒', '日志管理'],
    stats: [['活跃用户', 186, '今日登录 72'], ['系统角色', 18, '项目角色 12'], ['待办消息', 43, '高优先级 8'], ['今日操作日志', 1628, '异常 0']],
    filters: ['用户/对象名称', '类型', '所属项目', '状态'],
    columns: [['object','对象名称',220],['type','类型',120],['scope','作用范围',200],['owner','维护人',110],['updated','最后修改',150],['status','状态',100],['remark','说明',230]],
    rows: [
      {object:'CRA-标准角色',type:'角色',scope:'项目级',owner:'系统管理员',updated:'2026-09-01 10:21',status:'启用',remark:'远程监查、问题跟踪等权限'},
      {object:'华**医药有限公司',type:'公司',scope:'申办方',owner:'业务管理员',updated:'2026-08-29 15:44',status:'启用',remark:'合作申办方档案'},
      {object:'SAE上报流程',type:'流程配置',scope:'全平台',owner:'业务管理员',updated:'2026-08-25 09:12',status:'已发布',remark:'研究者→CRA→申办方审核'},
      {object:'不良事件严重程度',type:'数据字典',scope:'全平台',owner:'系统管理员',updated:'2026-08-18 14:07',status:'启用',remark:'安全事件标准字典'}
    ],
    actions: ['查看', '配置']
  }
}
