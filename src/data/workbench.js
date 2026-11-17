/**
 * 工作台 —— 角色视角配置
 *
 * 工作台是进入项目后的第一站，回答三个问题：
 *  1. 这个项目现在什么状态？（项目概况 + 关键指标）
 *  2. 我该做什么？（我的待办）
 *  3. 有什么风险要处理？（风险预警）
 *
 * 「不同角色看到不同内容」通过本文件驱动：
 *  - focus：该角色的职责视角说明（告诉用户「你看到的是…视角」）
 *  - metricKeys：展示哪些关键指标（从 METRIC_LIB 取）
 *  - todos：该角色的待办清单（含数量、级别、跳转目标）
 *  - shortcuts：常用模块快捷入口
 */

/** 指标库：key → { label, unit, tone, source } */
export const METRIC_LIB = {
  subjectTotal: { label: '试验参与者', unit: '例', source: 'subject' },
  subjectActive: { label: '在研试验参与者', unit: '例', tone: 'ok', source: 'subject' },
  subjectScreening: { label: '筛选中', unit: '例', tone: 'warn', source: 'subject' },
  enrollRate: { label: '入组率', unit: '%', source: 'subject' },
  screenFail: { label: '筛败 / 退出', unit: '例', tone: 'danger', source: 'subject' },
  visitToday: { label: '今日待访视', unit: '项', tone: 'warn', source: 'visit' },
  visitOverdue: { label: '超窗访视', unit: '项', tone: 'danger', source: 'visit' },
  visitDone: { label: '访视完成率', unit: '%', source: 'visit' },
  qualityTask: { label: '质控任务', unit: '项', source: 'quality' },
  qualityIssue: { label: '质控问题', unit: '个', tone: 'warn', source: 'quality' },
  qualityOverdue: { label: '质控逾期', unit: '项', tone: 'danger', source: 'quality' },
  qualityRate: { label: '整改完成率', unit: '%', tone: 'ok', source: 'quality' },
  safetyTotal: { label: '安全事件', unit: '例', source: 'safety' },
  safetyOverdue: { label: '上报超时限', unit: '例', tone: 'danger', source: 'safety' },
  safetyFollowup: { label: '随访中', unit: '例', tone: 'warn', source: 'safety' },
  safetyTimely: { label: '报告及时率', unit: '%', source: 'safety' },
  auditTotal: { label: '审计记录', unit: '条', source: 'audit' },
  privacyAccess: { label: '隐私访问 / 导出', unit: '次', tone: 'warn', source: 'audit' }
}

/** 快捷入口（模块 segment → 标签）
 *
 * ⚠️ 2026-10-21「智能患者招募」移出工作区：它是项目外顶级路由，
 *    这里必须写成**绝对路径** `/recruitment`。
 *    写成裸 segment 会被 `go()` 拼成 `/workspace/<当前项目>/recruitment`
 *    ⇒ 跳到一个已被重定向回顶级的死路径（看着像"点了没反应"）。
 */
export const SHORTCUTS = {
  startup: { label: '启动管理', segment: 'startup' },
  // 2026-10-26：项目内招募恢复 ⇒ 工作台快捷入口回到项目内（裸 segment 由 go() 拼成
  // /workspace/<当前项目>/recruitment）；项目外入口在顶栏「智能患者招募」
  recruitment: { label: '智能患者招募', segment: 'recruitment' },
  subject: { label: '试验参与者管理', segment: 'subject' },
  visit: { label: '访视管理', segment: 'visit' },
  drug: { label: '药品管理', segment: 'drug' },
  sample: { label: '生物样本管理', segment: 'sample' },
  finance: { label: '财务管理', segment: 'finance' },
  quality: { label: '质控管理', segment: 'quality' },
  remote: { label: '远程监查', segment: 'remote' },
  safety: { label: '安全事件管理', segment: 'safety' },
  document: { label: '文档管理', segment: 'document' },
  closing: { label: '结项管理', segment: 'closing' }
}

/**
 * 各角色的工作台配置
 * metricKeys 顺序即展示顺序；todos 的 count 为 0 时前端自动隐藏
 */
