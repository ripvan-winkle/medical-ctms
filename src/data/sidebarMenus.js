// Shared navigation definitions; view-specific badges remain in their views.
import { Setting, Tickets, Monitor, View, Folder, Files, Clock } from '@element-plus/icons-vue'

export const projectMenuItems = [
  { key: 'overview', label: '项目概览' },
  { key: 'intention', label: '材料评审' },
  { key: 'application', label: '立项申请' },
  { key: 'documents', label: '立项资料' },
  { key: 'approval', label: '立项审批' },
  { key: 'returned', label: '退回修改' },
  { key: 'project', label: '项目列表' },

  { key: 'checklist', label: '资料清单模板' },
  { key: 'certificate', label: '立项批件' },
  { key: 'workflow', label: '流程配置' },
  { key: 'formDesign', label: '表单设计' },
  { key: 'report', label: '统计报表' }
]

export const startupMenuItems = [
  { key: 'project-archive', label: '项目档案' },
  { key: 'protocol-design', label: '方案与研究设计' },
  { key: 'study-team', label: '研究团队' },
  //暂时隐藏 { key: 'personnel-change', label: '人员变更申请' },
  { key: 'institution-review', label: '机构审查' },
  { key: 'ethics-review', label: '伦理审查' },
  { key: 'hgrac-approval', label: '遗传办审批' },
  { key: 'contract-budget', label: '合同与预算' },
  { key: 'startup-prep', label: '启动准备与启动会' },
  { key: 'audit', label: '审计留痕' }
]

export const drugMenuItems = [
  { key: 'overview', label: '药品总览' },
  // 试验用药目录：定义「本次临床试验用到药品字典里的哪些药」，属于用药品之前的准备，排在接收之前
  { key: 'trialdrugs', label: '试验用药' },
  //暂时隐藏 { key: 'packaging', label: '包装规格备案' },
  //暂时隐藏 { key: 'blinding', label: '设盲包装' },
  // 接收 / 回收 / 退回 / 隔离：项目内保留一份，**只处理当前项目**；
  // 全院药品管理（项目外）是同一套视图的跨项目版本。
  { key: 'receive', label: '药品接收' },
  { key: 'inventory', label: '库存管理' },
  { key: 'dispense', label: '药品发放' },
  { key: 'recover', label: '药品回收' },
  { key: 'return', label: '药品退回' },
  { key: 'warning', label: '药品预警' },
  { key: 'isolate', label: '药品隔离' },
  { key: 'report', label: '质检报告' },
  { key: 'audit', label: '审计留痕' },
  // 药品字典：维护试验用药品基础信息（通用名/规格/剂型/储存条件…），点击跳平台字典页
  { key: 'dictionary', label: '药品字典' }
]

export const hospitalDrugMenuGroups = [{
  label: '执行',
  items: [
    { key: 'dispatch', label: '药品发放', icon: 'list' },
    { key: 'warning', label: '库存预警总览', icon: 'issue' },
    { key: 'receive', label: '药品接收', icon: 'template' },
    { key: 'recover', label: '药品回收', icon: 'tracking' },
    { key: 'return', label: '药品退回', icon: 'issue' },
    { key: 'isolate', label: '药品隔离', icon: 'safety' }
  ]
}]

export const meetingMenuItems = [{ key: 'list', label: '会议台账', icon: 'list' }]

export const closingMenuItems = [
  { key: 'stage', label: '项目阶段管理' },
  { key: 'audit', label: '审计留痕' }
]

export const financeMenuItems = [
  { key: 'contract', label: '合同管理' },
  { key: 'contract-approval', label: '合同审批' },
  { key: 'fund', label: '经费管理' },
  { key: 'subject', label: '经费科目' },
  { key: 'expense-approval', label: '支出审批' },
  { key: 'statistics', label: '财务统计' },
  { key: 'audit', label: '审计留痕' }
]

