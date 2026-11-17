import { reactive } from 'vue'
import { MILESTONE_DEFS, milestoneTriggerText } from './milestones.js'
import { teamRows } from './studyTeam.js'

export const qualityProjectRows = [
  { projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', pi: '钱某' },
  { projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', pi: '蒋某' },
  { projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', pi: '韩某' },
  { projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', pi: '李某' },
  // 以下 3 个用于「立项审批通过 → 自动生成立项阶段质控」的演示（审批页的待办就是这几个项目）
  { projectNo: 'CTMS-2026-002', projectName: 'ABX-102联合标准治疗随机对照研究', pi: '徐某' },
  { projectNo: 'CTMS-2026-007', projectName: '多价肺炎疫苗研究', pi: '沈某' },
  { projectNo: 'CTMS-2026-008', projectName: 'BTK-110复发难治CLL II期研究', pi: '卢某' }
]

export const qualityTypeOptions = ['阶段质控', '例行质控', '专项质控', '监查', '稽查']
/**
 * 新建质控任务时**只允许**内部三类质控（监查/稽查有各自的工作台，不该从这里建）。
 * 仍保留 `qualityTypeOptions` 给筛选器 —— 表里确实还存在监查/稽查任务，筛选必须能选到。
 */
export const qcTaskTypeOptions = ['阶段质控', '例行质控', '专项质控']

/**
 * 整改责任人候选角色（研究团队口径）。
 * 允许自由输入具体人名（el-select allow-create），所以这里只列常见角色做引导。
 */
export const qcOwnerRoleOptions = ['CRC', '研究护士', '研究药师', 'PI', 'Sub-I', 'CRA', '质控管理员', '药物管理员', '数据管理员']

/**
 * 整改责任人选项 —— **必须指定到人**（2026-10-26）
 *
 * 以前这里给的是角色（CRC / PI / CRA…）：选完只知道「哪类角色」，不知道「是谁」，
 * 整改通知发不到人、逾期也追不到责任人。现在改取项目团队成员，**值是具体人名**，
 * 角色只作为括号里的辅助信息（钱某（PI））。
 */
export const qcOwnerOptions = teamRows.map(t => ({ value: t.name, label: `${t.name}（${t.role}）` }))

/**
 * 检查 / 监查范围候选（监查计划与质控计划共用）。
 * 以 SOP 检查表的分类为基准，另补几类常见核查面；下拉允许 allow-create，不限制自由输入。
 */
export const qcScopeOptions = [
  '知情同意', '入排标准', '试验参与者管理', '方案执行', '安全性',
  '研究药物', '数据质量', '原始数据核对', '生物样本管理', '文件与记录'
]
/**
 * 质控的核查阶段
 *
 * ⚠️ 名称**必须与里程碑注册表同源** —— 里程碑达成后会按 `checkStage === 里程碑名称`
 *    自动生成质控任务；原先这里写的是「入组结束」，而里程碑叫「末例入组」，
 *    同一个节点两个名字，导致里程碑达成带不动质控。
 *    另：「关中心前」并非里程碑节点，统一为里程碑的「中心关闭」。
 */
export const qualityStageOptions = [
  ...MILESTONE_DEFS
    .filter(d => ['fpi', 'halfEnroll', 'lpi', 'dbl', 'closeout'].includes(d.key))
    .map(d => d.name),
  '常规检查'
]

/** 按里程碑 key 取触发规则文案（不再手写自由文本，避免与里程碑规则各说一套） */
const triggerOf = key => {
  const def = MILESTONE_DEFS.find(d => d.key === key)
  return def ? milestoneTriggerText(def) : ''
}
export const qualityLevelOptions = ['重大', '一般', '提示']
export const qualityStatusOptions = ['待执行', '进行中', '待整改', '待回复', '整改中', '已逾期', '已关闭', '待审批', '已退回']
export const qualityFrequencyOptions = ['一次性', '每周', '每月', '每季度', '按里程碑']


/**
 * SOP 检查表模板（可维护）
 *
 * 这是质控执行的「尺子」：质控计划与质控任务都要绑定模板，质控管理员按模板逐项记录
 * 「符合 / 不符合 / 不适用」。模板结构在「质控管理 → SOP 与 Checklist」页维护。
 *
 * ⚠️ 改动检查项会**自动递增版本号**（V3.0 → V3.1）；已被计划/任务引用的模板**不可删除**，
 *    只能停用；已执行的任务保留创建时的模板快照（checklistResults 存在任务上）。
 */
export const qualitySopTemplates = reactive([
  {
    id: 'SOP-QC-GENERAL', code: 'SOP-QC-001', name: '临床试验项目例行质控检查表', version: 'V3.0', applicableType: '例行/阶段质控',
    items: [
      { id: 'G01', category: '知情同意', item: '核对知情同意书版本、签署日期及签名完整性', required: true },
      { id: 'G02', category: '试验参与者管理', item: '核对筛选、入组及试验参与者状态记录与原始资料一致', required: true },
      { id: 'G03', category: '方案执行', item: '核对入排标准、访视窗口及方案偏离记录', required: true },
      { id: 'G04', category: '安全性', item: '核对 AE/SAE 记录、上报及时性及随访情况', required: true },
      { id: 'G05', category: '研究药物', item: '核对药品接收、发放、回收及库存台账', required: true },
      { id: 'G06', category: '数据质量', item: '核对源数据、CRF/EDC 及质疑回复的一致性和及时性', required: true }
    ]
  },
  {
    id: 'SOP-QC-FIRST', code: 'SOP-QC-002', name: '首例入组专项质控检查表', version: 'V2.1', applicableType: '专项质控',
    items: [
      { id: 'F01', category: '知情同意', item: '首例试验参与者知情同意过程及签署完整', required: true },
      { id: 'F02', category: '入排标准', item: '首例入排标准证据充分且判定正确', required: true },
      { id: 'F03', category: '基线检查', item: '方案要求的基线检查均在规定时间窗内完成', required: true },
      { id: 'F04', category: '首次给药', item: '首次给药医嘱、发药、用药记录一致', required: true },
      { id: 'F05', category: '数据录入', item: '首例关键数据已按要求及时录入 EDC', required: true }
    ]
  },
  {
    id: 'SOP-QC-CLOSE', code: 'SOP-QC-003', name: '关中心前质控/监查检查表', version: 'V1.4', applicableType: '监查/稽查',
    items: [
      { id: 'C01', category: '研究药物', item: '药品回收、隔离、退回/销毁记录完整一致', required: true },
      { id: 'C02', category: '研究者文件', item: '研究者文件夹完整且版本正确', required: true },
      { id: 'C03', category: '试验参与者文件', item: '试验参与者文件及关键源数据完整', required: true },
      { id: 'C04', category: '数据清理', item: '未关闭质疑、偏离、SAE 等遗留问题已处理', required: true },
      { id: 'C05', category: '关中心准备', item: '归档、物资及授权终止事项已确认', required: true }
    ]
  }
])

export const qualityPlans = [
  { id: 1, planNo: 'QCP-2607-001', projectNo: 'CTMS-2026-001', qualityType: '阶段质控', checkStage: '入组过半', frequency: '按里程碑', triggerRule: triggerOf('halfEnroll'), scope: '知情同意、既往用药、关键疗效与安全性数据', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '入组达到50%' },
  { id: 2, planNo: 'QCP-2607-002', projectNo: 'CTMS-2026-001', qualityType: '例行质控', checkStage: '常规检查', frequency: '每月', triggerRule: '每月第1个工作日自动生成任务', scope: '知情同意、访视执行、原始数据上传及时性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '2026-10-08' },
  { id: 3, planNo: 'QCP-2607-003', projectNo: 'CTMS-2026-001', qualityType: '专项质控', checkStage: '首例入组', frequency: '按里程碑', triggerRule: triggerOf('fpi'), scope: '首例知情同意、入排标准和给药前检查', sopTemplateId: 'SOP-QC-FIRST', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '已触发' },
  { id: 4, planNo: 'QCP-2607-004', projectNo: 'CTMS-2026-003', qualityType: '例行质控', checkStage: '常规检查', frequency: '每月', triggerRule: '每月自动生成', scope: '知情同意、入组流程、访视记录、数据录入及时性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-王某', owner: '吴某', cra: '何某', enabled: true, nextTaskAt: '2026-10-08' },
  { id: 5, planNo: 'QCP-2607-005', projectNo: 'CTMS-2026-001', qualityType: '专项质控', checkStage: '末例入组', frequency: '按里程碑', triggerRule: triggerOf('lpi'), scope: '末例试验参与者入组数据、随机化记录与关键疗效数据', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '待里程碑达成' },
  // 以下 3 条用于「流程 / 数据事件」自动触发（2026-10-26）：
  // checkStage 就是触发源的名字，触发器按它匹配 ✓
  { id: 6, planNo: 'QCP-2607-006', projectNo: 'CTMS-2026-005', qualityType: '阶段质控', checkStage: '立项审批', frequency: '按流程', triggerRule: '立项审批通过时自动生成', scope: '立项申请材料、伦理/遗传办批件与合同的一致性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-王某', owner: '李某', cra: '何某', enabled: true, nextTaskAt: '待审批通过' },
  { id: 7, planNo: 'QCP-2607-007', projectNo: 'CTMS-2026-001', qualityType: '专项质控', checkStage: '访视执行', frequency: '按事件', triggerRule: '出现访视超窗/未完成时自动生成', scope: '访视完成情况、超窗与依从性、访视活动项完整性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '按事件触发' },
  { id: 8, planNo: 'QCP-2607-008', projectNo: 'CTMS-2026-001', qualityType: '专项质控', checkStage: '药品管理', frequency: '按事件', triggerRule: '出现近效期/低库存时自动生成', scope: '药品库存与效期、账物一致性、温控记录', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-周某', owner: '赵某', cra: '孙某', enabled: true, nextTaskAt: '按事件触发' },
  // 审批页在办的三个项目，各配一条「立项审批」质控计划 ⇒ 审批通过即可演示自动生成
  { id: 9, planNo: 'QCP-2607-009', projectNo: 'CTMS-2026-002', qualityType: '阶段质控', checkStage: '立项审批', frequency: '按流程', triggerRule: '立项审批通过时自动生成', scope: '立项申请材料、伦理/遗传办批件与合同的一致性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-王某', owner: '徐某', cra: '何某', enabled: true, nextTaskAt: '待审批通过' },
  { id: 10, planNo: 'QCP-2607-010', projectNo: 'CTMS-2026-007', qualityType: '阶段质控', checkStage: '立项审批', frequency: '按流程', triggerRule: '立项审批通过时自动生成', scope: '立项申请材料、伦理/遗传办批件与合同的一致性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-王某', owner: '沈某', cra: '何某', enabled: true, nextTaskAt: '待审批通过' },
  { id: 11, planNo: 'QCP-2607-011', projectNo: 'CTMS-2026-008', qualityType: '阶段质控', checkStage: '立项审批', frequency: '按流程', triggerRule: '立项审批通过时自动生成', scope: '立项申请材料、伦理/遗传办批件与合同的一致性', sopTemplateId: 'SOP-QC-GENERAL', checker: '质控管理员-王某', owner: '卢某', cra: '何某', enabled: true, nextTaskAt: '待审批通过' },
]

export const qualityProblemCatalog = [
  { id: 1, code: 'QC-ICF-001', category: '知情同意', level: '重大', title: '知情同意签署不完整', description: '知情同意缺少试验参与者/研究者签名、日期或使用错误版本。', suggestedAction: '核对原始文件，补充说明并由 PI 确认整改。', enabled: true },
  { id: 2, code: 'QC-DATA-002', category: '数据质量', level: '一般', title: '源数据与 CRF/EDC 不一致', description: '原始记录与 CRF/EDC 中关键日期、用药或检查结果存在不一致。', suggestedAction: '复核源数据，必要时更正 EDC 并保留更正依据。', enabled: true },
  { id: 3, code: 'QC-VISIT-003', category: '访视执行', level: '一般', title: '访视活动项完成不完整', description: '方案要求的访视活动项存在遗漏、超窗或资料缺失。', suggestedAction: '确认是否构成方案偏离并补齐可补充资料。', enabled: true },
  { id: 4, code: 'QC-FILE-004', category: '文件管理', level: '提示', title: '文件上传不及时', description: '研究文件或源数据扫描件未在规定时限内上传。', suggestedAction: '补传文件并说明延迟原因。', enabled: true },
  { id: 5, code: 'QC-IP-005', category: '研究药物', level: '重大', title: '药品账物不一致', description: '药品库存、发放、回收或退回数量与台账不一致。', suggestedAction: '立即复核库存流水，确认差异原因并完成台账修正。', enabled: true }
]

/**
 * 监查稽查
 *
 * 与「质控任务」的区别：
 *   · 质控任务 —— **机构内部**质控管理员自查（QC / 质控管理员）
 *   · 监查稽查 —— **外部**来访：申办方监查（CRA）、独立稽查、监管检查（NMPA / FDA）
 * 所以它不是"再做一个质控任务"，而是管理**外部来访的计划、准备与整改回复**。
 *
 * 状态流转：待准备 → 已确认 → 进行中 → 待回复 → 已关闭
 */
export const monitoringTypeOptions = ['申办方监查', '监管检查']
export const monitoringStatusOptions = ['待准备', '已确认', '进行中', '待回复', '已关闭']
export const monitoringModeOptions = ['现场', '远程', '混合']

/** 状态流转顺序，用于「推进到下一步」 */
export const monitoringFlow = ['待准备', '已确认', '进行中', '待回复', '已关闭']


/* ==================================================================
 * 监查（Monitoring）—— 一次监查 = 一次来访
 *
 * 与质控任务**同源**：都进 `qualityRows`。因为下游闭环完全一样 ——
 * 发现项 → 问题台账 → 整改回复 → 复核关闭 → 报告 → 审计留痕。
 * 差别只在**上游的检查形态**：
 *   · 质控：机构质控管理员按 SOP Checklist 逐项自查
 *   · 监查：CRA / 稽查员按 **SDV（源数据核查）** 逐例核对 CRF/EDC 与源文件 + 监查访视记录
 *
 * ⚠️ 这里合并了原先独立的 `qualityMonitoringRows`（外部来访计划）：
 *    「接待计划」与「检查记录」本来就是同一次监查的两面，分两张表必然两张皮。
 * ================================================================== */

/** SDV 核查项（源数据核查的固定维度） */
export const SDV_ITEMS = ['知情同意', '入排标准', '既往用药', 'AE/SAE', '主要疗效指标', '研究药物记录']

const LEVEL_ORDER = { '重大': 3, '一般': 2, '提示': 1 }

/**
 * 生成 SDV 明细：试验参与者 × 访视 × 核查项
 * @param {string} prefix 任务编号（保证 id 唯一）
 * @param {string[]} subjects 纳入 SDV 的试验参与者
 * @param {string[]} visits 覆盖的访视
 * @param {boolean} done 是否已完成核对（未完成 = 全部「未核对」）
 * @param {Array} diffs 差异项 [{ subject, visit, item, crf, source, remark }]
 */
export function buildSdvRows(prefix, subjects, visits, done, diffs = []) {
  let n = 0
  return subjects.flatMap(subject => visits.flatMap(visit => SDV_ITEMS.map(item => {
    n += 1
    const d = diffs.find(x => x.subject === subject && x.visit === visit && x.item === item)
    if (d) {
      return { id: `${prefix}-SDV-${n}`, subject, visit, item, crfValue: d.crf, sourceValue: d.source, result: '有差异', remark: d.remark }
    }
    return { id: `${prefix}-SDV-${n}`, subject, visit, item, crfValue: '', sourceValue: '', result: done ? '一致' : '未核对', remark: '' }
  })))
}

/**
 * 造一条监查任务
 * 字段与质控任务对齐（taskNo / checkStage / issueItems / history…），
 * 额外带 `monitoring`（来访计划）、`sdvRows`（源数据核查）、`visitRecords`（监查访视）。
 */
function monitoringTask(cfg) {
  const issues = cfg.issues || []
  const sdvRows = cfg.sdvSubjects?.length && cfg.sdvVisits?.length
    ? buildSdvRows(cfg.taskNo, cfg.sdvSubjects, cfg.sdvVisits, Boolean(cfg.sdvDone), cfg.sdvDiffs || [])
    : []
  const topLevel = issues.length
    ? issues.reduce((a, b) => ((LEVEL_ORDER[b.level] || 2) > (LEVEL_ORDER[a.level] || 2) ? b : a), issues[0]).level
    : ''
  return {
    id: cfg.id,
    taskNo: cfg.taskNo,
    projectNo: cfg.projectNo,
    projectName: cfg.projectName,
    qualityType: '监查',
    checkStage: cfg.checkStage || '按监查计划',
    frequency: '按监查计划',
    scope: cfg.scope,
    owner: cfg.owner,
    checker: cfg.checker,
    cra: cfg.cra,
    dueDate: cfg.dueDate,
    status: cfg.status,
    createdAt: cfg.createdAt,
    updatedAt: cfg.updatedAt,
    monitoring: cfg.monitoring,
    sdvPlan: cfg.sdvSubjects?.length
      ? { subjects: cfg.sdvSubjects, visits: cfg.sdvVisits, ratio: cfg.sdvRatio || 30 }
      : null,
    sdvRows,
    visitRecords: cfg.visitRecords || [],
    issueCount: issues.length,
    issueLevel: topLevel,
    issueContent: issues.map((x, i) => `${i + 1}. [${x.label || '发现项'}] ${x.item}`).join('；'),
    issueItems: issues.map((x, i) => ({
      uid: `m${cfg.id}-${i + 1}`,
      source: x.source || 'sdv',
      label: x.label || 'SDV 差异',
      code: x.code || '',
      category: x.category || '',
      item: x.item,
      remark: x.remark || '',
      level: x.level || '一般',
      title: x.title || '',
      suggestedAction: x.suggestedAction || '',
      owner: cfg.owner,
      dueDate: cfg.dueDate,
      status: x.status || '待整改',
      response: x.response || '',
      replyBy: x.response ? cfg.owner : '',
      replyAt: x.response ? cfg.updatedAt : ''
    })),
    suggestedAction: cfg.suggestedAction || '',
    response: cfg.response || '',
    reportName: cfg.reportName || '',
    history: cfg.history || []
  }
}

export const monitoringRows = [
  monitoringTask({
    id: 801, taskNo: 'MON-2609-01',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    checkStage: '入组过半',
    scope: '知情同意、原始数据核对、研究药物管理',
    owner: '赵某', checker: '远**临床研究 · 王某', cra: '孙某',
    dueDate: '2026-09-25', status: '已确认',
    createdAt: '2026-09-10 09:20', updatedAt: '2026-09-15 14:05',
    monitoring: {
      type: '申办方监查', sponsor: '华**医药有限公司', executor: '远**临床研究 · 王某',
      mode: '现场', plannedDate: '2026-09-25', actualDate: '', duration: '2 天',
      contact: '赵某 / 钱某', remark: '第 3 次例行监查，需提前准备 3 例试验参与者原始病历'
    },
    sdvSubjects: ['S001-018', 'S001-019', 'S001-020'], sdvVisits: ['筛选期', 'C1D1'], sdvRatio: 30, sdvDone: false,
    history: [
      { time: '2026-09-10 09:20', action: '创建监查计划（申办方监查 · 现场 · 2026-09-25）', user: '赵某' },
      { time: '2026-09-15 14:05', action: '申办方确认来访时间与 SDV 范围（3 例 × 2 访视）', user: '远**临床研究 · 王某' }
    ]
  }),
  monitoringTask({
    id: 803, taskNo: 'MON-2608-05',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    checkStage: '入组过半',
    scope: '试验参与者入组与随访记录',
    owner: '赵某', checker: '远**临床研究 · 王某', cra: '孙某',
    dueDate: '2026-09-05', status: '已关闭',
    createdAt: '2026-08-20 10:15', updatedAt: '2026-09-05 16:30',
    monitoring: {
      type: '申办方监查', sponsor: '华**医药有限公司', executor: '远**临床研究 · 王某',
      mode: '远程', plannedDate: '2026-08-28', actualDate: '2026-08-28', duration: '1 天',
      contact: '赵某', remark: '远程监查，2 项发现已整改并获申办方确认'
    },
    sdvSubjects: ['S001-021', 'S001-022'], sdvVisits: ['筛选期', 'C1D1'], sdvRatio: 50, sdvDone: true,
    sdvDiffs: [
      { subject: 'S001-021', visit: '筛选期', item: 'AE/SAE', crf: '无 AE', source: '门诊病历记录 1 次 2 级腹泻', remark: '源文件有记录、CRF 未录入，属漏报' },
      { subject: 'S001-022', visit: 'C1D1', item: '研究药物记录', crf: '2026-08-24 09:00', source: '2026-08-24 10:30', remark: '给药时间与源文件差 1.5 小时' }
    ],
    visitRecords: [
      { date: '2026-08-28', mode: '远程', duration: '4 小时', participants: '王某（CRA）、赵某（CRC）', conclusion: 'SDV 完成 24 条，2 条差异已确认，出具监查跟进函 1 份' }
    ],
    issues: [
      { item: 'S001-021 筛选期 AE 未录入 CRF（源文件有记录）', level: '重大', category: '数据质量', label: 'SDV 差异', code: 'MON-AE-001', remark: '源文件 2 级腹泻未录入', suggestedAction: '补录 AE 并评估是否构成 SAE；核查同期其他试验参与者是否同类漏报。', status: '已关闭', response: '已补录 AE 并确认非 SAE；同期 5 例复核无同类问题。' },
      { item: 'S001-022 C1D1 给药时间与源文件不一致', level: '一般', category: '研究药物', label: 'SDV 差异', code: 'MON-IP-002', remark: 'CRF 09:00 / 源文件 10:30', suggestedAction: '以源文件为准更正 EDC 并保留更正痕迹。', status: '已关闭', response: '已按源文件更正 EDC，更正痕迹保留。' }
    ],
    response: '2 项发现已整改并经申办方确认，监查跟进函已回复。',
    reportName: 'KX301_远程监查报告_20260828.pdf',
    history: [
      { time: '2026-08-20 10:15', action: '创建监查计划（申办方监查 · 远程）', user: '赵某' },
      { time: '2026-08-28 09:10', action: '开始监查（远程）', user: '远**临床研究 · 王某' },
      { time: '2026-08-28 16:20', action: '完成 SDV 24 条，发现 2 条差异并登记发现项', user: '远**临床研究 · 王某' },
      { time: '2026-09-05 16:30', action: '全部发现项闭环，监查关闭', user: '远**临床研究 · 王某' }
    ]
  }),
  monitoringTask({
    id: 804, taskNo: 'MON-2609-03',
    projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究',
    checkStage: '按监查计划',
    scope: '试验实施合规性、药物管理、不良事件上报',
    owner: '蒋某', checker: '检查组 · 吴组长', cra: '示例受试者020',
    dueDate: '2026-10-02', status: '待回复',
    createdAt: '2026-09-05 09:00', updatedAt: '2026-09-18 17:40',
    monitoring: {
      type: '监管检查', sponsor: '省药品监督管理局', executor: '检查组 · 吴组长',
      mode: '现场', plannedDate: '2026-09-18', actualDate: '2026-09-18', duration: '1 天',
      contact: '蒋某 / 机构办', remark: '检查已结束，3 项发现需在 10 个工作日内提交整改回复（监管检查不带检查表，直接出具意见）'
    },
    visitRecords: [
      { date: '2026-09-18', mode: '现场', duration: '1 天', participants: '检查组 3 人、蒋某（PI）、机构办', conclusion: '现场检查结束，出具检查意见书 1 份、发现 3 项' }
    ],
    issues: [
      // 重大问题先进「待审批」：审批通过才进整改（2026-10-27 让演示能看到审批环节）
      { item: '试验用药品储存温度记录存在 2 天空白', level: '重大', category: '研究药物', label: '检查意见', code: 'INS-IP-001', suggestedAction: '调取温控设备原始记录补全，说明空白原因并评估药品可用性。', status: '待审批' },
      { item: '1 例试验参与者不良事件超出模拟 24 小时提醒阈值', level: '重大', category: '安全事件', label: '检查意见', code: 'INS-AE-002', suggestedAction: '说明迟报原因，完善 AE 上报时限的提醒机制。', status: '待整改' },
      { item: '研究者授权分工表未及时更新（新增 Sub-I 未授权）', level: '一般', category: '文件管理', label: '检查意见', code: 'INS-FILE-003', suggestedAction: '补签授权分工表并完成培训记录。', status: '待整改' }
    ],
    suggestedAction: '按检查意见书逐项整改，10 个工作日内提交书面回复。',
    history: [
      { time: '2026-09-05 09:00', action: '创建监查计划（监管检查 · 现场 · 2026-09-18）', user: '蒋某' },
      { time: '2026-09-18 17:40', action: '现场检查结束，登记 3 项发现项（待整改）', user: '检查组 · 吴组长' }
    ]
  }),
  monitoringTask({
    id: 805, taskNo: 'MON-2609-04',
    projectNo: 'CTMS-2026-005', projectName: '疫苗 A免疫原性与安全性试验',
    checkStage: '首例入组后',
    scope: '疫苗接种记录、安全性随访、冷链记录',
    owner: '李某', checker: '中诺临床 · 周某', cra: '周某',
    dueDate: '2026-09-30', status: '待准备',
    createdAt: '2026-09-16 11:20', updatedAt: '2026-09-16 11:20',
    monitoring: {
      type: '申办方监查', sponsor: '新**生物制品有限公司', executor: '中诺临床 · 周某',
      mode: '现场', plannedDate: '2026-09-30', actualDate: '', duration: '2 天',
      contact: '李某', remark: '首次监查，需准备冷链温度记录与接种台账'
    },
    sdvSubjects: ['S001-030', 'S001-031'], sdvVisits: ['筛选期'], sdvRatio: 100, sdvDone: false,
    history: [{ time: '2026-09-16 11:20', action: '创建监查计划（申办方监查 · 现场 · 2026-09-30）', user: '李某' }]
  }),
  monitoringTask({
    id: 806, taskNo: 'MON-2607-03',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    checkStage: '入组过半',
    scope: '研究药物管理与温控记录',
    owner: '赵某', checker: '远**临床研究 · 王某', cra: '孙某',
    dueDate: '2026-07-25', status: '已关闭',
    createdAt: '2026-07-12 09:40', updatedAt: '2026-07-25 15:10',
    monitoring: {
      type: '申办方监查', sponsor: '华**医药有限公司', executor: '远**临床研究 · 王某',
      mode: '现场', plannedDate: '2026-07-20', actualDate: '2026-07-20', duration: '1 天',
      contact: '赵某', remark: '1 项发现（温控记录缺失）已整改关闭'
    },
    sdvSubjects: ['S001-018'], sdvVisits: ['C1D1'], sdvRatio: 100, sdvDone: true,
    sdvDiffs: [
      { subject: 'S001-018', visit: 'C1D1', item: '研究药物记录', crf: '发药 1 盒', source: '发药 1 盒，但 7-18 温控记录缺失', remark: '药品温控记录缺失 1 天' }
    ],
    visitRecords: [
      { date: '2026-07-20', mode: '现场', duration: '1 天', participants: '王某（CRA）、赵某（CRC）', conclusion: 'SDV 完成 6 条，1 条差异；药品温控记录缺失已登记发现项' }
    ],
    issues: [
      { item: '试验用药品温控记录缺失 1 天（2026-07-18）', level: '一般', category: '研究药物', label: 'SDV 差异', code: 'MON-IP-004', remark: '温控记录缺失', suggestedAction: '补录说明并核对药品暴露条件，评估是否影响药品质量。', status: '已关闭', response: '已调取温控设备原始日志补全记录，药品未超温，质量不受影响。' }
    ],
    reportName: 'KX301_现场监查报告_20260720.pdf',
    history: [
      { time: '2026-07-12 09:40', action: '创建监查计划（申办方监查 · 现场 · 2026-07-20）', user: '赵某' },
      { time: '2026-07-20 15:10', action: '现场监查完成，发现 1 项（温控记录缺失）', user: '远**临床研究 · 王某' },
      { time: '2026-07-25 15:10', action: '整改复核通过，监查关闭', user: '远**临床研究 · 王某' }
    ]
  }),
  monitoringTask({
    id: 807, taskNo: 'MON-2608-09',
    projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤多中心研究',
    checkStage: '关中心前',
    scope: '药品回收、试验参与者文件、研究者文件、遗留问题',
    owner: '褚某', checker: 'CRA-郑某', cra: '郑某',
    dueDate: '2026-09-02', status: '已关闭',
    createdAt: '2026-08-29 09:35', updatedAt: '2026-09-02 17:21',
    monitoring: {
      type: '申办方监查', sponsor: '融**制药有限公司', executor: '德济医学 · 郑某',
      mode: '现场', plannedDate: '2026-08-30', actualDate: '2026-08-30', duration: '1 天',
      contact: '褚某', remark: '关中心前监查，1 项发现（药品回收数量差异）已闭环'
    },
    sdvSubjects: ['S001-024', 'S001-025'], sdvVisits: ['C2D1'], sdvRatio: 50, sdvDone: true,
    sdvDiffs: [
      { subject: 'S001-025', visit: 'C2D1', item: '研究药物记录', crf: '回收 1 盒', source: '库存流水显示 1 盒已隔离未计回收', remark: '回收数量与库存流水差 1 盒' }
    ],
    visitRecords: [
      { date: '2026-08-30', mode: '现场', duration: '1 天', participants: '郑某（CRA）、褚某（CRC）', conclusion: '关中心前监查完成，SDV 12 条、1 条差异；文件完整性与遗留问题已核对' }
    ],
    issues: [
      { item: '药品回收记录数量与库存流水存在 1 盒差异', level: '一般', category: '研究药物', label: 'SDV 差异', code: 'MON-IP-005', suggestedAction: '复盘该批次发放与回收台账，定位差异环节；差异无法闭环时按方案启动药物偏差处理。', status: '已关闭', response: '经复核为隔离药品未计入可用库存，已修正台账。' }
    ],
    reportName: 'RC88_关中心前监查报告_20260902.pdf',
    history: [
      { time: '2026-08-29 09:35', action: '创建监查计划（申办方监查 · 现场 · 2026-08-30）', user: '郑某' },
      { time: '2026-08-30 16:10', action: '现场监查完成，登记 1 项发现项', user: '郑某' },
      { time: '2026-09-02 17:21', action: '复核整改完成并关闭', user: '郑某' }
    ]
  })
]

/* ==================================================================
 * 稽查（Audit）
 *
 * 与质控 / 监查**同源**（都进 `qualityRows`），下游（问题台账 / 整改跟踪 / 关闭 / 报告 / 留痕）
 * 完全复用。与监查的差别在**上游形态**，而且是 GCP 上最实质的三条：
 *   ① 按**主题**的稽查检查表（不是按数据字段的 SDV）—— 每项要写**依据**（法规条款 / SOP 编号）
 *   ② 发现项**必须分级** Critical / Major / Minor（质控的 重大/一般/提示 是另一套语言）
 *   ③ 整改是 **CAPA**：根因分析 → 纠正措施 → 预防措施 → **有效性验证**（验证人不得是整改责任人）
 * 另外稽查**必须独立**：执行方不能是本项目组成员。
 * ================================================================== */

/**
 * 稽查分级 → 质控分级 的映射
 * 内部统计口径统一用 重大/一般/提示（问题台账的等级筛选、分析图表都基于它），
 * 但**展示**用稽查原文 Critical/Major/Minor —— 监管与申办方 QA 看的是这个。
 */
const AUDIT_LEVEL_TO_QC = { Critical: '重大', Major: '一般', Minor: '提示' }
const AUDIT_RANK = { Critical: 3, Major: 2, Minor: 1 }

/** 稽查发现项分级（GCP / ICH E6 的标准语言） */
export const auditLevelOptions = ['Critical', 'Major', 'Minor']

/** 分级定义 —— 界面上要写清楚，否则分级会各写各的 */
export const AUDIT_LEVEL_DEFS = [
  { level: 'Critical', desc: '影响试验参与者安全、权益或数据完整性，或构成重大法规违反' },
  { level: 'Major', desc: '系统性偏差 / SOP 未执行，但尚未直接影响试验参与者安全或关键数据' },
  { level: 'Minor', desc: '个别记录不完整或格式问题，不影响数据可靠性与试验参与者权益' }
]

/** 稽查类型（监管核查不在这里 —— 它是监管机构来访，归「监查记录」的监管检查） */
export const auditTypeOptions = ['申办方 QA 稽查', '独立第三方稽查']

/** 稽查状态流转 */
export const auditFlow = ['待准备', '已确认', '进行中', 'CAPA中', '已关闭']

/** 状态推进按钮的文案 */
export const AUDIT_ACTIONS = { '待准备': '确认稽查', '已确认': '开始稽查', '进行中': '结束稽查' }

/**
 * 稽查检查表模板 —— 按**主题**（不是按数据字段）
 * 每项带 `basis`（法规条款 / SOP 编号），这是稽查区别于质控·监查的关键列
 */
export const AUDIT_CHECKLIST = [
  { topic: '法规符合性', items: [
    { item: '试验取得 NMPA 临床试验许可且在有效期内', basis: 'GCP 第十条' },
    { item: '机构备案的专业组与试验范围匹配', basis: 'GCP 第九条 / SOP-ORG-002' },
    { item: '研究者已签署利益冲突声明并归档', basis: 'GCP 第十二条' }
  ] },
  { topic: '知情同意流程', items: [
    { item: 'ICF 版本经伦理批准且为试验参与者签署的最新版', basis: 'GCP 第二十三条' },
    { item: 'ICF 签署日期早于任何试验相关操作', basis: 'GCP 第二十三条' },
    { item: 'ICF 修改后已重新取得受影响试验参与者同意', basis: 'GCP 第二十四条' }
  ] },
  { topic: '数据完整性与可溯源性', items: [
    { item: '源数据可溯源，修改留痕且附理由', basis: 'ICH E6(R3) 4.9 / ALCOA+' },
    { item: 'EDC 稽查轨迹开启并完整保留', basis: '21 CFR Part 11' },
    { item: '盲底与随机号管理符合方案要求', basis: 'GCP 第五十二条' }
  ] },
  { topic: '试验用药品管理', items: [
    { item: '药品接收、发放、回收、退回台账一致', basis: 'GCP 第二十九条' },
    { item: '储存温湿度全程记录，超温有评估与处理记录', basis: 'GCP 第二十九条 / SOP-IP-004' },
    { item: '盲态药品的揭盲记录符合规定', basis: 'GCP 第五十三条' }
  ] },
  { topic: '安全性事件上报', items: [
    { item: '核对 SAE 按适用要求立即书面报告及后续随访', basis: 'GCP 第二十六条' },
    { item: '核对申办者按适用要求评估并报告 SUSAR', basis: '《药物警戒质量管理规范》' },
    { item: '随访报告完整，转归明确', basis: 'GCP 第二十六条' }
  ] },
  { topic: '文件体系（TMF / ISF）', items: [
    { item: 'TMF 目录完整、必备文件无缺失', basis: 'ICH E6(R3) 8 / DIA TMF RM' },
    { item: 'ISF 与 TMF 文件一致、版本受控', basis: 'GCP 第三十条' },
    { item: '文件归档与保存期限符合要求', basis: 'GCP 第七十九条' }
  ] },
  { topic: '人员资质与培训', items: [
    { item: '研究者资质、GCP 证书在有效期内', basis: 'GCP 第十六条' },
    { item: '授权分工表与实际执行一致并及时更新', basis: 'GCP 第十七条' },
    { item: '培训记录完整，方案与 SOP 培训可追溯', basis: 'GCP 第十八条' }
  ] }
]

/**
 * 可维护的稽查检查项字典（主题 → 检查项）
 *
 * `AUDIT_CHECKLIST` 只是**默认种子**；真正生效的是这个 reactive 单例。
 * 配置页（质控管理 → 配置 → 检查项字典）直接改它，`buildAuditItems` 新建稽查任务时读取当前值。
 * ⚠️ 已生成的稽查任务持有的是**快照**（auditItems），改字典不追溯历史任务。
 */
export const auditChecklist = reactive(
  AUDIT_CHECKLIST.map((g, gi) => ({
    topic: g.topic,
    items: g.items.map((it, ii) => ({
      id: `AUD-${gi + 1}-${ii + 1}`,
      item: it.item,
      basis: it.basis,
      enabled: true
    }))
  }))
)

let __auditItemSeq = 0
function newAuditItemId() {
  return 'AUD-' + Date.now().toString(36) + '-' + (__auditItemSeq++).toString(36)
}

/** 新增检查项（主题不存在则自动建主题）；返回新项 id */
export function addAuditItem({ topic, item, basis, enabled = true }) {
  const name = String(topic || '').trim()
  if (!name) return ''
  let group = auditChecklist.find(g => g.topic === name)
  if (!group) { group = { topic: name, items: [] }; auditChecklist.push(group) }
  const it = { id: newAuditItemId(), item: String(item || '').trim(), basis: String(basis || '').trim(), enabled }
  group.items.push(it)
  return it.id
}

/** 保存检查项（就地改 item / basis / enabled） */
export function saveAuditItem(id, patch) {
  for (const g of auditChecklist) {
    const it = g.items.find(x => x.id === id)
    if (it) { Object.assign(it, patch); return true }
  }
  return false
}

/** Move an item between topics without changing its stable identifier. */
export function moveAuditItemToTopic(id, topic, patch) {
  const name = String(topic || '').trim()
  if (!name) return false
  const matches = auditChecklist.flatMap(group => group.items.filter(item => item.id === id).map(item => ({ group, item })))
  if (matches.length !== 1) return false
  const { group, item } = matches[0]
  let target = auditChecklist.find(row => row.topic === name)
  if (!target) { target = { topic: name, items: [] }; auditChecklist.push(target) }
  if (group !== target) { group.items.splice(group.items.indexOf(item), 1); target.items.push(item) }
  Object.assign(item, patch)
  return true
}

/** 删除检查项 */
export function removeAuditItem(id) {
  for (const g of auditChecklist) {
    const i = g.items.findIndex(x => x.id === id)
    if (i >= 0) { g.items.splice(i, 1); return true }
  }
  return false
}

/** 在所属主题内上移 / 下移（dir = -1 / +1） */
export function moveAuditItem(id, dir) {
  for (const g of auditChecklist) {
    const i = g.items.findIndex(x => x.id === id)
    if (i >= 0) {
      const j = i + dir
      if (j < 0 || j >= g.items.length) return false
      const [it] = g.items.splice(i, 1)
      g.items.splice(j, 0, it)
      return true
    }
  }
  return false
}

/** 恢复默认字典 */
export function resetAuditChecklist() {
  auditChecklist.splice(0, auditChecklist.length,
    ...AUDIT_CHECKLIST.map((g, gi) => ({
      topic: g.topic,
      items: g.items.map((it, ii) => ({ id: `AUD-${gi + 1}-${ii + 1}`, item: it.item, basis: it.basis, enabled: true }))
    }))
  )
}

/**
 * 生成稽查检查表明细
 * @param {string} prefix 稽查编号（保证 id 唯一）
 * @param {number} evaluated 已评估到第几项（其余为「未评估」）；传 AUDIT_CHECKLIST 总项数即全部完成
 * @param {object} overrides { '主题|检查项': { result, evidence } } —— 只写非「符合」的项
 */
export function buildAuditItems(prefix, evaluated, overrides = {}) {
  let n = 0
  // 读**可维护字典**（只取启用项）—— 新增/停用/删除即时反映到新建的稽查任务
  return auditChecklist.flatMap(group =>
    group.items.filter(it => it.enabled !== false).map(it => {
      n += 1
      const o = overrides[`${group.topic}|${it.item}`]
      return {
        id: `${prefix}-AI-${n}`,
        topic: group.topic,
        item: it.item,
        basis: it.basis,
        result: o ? o.result : (n <= evaluated ? '符合' : '未评估'),
        evidence: o ? (o.evidence || '') : ''
      }
    })
  )
}

/** 当前字典的启用项总数（随维护实时变化） */
export function auditItemTotal() {
  return auditChecklist.reduce((s, g) => s + g.items.filter(it => it.enabled !== false).length, 0)
}

/** 种子总项数（默认 21 项）—— 兼容旧引用 */
export const AUDIT_ITEM_TOTAL = AUDIT_CHECKLIST.reduce((s, g) => s + g.items.length, 0)

/**
 * 造一条稽查任务
 * 与监查任务同源（都进 qualityRows），额外带 `audit`（稽查计划）、`auditItems`（检查表）。
 * 发现项仍写 `issueItems`，但多带 `auditLevel`（分级）与 `capa`（根因/纠正/预防/有效性验证）。
 */
function auditTask(cfg) {
  const findings = cfg.findings || []
  const items = buildAuditItems(cfg.taskNo, cfg.evaluated || 0, cfg.overrides || {})
  return {
    id: cfg.id,
    taskNo: cfg.taskNo,
    projectNo: cfg.projectNo,
    projectName: cfg.projectName,
    qualityType: '稽查',
    checkStage: cfg.checkStage || '按稽查计划',
    frequency: '按稽查计划',
    scope: cfg.scope,
    owner: cfg.owner,
    checker: cfg.checker,
    cra: cfg.cra || '',
    dueDate: cfg.dueDate,
    status: cfg.status,
    createdAt: cfg.createdAt,
    updatedAt: cfg.updatedAt,
    audit: cfg.audit,
    auditItems: items,
    issueCount: findings.length,
    issueLevel: findings.length
      ? AUDIT_LEVEL_TO_QC[findings.reduce((a, b) => ((AUDIT_RANK[b.level] || 0) > (AUDIT_RANK[a.level] || 0) ? b : a), findings[0]).level]
      : '',
    issueContent: findings.map((x, i) => `${i + 1}. [${x.level}] ${x.item}`).join('；'),
    issueItems: findings.map((x, i) => ({
      uid: `a${cfg.id}-${i + 1}`,
      source: 'audit',
      label: '稽查发现项',
      auditItemId: x.auditItemId || '',
      auditLevel: x.level,
      code: x.code || '',
      category: x.category || '',
      item: x.item,
      remark: x.remark || '',
      level: AUDIT_LEVEL_TO_QC[x.level] || '一般',
      title: x.title || '',
      suggestedAction: x.suggestedAction || '',
      owner: cfg.owner,
      dueDate: cfg.dueDate,
      status: x.status || '待整改',
      response: x.capa?.corrective || '',
      replyBy: x.capa?.submittedBy || '',
      replyAt: x.capa?.submittedAt || '',
      capa: x.capa || { rootCause: '', corrective: '', preventive: '', owner: '', dueDate: '', submittedAt: '', submittedBy: '', verified: false, verifiedBy: '', verifiedAt: '', verifyNote: '' }
    })),
    suggestedAction: cfg.suggestedAction || '',
    response: cfg.response || '',
    reportName: cfg.reportName || '',
    history: cfg.history || []
  }
}

export const auditRows = [
  auditTask({
    id: 901, taskNo: 'AUD-2609-01',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    checkStage: '入组过半',
    scope: '知情同意流程、数据可溯源性、试验用药品管理',
    owner: '钱某', checker: '第三方 · 泰格稽查部', cra: '孙某',
    dueDate: '2026-09-30', status: '进行中',
    createdAt: '2026-09-12 10:30', updatedAt: '2026-09-20 17:20',
    audit: {
      type: '独立第三方稽查', auditor: '第三方 · 泰格稽查部', sponsor: '华**医药有限公司',
      basis: 'GCP 2020 / ICH E6(R3) / 机构 SOP 体系',
      mode: '现场', plannedDate: '2026-09-20', actualDate: '2026-09-20', duration: '2 天',
      scopeStatement: '本中心 2026 年度独立稽查，覆盖知情同意、数据可溯源与药品管理三条主线',
      independent: true,
      remark: '稽查员与项目组无关联，独立于项目管理线'
    },
    evaluated: 16,
    overrides: {
      '知情同意流程|ICF 签署日期早于任何试验相关操作': { result: '不符合', evidence: 'S001-019 首次给药 2026-08-21，ICF 签署 2026-08-21 但给药在签署前 2 小时（EDC 给药时间 09:15，ICF 11:20）' },
      '试验用药品管理|储存温湿度全程记录，超温有评估与处理记录': { result: '不符合', evidence: '2026-08-30 至 08-31 温控记录缺失 2 天，且无超温评估记录' },
      '数据完整性与可溯源性|EDC 稽查轨迹开启并完整保留': { result: '部分符合', evidence: '轨迹已开启，但 3 条数据修改未填写修改理由' }
    },
    findings: [
      { level: 'Critical', category: '知情同意', code: 'AUD-IC-001', auditItemId: 'AUD-2609-01-AI-5',
        item: 'S001-019 ICF 签署时间晚于首次给药，违反 GCP 第二十三条',
        remark: 'EDC 给药时间 09:15，ICF 签署 11:20；属关键合规缺陷',
        suggestedAction: '立即停止该试验参与者的试验相关操作并评估风险；追溯同类情况；对 CRC 与研究者重新培训知情同意流程。',
        status: '待整改' },
      { level: 'Major', category: '研究药物', code: 'AUD-IP-002', auditItemId: 'AUD-2609-01-AI-11',
        item: '试验用药品温控记录缺失 2 天且无超温评估',
        remark: '2026-08-30 至 08-31 无温控记录',
        suggestedAction: '调取温控设备原始日志补全；评估药品暴露条件；修订冷链管理 SOP 并增加告警。',
        status: '待整改' }
    ],
    history: [
      { time: '2026-09-12 10:30', action: '创建稽查计划（独立第三方稽查 · 现场 · 2026-09-20）', user: '钱某' },
      { time: '2026-09-18 15:00', action: '确认稽查日期与检查表范围', user: '第三方 · 泰格稽查部' },
      { time: '2026-09-20 09:00', action: '开始稽查（现场）', user: '第三方 · 泰格稽查部' },
      { time: '2026-09-20 17:20', action: '检查表已评估 16/21 项，登记 2 条发现项（Critical 1 / Major 1）', user: '第三方 · 泰格稽查部' }
    ]
  }),
  auditTask({
    id: 902, taskNo: 'AUD-2608-02',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    checkStage: '入组过半',
    scope: '文件体系（TMF / ISF）、人员资质与培训',
    owner: '赵某', checker: 'QA-华某', cra: '孙某',
    dueDate: '2026-08-25', status: '已关闭',
    createdAt: '2026-08-10 09:15', updatedAt: '2026-08-25 16:40',
    audit: {
      type: '申办方 QA 稽查', auditor: 'QA-华某', sponsor: '华**医药有限公司',
      basis: 'GCP 2020 / 申办方 SOP-QA-003',
      mode: '远程', plannedDate: '2026-08-18', actualDate: '2026-08-18', duration: '1 天',
      scopeStatement: '聚焦文件体系完整性与人员培训可追溯性（远程文档稽查）',
      independent: true,
      remark: '1 项 Minor 发现已 CAPA 并经有效性验证关闭'
    },
    evaluated: 21,
    overrides: {
      '文件体系（TMF / ISF）|ISF 与 TMF 文件一致、版本受控': { result: '不符合', evidence: 'ISF 中 3 份培训记录缺少受训人签名，TMF 对应文件已签署（不一致）' }
    },
    findings: [
      { level: 'Minor', category: '文件管理', code: 'AUD-FILE-003', auditItemId: 'AUD-2608-02-AI-17',
        item: 'ISF 中 3 份培训记录缺少受训人签名',
        remark: '与 TMF 对应文件不一致；不影响数据可靠性',
        suggestedAction: '补齐签名并核对同期培训记录；在培训记录模板中增加签名必填校验。',
        status: '已关闭',
        capa: {
          rootCause: '培训记录使用旧版模板（无签名栏），新版模板未同步到 ISF 归档流程',
          corrective: '已补齐 3 份记录的受训人签名，并核对同期 12 份培训记录（仅此 3 份缺失）',
          preventive: '更新培训记录模板为签名必填；在 ISF 归档检查清单中增加「培训记录签名」核对项',
          owner: '赵某', dueDate: '2026-08-25',
          submittedAt: '2026-08-22 14:10', submittedBy: '赵某',
          verified: true, verifiedBy: 'QA-华某', verifiedAt: '2026-08-25 16:40',
          verifyNote: '抽查 8 份新模板培训记录，签名齐全；归档检查清单已更新并培训 CRC，有效性确认通过'
        } }
    ],
    response: 'CAPA 已提交并经 QA 有效性验证通过，发现项关闭。',
    reportName: 'KX301_QA稽查报告_20260818.pdf',
    history: [
      { time: '2026-08-10 09:15', action: '创建稽查计划（申办方 QA 稽查 · 远程 · 2026-08-18）', user: '赵某' },
      { time: '2026-08-18 16:30', action: '检查表 21/21 项评估完成，登记 1 条发现项（Minor）', user: 'QA-华某' },
      { time: '2026-08-22 14:10', action: '提交 CAPA（根因 / 纠正 / 预防）', user: '赵某' },
      { time: '2026-08-25 16:40', action: 'CAPA 有效性验证通过，发现项关闭', user: 'QA-华某' }
    ]
  }),
  auditTask({
    id: 903, taskNo: 'AUD-2609-02',
    projectNo: 'CTMS-2026-005', projectName: '疫苗 A免疫原性与安全性试验',
    checkStage: '首例入组后',
    scope: '全流程合规性、ICF 完整性、数据可溯源性',
    owner: '李某', checker: '第三方 · 泰格稽查部', cra: '周某',
    dueDate: '2026-10-12', status: '待准备',
    createdAt: '2026-09-18 16:40', updatedAt: '2026-09-18 16:40',
    audit: {
      type: '独立第三方稽查', auditor: '第三方 · 泰格稽查部', sponsor: '新**生物制品有限公司',
      basis: 'GCP 2020 / ICH E6(R3)',
      mode: '现场', plannedDate: '2026-10-12', actualDate: '', duration: '3 天',
      scopeStatement: '年度独立稽查，范围覆盖全部在研试验参与者',
      independent: true,
      remark: '首次独立稽查，需提前准备 TMF / ISF 与全部源文件'
    },
    evaluated: 0,
    history: [{ time: '2026-09-18 16:40', action: '创建稽查计划（独立第三方稽查 · 现场 · 2026-10-12）', user: '李某' }]
  })
]

export const qualityRows = [
  {
    id: 701,
    taskNo: 'QC-260903-01',
    planNo: 'QCP-2607-001',
    sopTemplateId: 'SOP-QC-GENERAL',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    qualityType: '阶段质控',
    checkStage: '入组过半',
    frequency: '按里程碑',
    scope: '知情同意、既往用药、关键疗效与安全性数据',
    issueLevel: '重大',
    issueCount: 2,
    issueContent: '原始病历与CRF中既往用药日期不一致；1例知情同意签署时间需复核。',
    suggestedAction: '逐例核对原始病历与 CRF 用药记录，修正不一致项；补充知情同意签署时间的复核记录并留痕。',
    owner: '赵某',
    checker: '质控管理员-周某',
    cra: '孙某',
    dueDate: '2026-09-05',
    status: '整改中',
    createdAt: '2026-09-01 09:20',
    updatedAt: '2026-09-03 08:42',
    checklist: '知情同意；入排标准；既往用药；AE/SAE；主要疗效指标；药品记录',
    response: 'CRC已核对原始病历，正在补充说明并提交研究者确认。',
    replyBy: '赵某',
    replyAt: '2026-09-03 08:42',
    reportName: '',
    history: [
      { time: '2026-09-01 09:20', action: '创建质控任务', user: '周某' },
      { time: '2026-09-02 15:08', action: '完成核查并发现2个问题', user: '周某' },
      { time: '2026-09-03 08:42', action: 'CRC提交整改回复', user: '赵某' }
    ]
  },
  {
    id: 702,
    taskNo: 'QC-260902-07',
    planNo: 'QCP-2607-004',
    sopTemplateId: 'SOP-QC-GENERAL',
    projectNo: 'CTMS-2026-003',
    projectName: '新型抗凝药房颤研究',
    qualityType: '例行质控',
    checkStage: '常规检查',
    frequency: '每月',
    scope: '知情同意、入组流程、访视记录、数据录入及时性',
    issueLevel: '一般',
    issueCount: 1,
    issueContent: '知情同意签署日期缺少研究者确认。',
    suggestedAction: '请研究者在知情同意书原件补签日期确认，并同步扫描件至研究者文件夹。',
    owner: '吴某',
    checker: '质控管理员-王某',
    cra: '何某',
    dueDate: '2026-09-06',
    status: '待回复',
    createdAt: '2026-09-02 10:15',
    updatedAt: '2026-09-02 16:33',
    checklist: '知情同意；访视记录；实验室检查；数据录入；质疑回复',
    response: '',
    reportName: '',
    history: [
      { time: '2026-09-02 10:15', action: '创建月度质控任务', user: '王某' },
      { time: '2026-09-02 16:33', action: '发出整改通知', user: '王某' }
    ]
  },
  {
    id: 703,
    taskNo: 'QC-260831-12',
    projectNo: 'CTMS-2026-005',
    projectName: '疫苗 A 试验',
    qualityType: '专项质控',
    checkStage: '首例入组',
    frequency: '一次性',
    scope: '首例试验参与者访视执行和源数据完整性',
    issueLevel: '提示',
    issueCount: 1,
    issueContent: '访视记录上传延迟超过24小时。',
    suggestedAction: '明确访视记录 24 小时内上传要求，逾期由 CRC 说明原因并纳入中心培训。',
    owner: '施某',
    checker: '质控管理员-周某',
    cra: '戚某',
    dueDate: '2026-09-03',
    status: '已逾期',
    createdAt: '2026-08-31 13:10',
    updatedAt: '2026-09-03 09:02',
    checklist: '首例入组资料；访视执行；样本处理；源数据上传',
    response: '已补传文件，待质控管理员复核。',
    replyBy: '施某',
    replyAt: '2026-09-03 09:02',
    reportName: '',
    history: [
      { time: '2026-08-31 13:10', action: '首例入组触发质控任务', user: '系统' },
      { time: '2026-09-01 11:46', action: '发现访视记录上传延迟', user: '周某' },
      { time: '2026-09-03 09:02', action: '系统标记为已逾期', user: '系统' }
    ]
  },
  {
    id: 706,
    taskNo: 'QC-260903-09',
    planNo: 'QCP-2607-002',
    sopTemplateId: 'SOP-QC-GENERAL',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    qualityType: '例行质控',
    checkStage: '常规检查',
    frequency: '每月',
    scope: '知情同意、访视执行、原始数据上传及时性',
    issueLevel: '一般',
    issueCount: 1,
    issueContent: 'V2访视实验室检查报告上传时间晚于规定时限。',
    suggestedAction: '补传 V2 实验室报告并说明延迟原因；后续按访视时间窗提前预约检查。',
    owner: '赵某',
    checker: '质控管理员-周某',
    cra: '孙某',
    dueDate: '2026-09-07',
    status: '待回复',
    createdAt: '2026-09-02 11:30',
    updatedAt: '2026-09-03 10:16',
    checklist: '知情同意；访视执行；实验室报告；源数据上传；EDC录入',
    response: '',
    replyBy: '',
    replyAt: '',
    reportName: '',
    history: [
      { time: '2026-09-02 11:30', action: '创建例行质控任务', user: '周某' },
      { time: '2026-09-03 10:16', action: '登记一般问题并等待责任人回复', user: '周某' }
    ]
  },
  {
    id: 707,
    taskNo: 'QC-260901-06',
    planNo: 'QCP-2607-003',
    sopTemplateId: 'SOP-QC-FIRST',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    qualityType: '专项质控',
    checkStage: '首例入组',
    frequency: '一次性',
    scope: '首例知情同意、入排标准和给药前检查',
    issueLevel: '提示',
    issueCount: 1,
    issueContent: '首例筛选日志中备注字段填写不完整。',
    suggestedAction: '补全首例筛选日志备注，并对筛选期日志填写开展一次专项自查。',
    owner: '赵某',
    checker: '质控管理员-周某',
    cra: '孙某',
    dueDate: '2026-09-03',
    status: '已关闭',
    createdAt: '2026-09-01 08:40',
    updatedAt: '2026-09-02 17:12',
    checklist: '知情同意；入排标准；筛选日志；基线检查；首次给药',
    response: 'CRC已补充筛选日志备注并由研究者确认。',
    replyBy: '赵某',
    replyAt: '2026-09-02 15:28',
    reportName: 'QC-260901-06_质控报告.pdf',
    history: [
      { time: '2026-09-01 08:40', action: '创建首例专项质控任务', user: '周某' },
      { time: '2026-09-02 15:28', action: '回复质控问题', user: '赵某' },
      { time: '2026-09-02 17:12', action: '生成质控报告并关闭任务', user: '周某' }
    ]
  },
  {
    id: 705,
    taskNo: 'QC-260903-08',
    projectNo: 'CTMS-2026-003',
    projectName: '新型抗凝药房颤研究',
    qualityType: '阶段质控',
    checkStage: '入组过半',
    frequency: '按里程碑',
    scope: '入排标准、随机分组、主要终点数据、AE记录',
    issueLevel: '一般',
    issueCount: 0,
    issueContent: '',
    owner: '吴某',
    checker: '质控管理员-王某',
    cra: '何某',
    dueDate: '2026-09-08',
    status: '待执行',
    createdAt: '2026-09-03 09:12',
    updatedAt: '2026-09-03 09:12',
    checklist: '入排标准；随机分组；主要终点；AE/SAE；合并用药',
    response: '',
    reportName: '',
    history: [{ time: '2026-09-03 09:12', action: '入组过半里程碑自动创建质控任务', user: '系统' }]
  }
  , ...monitoringRows
  , ...auditRows
]

/* ---------------- SOP 模板维护 ---------------- */

/** 版本号递增：V3.0 → V3.1（非法值回落到 V1.0） */
export function bumpSopVersion(v) {
  const m = /^V?(\d+)\.(\d+)$/.exec(String(v || '').trim())
  if (!m) return 'V1.0'
  return `V${m[1]}.${Number(m[2]) + 1}`
}

export function findSopTemplate(id) {
  return qualitySopTemplates.find(t => t.id === id) || null
}

/** 启用的模板（新建计划/任务时的下拉数据源） */
export function enabledSopTemplates() {
  return qualitySopTemplates.filter(t => t.enabled !== false)
}

function uniqueSopTemplateId() {
  const base = `SOP-QC-${Date.now()}`
  let id = base, suffix = 1
  while (qualitySopTemplates.some(template => template.id === id)) id = `${base}-${suffix++}`
  return id
}

/** 新增模板（检查项默认为空，逐项维护） */
export function addSopTemplate(payload) {
  const t = {
    id: uniqueSopTemplateId(),
    code: payload.code || 'SOP-QC-NEW',
    name: payload.name || '未命名检查表',
    version: payload.version || 'V1.0',
    applicableType: payload.applicableType || '例行/阶段质控',
    note: payload.note || '',
    enabled: true,
    items: []
  }
  qualitySopTemplates.push(t)
  return t
}

/** 保存模板基本信息（名称/编号/适用类型/备注 —— 不改版本号） */
export function saveSopTemplate(id, patch) {
  const t = findSopTemplate(id)
  if (!t) return null
  Object.assign(t, patch)
  return t
}

/** 复制模板（版本回到 V1.0，检查项深拷贝） */
export function copySopTemplate(id) {
  const src = findSopTemplate(id)
  if (!src) return null
  const baseCode = `${src.code}-C`
  let code = baseCode, suffix = 2
  while (qualitySopTemplates.some(template => template.code === code)) code = `${baseCode}${suffix++}`
  const t = {
    id: uniqueSopTemplateId(),
    code,
    name: `${src.name}（副本）`,
    version: 'V1.0',
    applicableType: src.applicableType,
    note: `复制自 ${src.code} ${src.version}`,
    enabled: true,
    items: (src.items || []).map(i => ({ ...i }))
  }
  qualitySopTemplates.push(t)
  return t
}

/** 删除模板（调用方须先做引用检查） */
export function removeSopTemplate(id) {
  const i = qualitySopTemplates.findIndex(t => t.id === id)
  if (i < 0) return false
  qualitySopTemplates.splice(i, 1)
  return true
}

/** 停用 / 启用模板 */
export function toggleSopTemplate(id) {
  const t = findSopTemplate(id)
  if (!t) return null
  t.enabled = t.enabled === false
  return t
}

/** 下一个检查项编号（沿用现有前缀，序号递增，如 G06 → G07） */
export function nextSopItemId(tpl) {
  const items = tpl?.items || []
  const nums = items.map(i => Number(String(i.id).replace(/\D/g, '')) || 0)
  const n = (nums.length ? Math.max(...nums) : 0) + 1
  const prefix = String(items[0]?.id || 'G').replace(/\d/g, '') || 'G'
  return prefix + String(n).padStart(2, '0')
}

/** 新增检查项（版本递增） */
export function addSopItem(templateId, payload) {
  const t = findSopTemplate(templateId)
  if (!t) return null
  if (!Array.isArray(t.items)) t.items = []
  const item = {
    id: payload.id || nextSopItemId(t),
    category: payload.category || '未分组',
    item: payload.item || '',
    required: payload.required !== false
  }
  t.items.push(item)
  t.version = bumpSopVersion(t.version)
  return item
}

/** 保存检查项（版本递增） */
export function saveSopItem(templateId, itemId, patch) {
  const t = findSopTemplate(templateId)
  if (!t) return null
  const it = (t.items || []).find(i => i.id === itemId)
  if (!it) return null
  Object.assign(it, patch)
  t.version = bumpSopVersion(t.version)
  return it
}

/** 删除检查项（版本递增） */
export function removeSopItem(templateId, itemId) {
  const t = findSopTemplate(templateId)
  if (!t) return false
  const i = (t.items || []).findIndex(x => x.id === itemId)
  if (i < 0) return false
  t.items.splice(i, 1)
  t.version = bumpSopVersion(t.version)
  return true
}

/** 移动检查项（同分组内上下移；版本递增） */
export function moveSopItem(templateId, itemId, delta) {
  if (delta !== -1 && delta !== 1) return false
  const t = findSopTemplate(templateId)
  if (!t) return false
  const items = t.items || []
  const i = items.findIndex(x => x.id === itemId)
  if (i < 0) return false
  const cat = items[i].category
  // 只在同分组内移动，避免打乱分组展示顺序
  let j = i + delta
  while (j >= 0 && j < items.length && items[j].category !== cat) j += delta
  if (j < 0 || j >= items.length) return false
  // Keep category slots in place: moving across another category must not
  // change the order in which the grouped list displays its categories.
  ;[items[i], items[j]] = [items[j], items[i]]
  t.version = bumpSopVersion(t.version)
  return true
}

/** 该模板的引用情况（判断能否删除 / 影响面） */
export function sopUsage(id, { tasks = [], plans = [] } = {}) {
  return {
    tasks: tasks.filter(r => r.sopTemplateId === id).length,
    plans: plans.filter(p => p.sopTemplateId === id).length
  }
}