export const ROLE_WORKBENCH = {
  '系统管理员': {
    focus: '平台配置与账号权限：关注用户、角色、系统配置与全局操作留痕。',
    metricKeys: ['auditTotal', 'privacyAccess'],
    todos: [
      { label: '待分配角色的用户', count: 3, tone: 'warn', hint: '新增用户尚未分配角色，无法访问业务模块' },
      { label: '待复核的隐私访问', count: 5, tone: 'warn', hint: '身份证号 / 盲底信息的访问需双人复核' },
      { label: '系统配置待发布', count: 1, tone: 'info', hint: '质控问题目录与访视时间窗规则有未发布变更' }
    ],
    shortcuts: ['document', 'closing', 'quality']
  },

  '业务管理员': {
    focus: '项目全局与流程配置：关注项目进度、审批流转与业务规则发布。',
    metricKeys: ['subjectTotal', 'enrollRate', 'qualityIssue', 'safetyTotal'],
    todos: [
      { label: '待审批立项申请', count: 2, tone: 'warn', hint: '立项审批影响项目启动时间' },
      { label: '待发布的流程配置', count: 1, tone: 'info' },
      { label: '待分配的质控任务', count: 2, tone: 'info' }
    ],
    shortcuts: ['startup', 'subject', 'quality', 'safety']
  },

  '安全审计员': {
    focus: '合规留痕与隐私访问：关注关键操作是否可追溯、隐私访问是否合规。',
    metricKeys: ['auditTotal', 'privacyAccess', 'safetyTotal', 'safetyOverdue'],
    todos: [
      { label: '待审查的隐私访问记录', count: 5, tone: 'warn', hint: '查看身份证号 / 盲底 / 导出清单均需审查' },
      { label: '判定变更待复核', count: 2, tone: 'warn', hint: '严重程度与相关性判定变更需核对依据' },
      { label: '待导出的审计报告', count: 1, tone: 'info' }
    ],
    shortcuts: ['subject', 'safety', 'quality', 'recruitment']
  },

  'PI': {
    focus: '本中心试验参与者与安全性：关注试验参与者状态、安全性事件判定与方案偏离。',
    metricKeys: ['subjectActive', 'safetyFollowup', 'safetyOverdue', 'visitOverdue'],
    todos: [
      { label: '待判定的安全事件', count: 3, tone: 'danger', hint: '严重程度与因果关系需研究者判定' },
      { label: '待签署的知情同意', count: 1, tone: 'warn' },
      { label: '待复核的质控整改回复', count: 2, tone: 'warn' }
    ],
    shortcuts: ['subject', 'safety', 'visit', 'quality']
  },

  'CRC': {
    focus: '试验参与者随访与数据录入：关注今日访视、数据录入与整改回复。',
    metricKeys: ['subjectActive', 'visitToday', 'visitOverdue', 'qualityIssue'],
    todos: [
      { label: '今日待访视', count: 4, tone: 'warn', hint: '访视时间窗内完成，超窗将构成方案偏离' },
      { label: '待录入 / 上传的数据', count: 6, tone: 'warn' },
      { label: '待回复的质控问题', count: 2, tone: 'danger' }
    ],
    shortcuts: ['subject', 'visit', 'drug', 'sample']
  },

  'CRA': {
    focus: '中心监查与质疑：关注待审核安全事件、开放质疑与监查进度。',
    metricKeys: ['safetyTotal', 'safetyOverdue', 'qualityIssue', 'visitDone'],
    todos: [
      { label: '待审核的安全事件', count: 3, tone: 'danger', hint: 'CRA 审核后流转至申办方上报' },
      { label: '开放中的质疑', count: 7, tone: 'warn' },
      { label: '待提交的监查报告', count: 2, tone: 'info' }
    ],
    shortcuts: ['remote', 'safety', 'quality', 'visit']
  },

  'PM': {
    focus: '项目进度与预算：关注入组进度、超窗风险、预算执行与里程碑。',
    metricKeys: ['subjectTotal', 'enrollRate', 'visitOverdue', 'qualityRate'],
    todos: [
      { label: '入组进度落后中心', count: 2, tone: 'danger', hint: '低于计划入组 60% 的中心需介入' },
      { label: '待审批的付款申请', count: 3, tone: 'warn' },
      { label: '临近的里程碑', count: 1, tone: 'info' }
    ],
    shortcuts: ['subject', 'visit', 'finance', 'quality']
  },

  '数据管理员': {
    focus: '数据录入与核对、数据质量与数据锁库：关注数据完整性、超窗访视与质控问题。',
    metricKeys: ['subjectTotal', 'visitOverdue', 'qualityIssue', 'auditTotal'],
    todos: [
      { label: '待录入 / 核对的数据', count: 4, tone: 'warn', hint: 'CRF 与原始病历待核对，超期将影响数据清理进度' },
      { label: '待回复的质控问题', count: 4, tone: 'warn', hint: '数据类质控问题需确认后回复' },
      { label: '待执行的质控任务', count: 3, tone: 'info', hint: '数据核查类质控任务待执行' },
      { label: '待查阅的合规资料', count: 2, tone: 'info', hint: '锁库前需确认方案、SAP 与数据管理计划版本' }
    ],
    shortcuts: ['subject', 'quality', 'document', 'closing']
  },

  'QC': {
    focus: '质控执行与整改闭环：关注待执行质控、待复核整改与质控报告。',
    metricKeys: ['qualityTask', 'qualityIssue', 'qualityOverdue', 'qualityRate'],
    todos: [
      { label: '待执行的质控任务', count: 2, tone: 'warn', hint: '按计划触发的质控任务待开始核查' },
      { label: '待复核的整改回复', count: 2, tone: 'warn' },
      { label: '待生成的质控报告', count: 1, tone: 'info' }
    ],
    shortcuts: ['quality', 'subject', 'visit', 'sample']
  },

  '质控管理员': {
    focus: '质控执行与整改闭环：关注待执行质控、待复核整改与质控报告。',
    metricKeys: ['qualityTask', 'qualityIssue', 'qualityOverdue', 'qualityRate'],
    todos: [
      { label: '待执行的质控任务', count: 2, tone: 'warn' },
      { label: '待复核的整改回复', count: 2, tone: 'warn' },
      { label: '待生成的质控报告', count: 1, tone: 'info' }
    ],
    shortcuts: ['quality', 'subject', 'visit', 'sample']
  },

  '国家局监察员': {
    focus: '合规数据与留痕查阅：关注项目合规数据与关键操作的审计留痕。',
    metricKeys: ['subjectTotal', 'safetyTotal', 'auditTotal', 'qualityIssue'],
    todos: [
      { label: '待查阅的合规资料', count: 4, tone: 'info', hint: '按核查清单查阅源数据与留痕记录' },
      { label: '待核对的 SAE 上报记录', count: 3, tone: 'warn' }
    ],
    shortcuts: ['subject', 'safety', 'quality', 'document']
  },

  '药品管理员': {
    focus: '药品库存与温控：关注库存批次、近效期与温控异常。',
    metricKeys: ['subjectActive', 'safetyTotal'],
    todos: [
      { label: '待发放的药品', count: 3, tone: 'warn' },
      { label: '近效期批次', count: 2, tone: 'danger', hint: '效期不足 90 天的批次需优先使用或退回' },
      { label: '待回收 / 退回', count: 1, tone: 'info' }
    ],
    shortcuts: ['drug', 'subject', 'closing']
  },

  '财务人员': {
    focus: '合同与经费：关注合同执行、待收付款与发票。',
    metricKeys: ['enrollRate'],
    todos: [
      { label: '待审批的付款申请', count: 3, tone: 'warn' },
      { label: '待开票', count: 2, tone: 'info' },
      { label: '合同即将到期', count: 1, tone: 'danger' }
    ],
    shortcuts: ['finance', 'closing', 'startup']
  },

  /* ---------- 权限矩阵新增的 3 个角色（2026-09-23）----------
   * 工作台内容按它们在矩阵里的可见范围给；不配就会落到 workbenchFor 的通用兜底。 */
  '执行护士': {
    focus: '执行访视与给药：关注今日待访视、待登记活动项与药品发放。',
    metricKeys: ['visitToday', 'visitOverdue', 'visitDone', 'subjectActive'],
    todos: [
      { label: '今日待执行的访视', count: 5, tone: 'warn', hint: '按访视计划完成活动项登记' },
      { label: '待登记的访视活动项', count: 3, tone: 'info' },
      { label: '待确认的药品发放', count: 2, tone: 'info' }
    ],
    shortcuts: ['visit', 'subject', 'drug']
  },

  '科研处': {
    focus: '机构科研管理视角：可查阅全部项目内页面，重点跟进立项与人遗审批。',
    metricKeys: ['subjectTotal', 'enrollRate', 'qualityIssue', 'auditTotal'],
    todos: [
      { label: '待审批的立项申请', count: 2, tone: 'warn' },
      { label: '待办结的遗传办审批', count: 1, tone: 'warn', hint: '人遗审批需在启动前完成' },
      { label: '待查阅的项目进展', count: 4, tone: 'info' }
    ],
    shortcuts: ['startup', 'subject', 'quality', 'document']
  },

  '资料管理员': {
    focus: '资料与文件受控：关注待归档文件、版本更新与项目文件夹维护。',
    metricKeys: ['auditTotal', 'qualityIssue', 'subjectTotal', 'visitDone'],
    todos: [
      { label: '待归档的受控文件', count: 3, tone: 'warn' },
      { label: '待更新的文件版本', count: 2, tone: 'info' },
      { label: '待维护的项目文件夹', count: 1, tone: 'info' }
    ],
    shortcuts: ['document', 'closing', 'remote']
  }
}