export const remoteMenuItems = [
  { key: 'overview', label: '监查工作台', desc: '权限与安全控制总览', icon: Setting },  
  { key: 'applications', label: '监查申请', desc: '申请、授权分配及终止', icon: Tickets },
  { key: 'visits', label: '远程访视', desc: '访视申请、执行与发现项', icon: Monitor },
  { key: 'medical', label: '病历查看', desc: '只读、脱敏、时间窗', icon: View },
  { key: 'investigator', label: '研究者文件夹', desc: 'CRA / CRC 目录维护', icon: Folder },
  { key: 'subject', label: '试验参与者文件夹', desc: '按角色分级访问', icon: Files },
  { key: 'logs', label: '操作留痕', desc: '病历及文件增删改查', icon: Clock }
]

export const qualityMenuItems = [
  {
    label: '执行',
    items: [
      { key: 'overview', label: '质控总览' },
      { key: 'tasks', label: '质控任务' },
      { key: 'plans', label: '质控计划' }
    ]
  },
  {
    label: '监查与稽查',
    items: [
      // 两者都与质控任务同源（同一张 records），下游闭环完全复用，差别只在上游检查形态：
      //   监查 = SDV 源数据核查（逐例核对数据）+ 监查访视
      //   稽查 = 按主题的检查表（每项带法规/SOP 依据）+ 发现项分级 + CAPA
      { key: 'monitoring', label: '监查记录' },
      { key: 'auditRecord', label: '稽查记录' }
    ]
  },
  {
    label: '整改',
    items: [
      { key: 'issues', label: '问题台账' },
      { key: 'tracking', label: '整改跟踪' }
    ]
  },
  {
    label: '分析',
    items: [
      { key: 'stats', label: '质控分析' }
    ]
  },
  {
    label: '配置',
    items: [
      { key: 'problemConfig', label: '问题配置' },
      { key: 'sop', label: 'SOP 与 Checklist' },
      { key: 'auditChecklist', label: '检查项字典' }
    ]
  },
  {
    label: '合规',
    items: [
      { key: 'audit', label: '审计留痕' }
    ]
  }
]

export const qualityMenuRoles = {
  overview: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  tasks: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  plans: ['系统管理员', '业务管理员', 'PM', 'QC', '质控管理员'],
  // 监查稽查是外部来访（申办方监查 / 独立稽查 / 监管检查），与质控任务同口径
  monitoring: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  issues: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  tracking: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '数据管理员'],
  stats: ['系统管理员', '业务管理员', 'PM', 'PI', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 配置类改动影响后续任务的核查口径，收紧到管理侧与质控
  problemConfig: ['系统管理员', '业务管理员', 'QC', '质控管理员'],
  sop: ['系统管理员', '业务管理员', 'QC', '质控管理员'],
  auditChecklist: ['系统管理员', '业务管理员', 'QC', '质控管理员'],
  audit: ['系统管理员', '业务管理员', '安全审计员', 'QC', '质控管理员', '数据管理员']
}

export const sampleMenuItems = [
  {
    label: '样本管理 · 运行态',
    items: [
      { key: 'overview', label: '样本概览' },
      { key: 'inventory', label: '样本台账' },
      { key: 'chain', label: '流转追溯' }
    ]
  },
  {
    label: '合规与处置',
    items: [
      { key: 'disposal', label: '剩余样本处置' },
      { key: 'compliance', label: '人类遗传资源合规' },
      { key: 'export', label: '信息对外提供' }
    ]
  },
  {
    label: '合规与审计',
    items: [
      { key: 'audit', label: '审计留痕' }
    ]
  }
]