/**
 * 待办跳转目标：按待办标题映射到模块 segment。
 * 待办要能点得动才有意义，否则只是文字列表。
 */
/**
 * 待办跳转目标：按待办标题映射到「模块 segment」或「模块#子视图」。
 *
 * 待办要能点得动才有意义；能落到**具体子页**更好 ——
 * 「待回复的质控问题」应直接到「问题台账」，而不是质控首页。
 * 格式：segment 或 segment#view（view 由各模块的 useInitialView 白名单校验）。
 */
export const TODO_TARGET = {
  // 系统平台是顶级路由，不在 /workspace 下，用绝对路径
  '待分配角色的用户': '/platform#user',
  '待复核的隐私访问': 'subject#audit',
  '系统配置待发布': 'quality#problemConfig',
  '待审批立项申请': '/project#approval',
  '待发布的流程配置': '/project#workflow',
  '待分配的质控任务': 'quality#plans',
  '待审查的隐私访问记录': 'subject#audit',
  '判定变更待复核': 'safety#audit',
  '待导出的审计报告': 'quality#audit',
  '待判定的安全事件': 'safety#sae',
  '待签署的知情同意': 'subject#subjects',
  '待复核的质控整改回复': 'quality#tracking',
  '待复核的整改回复': 'quality#tracking',
  '今日待访视': 'visit#schedule',
  '待录入 / 上传的数据': 'subject#subjects',
  '待录入 / 核对的数据': 'subject#subjects',
  '待回复的质控问题': 'quality#issues',
  '待审核的安全事件': 'safety#events',
  '开放中的质疑': 'remote',
  '待提交的监查报告': 'remote',
  '入组进度落后中心': 'subject#enrollment',
  '待审批的付款申请': 'finance#contract',
  '临近的里程碑': 'closing#closing',
  '待执行的质控任务': 'quality#tasks',
  '待生成的质控报告': 'quality#tasks',
  '待查阅的合规资料': 'document#files',
  '待核对的 SAE 上报记录': 'safety#sae',
  '待发放的药品': 'drug#dispense',
  '近效期批次': 'drug#warning',
  '待回收 / 退回': 'drug#recover',
  '待开票': 'finance#fund',
  '合同即将到期': 'finance#contract',
  '今日待执行的访视': 'visit#schedule',
  '待登记的访视活动项': 'visit#activity',
  '待确认的药品发放': 'drug#dispense',
  '待审批的立项申请': '/project#approval',
  '待办结的遗传办审批': 'startup#hgrac-approval',
  '待查阅的项目进展': 'startup#project-archive',
  '待归档的受控文件': 'document#files',
  '待更新的文件版本': 'document#files',
  '待维护的项目文件夹': 'document#files',
}