export const sampleMenuRoles = {
  overview: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  inventory: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  chain: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 处置涉及样本灭失，收紧到管理侧与质控
  disposal: ['系统管理员', '业务管理员', 'PI', 'QC', '质控管理员'],
  compliance: ['系统管理员', '业务管理员', 'PM', 'PI', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 信息对外提供涉及人类遗传资源出境，收紧到管理侧与质控
  export: ['系统管理员', '业务管理员', 'PM', 'PI', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  audit: ['系统管理员', '业务管理员', '安全审计员', '数据管理员']
}

export const documentMenuItems = [
  {
    label: '执行',
    items: [{ key: 'files', label: '文件管理', icon: 'files' }]
  },
  {
    label: '配置',
    items: [{ key: 'permission', label: '权限配置', icon: 'lock' }]
  },
  {
    label: '合规',
    items: [{ key: 'audit', label: '审计留痕', icon: 'audit' }]
  }
]

export const documentMenuRoles = {
  files: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '质控管理员', '国家局监察员', '数据管理员', '药品管理员'],
  // 权限配置影响「谁能看哪些文件」，收紧到管理侧与资料管理员
  permission: ['系统管理员', '业务管理员', '资料管理员', 'QC', '质控管理员'],
  audit: ['系统管理员', '业务管理员', '安全审计员', 'QC', '质控管理员', '国家局监察员', '数据管理员', '药品管理员']
}

export const subjectMenuItems = [
  {
    label: '执行',
    items: [
      { key: 'overview', label: '试验参与者总览', icon: 'overview' },
      { key: 'subjects', label: '试验参与者档案', icon: 'subjectList' }
    ]
  },
  {
    label: '入组',
    items: [
      { key: 'enrollment', label: '入组计划', icon: 'enrollment' },
      { key: 'exit', label: '退出与脱落', icon: 'exit' }
    ]
  },
  {
    label: '分析',
    items: [
      { key: 'funnel', label: '筛选入组分析', icon: 'funnel' }
    ]
  },
  {
    label: '合规',
    items: [
      { key: 'audit', label: '审计留痕', icon: 'audit' }
    ]
  }
]

export const subjectMenuRoles = {
  overview: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '质控管理员', '国家局监察员', '数据管理员', '药品管理员'],
  subjects: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '质控管理员', '国家局监察员', '数据管理员', '药品管理员'],
  enrollment: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', '数据管理员'],
  exit: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '国家局监察员', '数据管理员'],
  funnel: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员'],
  audit: ['系统管理员', '业务管理员', '安全审计员', 'QC', '质控管理员', '国家局监察员', '数据管理员', '药品管理员']
}

export const safetyMenuItems = [
  {
    label: '执行',
    items: [
      { key: 'overview', label: '安全事件总览', icon: 'overview' },
      { key: 'events', label: '事件台账', icon: 'list' }
    ]
  },
  {
    label: '上报',
    items: [
      { key: 'sae', label: 'SAE 上报时效', icon: 'sae' },
      { key: 'susar', label: 'SUSAR / DSUR', icon: 'susar' }
    ]
  },
  {
    label: '合规',
    items: [
      { key: 'audit', label: '审计留痕', icon: 'audit' }
    ]
  },
  {
    label: '配置',
    items: [
      // 报告模板决定个例安全性报告的字段清单与版式，字段本身来自报告字段字典
      { key: 'reportTemplate', label: '报告模板', icon: 'template' }
    ]
  }
]

export const safetyMenuRoles = {
  overview: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  events: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'CRC', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 上报时限与药监递交属高敏感，收紧到研究者/申办方/管理侧
  sae: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', '国家局监察员', '数据管理员'],
  susar: ['系统管理员', '业务管理员', 'PM', 'PI', '国家局监察员'],
  audit: ['系统管理员', '业务管理员', '安全审计员', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 报告模板改的是递交口径，收在研究/管理侧
  reportTemplate: ['系统管理员', '业务管理员', 'PM', 'PI']
}

export const followupMenuItems = [
  {
    label: '随访任务',
    items: [
      { key: 'planned', label: '计划内随访', icon: 'plans' },
      { key: 'unplanned', label: '计划外随访', icon: 'issue' }
    ]
  },
  {
    label: '计划维护',
    items: [
      { key: 'plan', label: '随访计划', icon: 'plans' }
    ]
  }
]

export const followupMenuRoles = {
  planned: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '数据管理员'],
  unplanned: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '数据管理员'],
  plan: ['系统管理员', '业务管理员', 'PM', 'PI']
}

export const visitMenuItems = [
  {
    label: '执行',
    items: [
      { key: 'overview', label: '访视总览' },
      { key: 'schedule', label: '访视计划' },
      { key: 'calendar', label: '试验参与者访视日历' },
      { key: 'timeline', label: '试验参与者轨迹' }
    ]
  },
  {
    label: '分析',
    items: [
      { key: 'compliance', label: '依从性分析' }
    ]
  },
  {
    label: '配置',
    items: [
      { key: 'windowRule', label: '时间窗规则' },
      { key: 'activity', label: '访视活动项' },
      { key: 'config', label: '方案版本与访视组' },
      { key: 'phase1', label: '临床一期访视' }
    ]
  },
  {
    label: '合规',
    items: [
      { key: 'audit', label: '审计留痕' }
    ]
  }
]

export const visitMenuRoles = {
  overview: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '药品管理员', '数据管理员'],
  schedule: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '药品管理员', '数据管理员'],
  calendar: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '数据管理员'],
  timeline: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  compliance: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRA', 'QC', '质控管理员', '国家局监察员', '数据管理员'],
  // 配置类改动影响在跑访视的判定口径，收紧到管理侧与质控
  windowRule: ['系统管理员', '业务管理员', 'PM', 'QC', '质控管理员'],
  activity: ['系统管理员', '业务管理员', 'PM', 'QC', '质控管理员'],
  config: ['系统管理员', '业务管理员', 'PM'],
  // 临床一期（小时制）配置：与方案版本配置同口径
  phase1: ['系统管理员', '业务管理员', 'PM'],
  // 审计留痕只给管理侧与审计角色
  audit: ['系统管理员', '业务管理员', '安全审计员', 'QC', '质控管理员', '药品管理员', '数据管理员']
}

export const recruitmentMenuItems = [
  {
    label: '招募工作台 · 运行态',
    items: [
      { key: 'screening', label: '患者筛选工作台' },
      { key: 'review', label: '待我审核' },
      { key: 'mine', label: '我推荐的患者' },
      { key: 'protocol', label: '方案信息' }
    ]
  },
  {
    label: '配置与监控 · 医学部',
    items: [
      { key: 'criteria', label: '纳排标准维护' },
      { key: 'engine', label: '匹配引擎' },
      { key: 'overview', label: '数据概览' }
    ]
  },
  {
    label: '合规与审计',
    items: [
      { key: 'audit', label: '审计留痕' }
    ]
  }
]

export const recruitmentMenuRoles = {
  screening: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC'],
  review: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC'],
  mine: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC'],
  protocol: ['系统管理员', '业务管理员', 'PM', 'PI', 'CRC', 'CRA', 'QC', '质控管理员', '安全审计员', '国家局监察员'],
  // 配置与监控：仅管理侧可见 —— 这是一线人员不该看到的参数与全量数据
  criteria: ['系统管理员', '业务管理员', 'PM'],
  engine: ['系统管理员', '业务管理员', 'PM'],
  overview: ['系统管理员', '业务管理员', 'PM'],
  // 合规与审计：仅管理侧与安全审计员可见（审计员看不到业务页面，只做留痕审查）
  audit: ['系统管理员', '业务管理员', '安全审计员']
}

// Each descriptor points at the same definitions used by the owning view.
export const sidebarMenuDefinitions = {
  project: { items: projectMenuItems },
  startup: { items: startupMenuItems },
  drug: { items: drugMenuItems },
  'drug-batch': { groups: hospitalDrugMenuGroups, permissionModule: 'drug' },
  meeting: { items: meetingMenuItems },
  closing: { items: closingMenuItems },
  finance: { items: financeMenuItems },
  remote: { items: remoteMenuItems },
  quality: { groups: qualityMenuItems, roles: qualityMenuRoles },
  sample: { groups: sampleMenuItems, roles: sampleMenuRoles },
  document: { groups: documentMenuItems, roles: documentMenuRoles },
  subject: { groups: subjectMenuItems, roles: subjectMenuRoles },
  safety: { groups: safetyMenuItems, roles: safetyMenuRoles },
  followup: { groups: followupMenuItems, roles: followupMenuRoles },
  visit: { groups: visitMenuItems, roles: visitMenuRoles },
  recruitment: { groups: recruitmentMenuItems, roles: recruitmentMenuRoles }
}