/** 拆解跳转目标：'quality#issues' → { segment: 'quality', view: 'issues' } */
export function parseTodoTarget(target) {
  const [segment, view] = String(target || '').split('#')
  return { segment, view: view || '' }
}

/** 计划日期为演示参考日、尚可执行的项目访视。调用方负责提供当前项目数据。 */
export function countVisitsDueOn(visits, date) {
  return visits.filter(v => v.plannedDate === date && ['待访视', '待完成', '进行中'].includes(v.status)).length
}

/**
 * 待办数量解析：能从真实数据算出来的就用真实值，算不出的保留配置值。
 * data 由视图从各模块 composable 汇总后传入。
 */
export function resolveTodoCount(label, fallback, data = {}) {
  const map = {
    '今日待访视': data.visitToday,
    '今日待执行的访视': data.visitToday,
    '待回复的质控问题': data.qualityRectifying,
    '待复核的质控整改回复': data.qualityRectifying,
    '待执行的质控任务': data.qualityPending,
    '待生成的质控报告': data.qualityClosedWithoutReport,
    '待判定的安全事件': data.safetyPending,
    '待审核的安全事件': data.safetyPending,
    '待核对的 SAE 上报记录': data.safetySae,
    '入组进度落后中心': data.centerBehind,
    '待复核的隐私访问': data.privacyAccess,
    '待审查的隐私访问记录': data.privacyAccess,
    '判定变更待复核': data.safetyJudged
  }
  const v = map[label]
  return typeof v === 'number' ? v : fallback
}

/** 取角色配置，未知角色给一个通用兜底 */
export function workbenchFor(role) {
  return ROLE_WORKBENCH[role] || {
    focus: '项目关键指标与待办事项总览。',
    metricKeys: ['subjectTotal', 'visitOverdue', 'qualityIssue', 'safetyTotal'],
    todos: [],
    shortcuts: ['subject', 'visit', 'quality', 'safety']
  }
}
