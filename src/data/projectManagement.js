import { reactive } from 'vue'
import { getProjectDocumentChecklist } from './projectTypeConfig.js'
import { isBlindedByDesign, blindingTypeOfDesign } from './groupDesign.js'

export const projectStats = [
  { label: '项目总数', value: 42, note: '在研 31 / 已关闭 11' },
  { label: '待受理', value: 7, note: '今日新增 2' },
  { label: '待审批', value: 9, note: '超时 1' },
  { label: '本月立项通过', value: 13, note: '通过率 86.7%' }
]

/**
 * 判断项目是否为盲法设计
 *
 * 盲法试验中研究者与试验参与者均不得知晓分组，系统需对分组信息做盲态保护。
 *
 * **判定来源：`data/groupDesign.js` 的分组与随机化设计**（在
 * 启动管理 → 方案与研究设计 → 分组与随机化设计 中维护）。
 * 未配置的项目回退到项目名称文本匹配，保持向后兼容
 * —— 原实现只有名称匹配，项目名里没写「双盲」的盲法试验会漏保护。
 */
export function isBlindedProject(projectNo) {
  const p = projectRows.find(x => x.projectNo === projectNo)
  const text = p ? [p.name, p.shortName, p.description].filter(Boolean).join(' ') : ''
  return isBlindedByDesign(projectNo, text)
}

/** 盲法类型文案 */
export function blindedTypeOf(projectNo) {
  const p = projectRows.find(x => x.projectNo === projectNo)
  const text = p ? [p.name, p.shortName, p.description].filter(Boolean).join(' ') : ''
  return blindingTypeOfDesign(projectNo, text)
}

/**
 * 项目主数据 —— **模块级响应式单例**
 *
 * 必须响应式：立项申请提交后会往这里新增项目（ProjectDisplayTable.addProject），
 * 而**十余处**都直接读这个数组 —— 工作区（useWorkspaceProject）、顶部项目切换
 * （MainLayout）、工作台（WorkbenchView）、项目档案、启动准备、平台管理等。
 *
 * 如果它是普通数组、或各组件各复制一份，新建的项目就只有「项目列表」页能看到，
 * 点「进入项目」会因为工作区按 projectId 查不到而进不去 —— 表现为功能断裂。
 */
export const projectRows = reactive([
  { id: 1, projectNo: 'CTMS-2026-001', shortName: 'CT-101实体瘤I期', name: '评价CT-101治疗晚期实体瘤的I期临床试验', sponsor: '华**医药有限公司', cro: '远**临床研究', type: '药物临床试验', subType: '注册类药物临床试验', phase: '实施阶段', pi: '钱某', department: '肿瘤科', startupDate: '2026-06-18', progress: 72, status: '进行中' },
  {
    id: 2,
    projectNo: 'CTMS-2026-002',
    shortName: 'ABX-102随机对照',
    name: 'ABX-102联合标准治疗的随机、双盲、对照研究',
    sponsor: '益**生物技术有限公司',
    cro: '昌明临床',
    type: '药物临床试验',
    subType: '注册类药物临床试验',
    phase: '立项阶段',
    pi: '秦某',
    department: '血液科',
    startupDate: '2026-08-27',
    progress: 38,
    status: '待审批',
    approvalFlow: [
      { id: 'submit', name: '申请人提交', role: '申办方 / CRO', mode: '串行', status: 'passed', approver: '曹某', time: '2026-08-27 09:18', opinion: '立项申请及资料已提交。' },
      { id: 'formal', name: '机构办公室形式审查', role: '机构办秘书', mode: '串行', status: 'passed', approver: '孙老师', time: '2026-08-28 10:26', opinion: '资料完整，符合立项受理要求。' },
      { id: 'professional', name: '专业组审核', role: '专业组长 + 药品管理员', mode: '并行', status: 'current', approver: '', time: '', opinion: '' },
      { id: 'director', name: '机构主任审批', role: '机构主任', mode: '串行', status: 'pending', approver: '', time: '', opinion: '' },
      { id: 'certificate', name: '生成立项批件', role: '系统自动', mode: '系统', status: 'pending', approver: '', time: '', opinion: '' }
    ]
  },
  { id: 3, projectNo: 'CTMS-2026-003', shortName: '新型抗凝药房颤研究', name: '新型抗凝药在非瓣膜性房颤患者中的安全性研究', sponsor: '明**医药有限公司', cro: '自管项目', type: '药物临床试验', subType: '上市后药物研究', phase: '实施阶段', pi: '蒋某', department: '心内科', startupDate: '2026-04-26', progress: 64, status: '进行中' },
  { id: 4, projectNo: 'CTMS-2026-004', shortName: 'CT-201淋巴瘤研究', name: 'CT-201用于复发难治淋巴瘤的多中心临床研究', sponsor: '融**制药有限公司', cro: '德济医学', type: '药物临床试验', subType: '注册类药物临床试验', phase: '关中心阶段', pi: '韩某', department: '血液科', startupDate: '2025-11-12', progress: 94, status: '关中心' },
  { id: 5, projectNo: 'CTMS-2026-005', shortName: '疫苗 A 试验', name: '疫苗 A 免疫原性与安全性临床试验', sponsor: '新**生物制品有限公司', cro: '中诺临床', type: '药物临床试验', subType: '疫苗临床试验', phase: '实施阶段', pi: '李某', department: '感染科', startupDate: '2026-02-20', progress: 58, status: '进行中' }
])

function buildMockApplicationDocuments(type, subType, prefix) {
  return getProjectDocumentChecklist(type, subType).map((item, index) => ({
    key: item.key,
    category: item.category,
    name: item.name,
    required: item.required,
    fileName: `${prefix}_${String(index + 1).padStart(2, '0')}_${item.key}.${item.key.includes('team') ? 'xlsx' : 'pdf'}`,
    size: (420 + index * 137) * 1024,
    type: item.key.includes('team') ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
    raw: null,
    updatedAt: `2026-08-${String(20 + (index % 8)).padStart(2, '0')} ${String(9 + (index % 7)).padStart(2, '0')}:${String(10 + (index * 7) % 50).padStart(2, '0')}`,
    uploader: '曹某',
    status: '已上传'
  }))
}

projectRows.forEach((row) => {
  if (!row.applicationDocuments) {
    row.applicationDocuments = buildMockApplicationDocuments(row.type, row.subType, row.projectNo.replace(/[^A-Za-z0-9]/g, ''))
    row.applicationCompleteness = 100
    row.applicationSubmittedAt = row.startupDate ? `${row.startupDate} 09:30` : '2026-08-27 09:30'
  }
})

/**
 * 材料评审（机构侧立项前评估）
 * 中国市场主流 CTMS 口径：申办方/ CRO 提交材料后，由机构办形式审查 →
 * 专业科室（PI 资源与专业匹配）→ 药物/器械管理员（管理能力）并行评估 →
 * 机构办综合结论；结论为「通过 / 补充资料 / 不通过」，通过后方可发起立项申请。
 */
export const intentionRows = [
  {
    id: 'INT-260901-01', projectName: 'XYZ-201用于晚期胃癌的II期临床试验', sponsor: '联**医药',
    projectType: '药物临床试验', projectSubType: '注册类药物临床试验',
    source: '申办方直投', contact: '曹某 / 138****1120', contactName: '曹某', contactPhone: '138****1120',
    pi: '喻某', department: '肿瘤科',
    plannedEnrollment: 120, durationMonths: 24, budget: '¥ 3,200,000', gcpCertified: true,
    submittedAt: '2026-09-01 10:18', status: '待机构评估', opinion: '', evaluator: '', evaluatedAt: ''
  },
  {
    id: 'INT-260829-03', projectName: 'GLP-1长效制剂肥胖症III期研究', sponsor: '正**新药',
    projectType: '药物临床试验', projectSubType: '注册类药物临床试验',
    source: 'CRO 推荐', contact: '马某 / 139****2288', contactName: '马某', contactPhone: '139****2288',
    pi: '严某', department: '内分泌科',
    plannedEnrollment: 260, durationMonths: 30, budget: '¥ 6,800,000', gcpCertified: true,
    submittedAt: '2026-08-29 15:44', status: '已通过', opinion: '项目方向及资源匹配，科室具备相应病源与资质，可进入立项。',
    evaluator: '孙老师（机构办）', evaluatedAt: '2026-08-31 16:20'
  },
  {
    id: 'INT-260828-02', projectName: '儿童流感疫苗免疫桥接研究', sponsor: '新**生物制品有限公司',
    projectType: '药物临床试验', projectSubType: '疫苗临床试验',
    source: '外网申报', contact: '孙某 / 136****7609', contactName: '孙某', contactPhone: '136****7609',
    pi: '李某', department: '感染科',
    plannedEnrollment: 180, durationMonths: 18, budget: '¥ 2,400,000', gcpCertified: false,
    submittedAt: '2026-08-28 09:21', status: '补充资料', opinion: '请补充中心计划入组人数、研究周期，以及 PI 的 GCP 培训证书。',
    evaluator: '孙老师（机构办）', evaluatedAt: '2026-08-30 10:05'
  },
  {
    id: 'INT-260825-07', projectName: 'ZK-19真实世界安全性研究', sponsor: '明**医药有限公司',
    projectType: '药物临床试验', projectSubType: '上市后药物研究',
    source: '申办方直投', contact: '戚某 / 135****0871', contactName: '戚某', contactPhone: '135****0871',
    pi: '蒋某', department: '心内科',
    plannedEnrollment: 500, durationMonths: 36, budget: '¥ 1,800,000', gcpCertified: true,
    submittedAt: '2026-08-25 13:10', status: '不通过', opinion: '当前心内科同期同类项目 3 项，研究者资源与研究护士人力暂不匹配，建议延后或调整科室。',
    evaluator: '褚主任（机构办）', evaluatedAt: '2026-08-27 09:40'
  },
  {
    id: 'INT-260822-04', projectName: 'BR-07用于中重度哮喘的IIb期研究', sponsor: '安**生物医药',
    projectType: '药物临床试验', projectSubType: '注册类药物临床试验',
    source: '院内推荐', contact: '苗某 / 137****3345', contactName: '苗某', contactPhone: '137****3345',
    pi: '方某', department: '呼吸科',
    plannedEnrollment: 96, durationMonths: 20, budget: '¥ 2,900,000', gcpCertified: true,
    submittedAt: '2026-08-22 11:02', status: '已通过', opinion: '呼吸科病源充足，PI 具备 II 期研究经验，同意立项。',
    evaluator: '孙老师（机构办）', evaluatedAt: '2026-08-24 15:12'
  },
  {
    id: 'INT-260820-06', projectName: '一次性使用血液透析管路临床评价', sponsor: '恒**医疗器械',
    projectType: '医疗器械临床试验', projectSubType: '注册类器械临床试验',
    source: '外网申报', contact: '俞某 / 139****6612', contactName: '俞某', contactPhone: '139****6612',
    pi: '任某', department: '肾内科',
    plannedEnrollment: 140, durationMonths: 14, budget: '¥ 1,200,000', gcpCertified: true,
    submittedAt: '2026-08-20 14:26', status: '待机构评估', opinion: '', evaluator: '', evaluatedAt: ''
  }
]

/**
 * 材料评审流程节点模板（机构侧）
 * 组件按评审状态推导各节点状态：passed / current / rejected / pending
 */
export const INTENTION_EVAL_NODES = [
  { id: 'n1', name: '申办方提交材料', role: '申办方 / CRO', mode: '串行', limit: '—' },
  { id: 'n2', name: '机构办形式审查', role: '机构办秘书', mode: '串行', limit: '1 工作日' },
  { id: 'n3', name: '专业科室评估', role: '专业组长 / 拟任 PI', mode: '串行', limit: '2 工作日' },
  { id: 'n4', name: '药物 / 器械管理员评估', role: '药物（器械）管理员', mode: '并行', limit: '2 工作日' },
  { id: 'n5', name: '机构办综合评估结论', role: '机构办主任', mode: '串行', limit: '2 工作日' },
  { id: 'n6', name: '结论归档 / 转立项', role: '系统自动', mode: '系统', limit: '即时' }
]

/** 材料评审结论选项 */
export const INTENTION_CONCLUSIONS = [
  { value: '已通过', label: '评估通过', desc: '资源与资质匹配，可发起立项申请', type: 'success' },
  { value: '补充资料', label: '退回补充资料', desc: '材料不齐或信息缺失，退回申办方补充', type: 'warning' },
  { value: '不通过', label: '评估不通过', desc: '资源/资质不匹配，本次不进入立项', type: 'danger' }
]

/** 材料来源（用于统计与筛选） */
export const INTENTION_SOURCES = ['申办方直投', 'CRO 推荐', '外网申报', '院内推荐']

export const applicationRows = [
  { id: 'APP-260903-01', projectNo: '待生成', projectName: 'GLP-1长效制剂肥胖症III期研究', sponsor: '正**新药', projectType: '药物临床试验', projectSubType: '注册类药物临床试验', phase: 'III期', pi: '严某', department: '内分泌科', source: '材料评审转入', submittedAt: '2026-09-03 08:26', status: '待受理', completeness: 100 },
  { id: 'APP-260902-03', projectNo: 'CTMS-2026-008', projectName: 'BTK-110复发难治CLL II期研究', sponsor: '星**生物', projectType: '药物临床试验', projectSubType: '注册类药物临床试验', phase: 'II期', pi: '秦某', department: '血液科', source: '外网申报', submittedAt: '2026-09-02 16:12', status: '审批中', completeness: 96 },
  { id: 'APP-260901-05', projectNo: 'CTMS-2026-007', projectName: '多价肺炎疫苗研究', sponsor: '华**生物', projectType: '药物临床试验', projectSubType: '疫苗临床试验', phase: 'III期', pi: '李某', department: '感染科', source: '外网申报', submittedAt: '2026-09-01 14:35', status: '已退回', completeness: 88 },
  { id: 'APP-260830-02', projectNo: 'CTMS-2026-006', projectName: 'ADC-09 HER2低表达乳腺癌研究', sponsor: '瑞**医药', projectType: '药物临床试验', projectSubType: '注册类药物临床试验', phase: 'III期', pi: '钱某', department: '肿瘤科', source: '外网申报', submittedAt: '2026-08-30 11:03', status: '已通过', completeness: 100 }
]

export const documentChecklist = [
  { id: 1, category: '方案类', name: '临床试验方案', required: true, version: 'V2.1', fileName: 'Protocol_XYZ201_V2.1.pdf', updatedAt: '2026-09-02 15:26', uploader: '曹某', status: '已上传' },
  { id: 2, category: '方案类', name: '方案摘要', required: true, version: 'V2.1', fileName: 'Synopsis_XYZ201_V2.1.pdf', updatedAt: '2026-09-02 15:27', uploader: '曹某', status: '已上传' },
  { id: 3, category: '药物资料', name: '研究者手册', required: true, version: 'V6.0', fileName: 'IB_XYZ201_V6.0.pdf', updatedAt: '2026-09-02 15:31', uploader: '曹某', status: '已上传' },
  { id: 4, category: '资质证明', name: '申办方资质文件', required: true, version: '2026', fileName: 'Sponsor_Qualification_2026.pdf', updatedAt: '2026-09-02 15:34', uploader: '曹某', status: '已上传' },
  { id: 5, category: '保险合同', name: '试验参与者保险证明', required: true, version: '', fileName: '', updatedAt: '', uploader: '', status: '缺失' },
  { id: 6, category: '试验材料', name: '知情同意书', required: true, version: 'V1.3', fileName: 'ICF_XYZ201_V1.3.pdf', updatedAt: '2026-09-02 15:38', uploader: '曹某', status: '已上传' },
  { id: 7, category: '其他', name: '病例报告表样表', required: false, version: 'V1.0', fileName: 'CRF_Sample_V1.0.pdf', updatedAt: '2026-09-02 15:40', uploader: '曹某', status: '已上传' }
]

export const approvalQueue = [
  { id: 'APR-260903-02', applicationId: 'APP-260903-01', projectName: 'GLP-1长效制剂肥胖症III期研究', sponsor: '正**新药', pi: '严某', currentNode: '机构办公室形式审查', arrivedAt: '2026-09-03 08:31', waitingHours: 1.2, status: '待审批' },
  { id: 'APR-260902-05', applicationId: 'APP-260902-03', projectName: 'BTK-110复发难治CLL II期研究', sponsor: '星**生物', pi: '秦某', currentNode: '专业组审核', arrivedAt: '2026-09-02 16:30', waitingHours: 17.1, status: '待审批' },
  { id: 'APR-260901-04', applicationId: 'APP-260901-05', projectName: '多价肺炎疫苗研究', sponsor: '华**生物', pi: '李某', currentNode: '机构主任审批', arrivedAt: '2026-09-01 10:42', waitingHours: 46.9, status: '已退回' }
]

export const returnedRows = [
  { id: 'RET-260901-02', applicationId: 'APP-260901-05', projectName: '多价肺炎疫苗研究', returnedBy: '机构主任 / 褚主任', returnedAt: '2026-09-01 11:08', reason: '保险证明的保障期限未覆盖完整研究周期；请补充最新版并确认方案版本。', applicant: '孙某', status: '待修改' },
  { id: 'RET-260828-01', applicationId: 'APP-260828-06', projectName: 'JAK-3特应性皮炎研究', returnedBy: '机构办公室 / 孙老师', returnedAt: '2026-08-28 14:52', reason: '缺少申办方营业执照复印件及CRO授权委托书。', applicant: '窦某', status: '已重新提交' }
]

/**
 * 项目团队与分工
 * 主流 CTMS 要求「授权到人、分工到任务」，并区分机构侧与申办方/CRO 侧。
 */
export const PROJECT_TEAMS = {
  'CTMS-2026-001': [
    { name: '钱某', role: '主要研究者 (PI)', org: '机构 · 肿瘤科', duty: '总体负责、知情同意、SAE 判定', side: '机构' },
    { name: '沈某', role: '研究者 (Sub-I)', org: '机构 · 肿瘤科', duty: '试验参与者诊疗、体格检查、疗效评价', side: '机构' },
    { name: '示例受试者020', role: '研究协调员 (CRC)', org: '机构 · 机构办', duty: '试验参与者筛选、数据录入、样本采集', side: '机构' },
    { name: '褚某', role: '药品管理员', org: '机构 · 药剂科', duty: '药品接收、发放、回收与温控', side: '机构' },
    { name: '金某', role: '样本管理员', org: '机构 · 检验科', duty: '样本处理、入库与转运留痕', side: '机构' },
    { name: '郑某', role: '临床监查员 (CRA)', org: '远**临床研究', duty: '中心监查、SDV、方案偏离跟进', side: '申办方/CRO' },
    { name: '赵某', role: '项目经理 (PM)', org: '远**临床研究', duty: '进度与资源协调、风险上报', side: '申办方/CRO' }
  ],
  'CTMS-2026-002': [
    { name: '秦某', role: '主要研究者 (PI)', org: '机构 · 血液科', duty: '总体负责、知情同意', side: '机构' },
    { name: '窦某', role: '研究协调员 (CRC)', org: '机构 · 机构办', duty: '试验参与者筛选、数据录入', side: '机构' },
    { name: '曹某', role: '项目经理 (PM)', org: '昌明临床', duty: '项目管理与启动协调', side: '申办方/CRO' }
  ],
  'CTMS-2026-003': [
    { name: '蒋某', role: '主要研究者 (PI)', org: '机构 · 心内科', duty: '总体负责、安全性事件判定', side: '机构' },
    { name: '袁某', role: '研究者 (Sub-I)', org: '机构 · 心内科', duty: '试验参与者诊疗与随访', side: '机构' },
    { name: '周某', role: '研究协调员 (CRC)', org: '机构 · 机构办', duty: '试验参与者管理、数据录入', side: '机构' },
    { name: '柳某', role: '临床监查员 (CRA)', org: '自管项目', duty: '中心监查', side: '申办方/CRO' }
  ],
  'CTMS-2026-004': [
    { name: '韩某', role: '主要研究者 (PI)', org: '机构 · 血液科', duty: '总体负责、结题确认', side: '机构' },
    { name: '严某', role: '研究协调员 (CRC)', org: '机构 · 机构办', duty: '结题资料整理与归档', side: '机构' },
    { name: '卫某', role: '临床监查员 (CRA)', org: '德济医学', duty: '关中心访视与数据核对', side: '申办方/CRO' }
  ],
  'CTMS-2026-005': [
    { name: '李某', role: '主要研究者 (PI)', org: '机构 · 感染科', duty: '总体负责、免疫原性结果判读', side: '机构' },
    { name: '王某', role: '研究者 (Sub-I)', org: '机构 · 感染科', duty: '试验参与者诊疗与随访', side: '机构' },
    { name: '鲍某', role: '研究协调员 (CRC)', org: '机构 · 机构办', duty: '试验参与者筛选、样本采集', side: '机构' },
    { name: '史某', role: '临床监查员 (CRA)', org: '中诺临床', duty: '中心监查、SDV', side: '申办方/CRO' }
  ]
}

/** 项目全生命周期阶段（阶段流转用） */
/**
 * 项目三阶段 —— 需求里的粗粒度流程：立项阶段 / 实施阶段 / 关中心阶段
 * 每个阶段包含 PROJECT_LIFECYCLE 里的若干细粒度节点，两者配合使用：
 * 阶段流程条看「走到哪一大步」，节点/里程碑看「这一步里的具体进展」。
 */
export const PROJECT_STAGES = [
  { key: '立项阶段', name: '立项阶段', nodes: ['立项批准', '伦理与合同'], hint: '立项审批、伦理与合同签署' },
  { key: '实施阶段', name: '实施阶段', nodes: ['启动准备', '中心启动', '入组与在研'], hint: '启动、中心启动与试验参与者入组随访' },
  { key: '关中心阶段', name: '关中心阶段', nodes: ['结题关中心', '归档'], hint: '结题、中心关闭与资料归档' }
]

export const PROJECT_LIFECYCLE = [
  '立项批准', '伦理与合同', '启动准备', '中心启动', '入组与在研', '结题关中心', '归档'
]

export const workflowTemplates = [
  {
    id: 'WF-001', name: '注册类药物临床试验标准立项流程', projectType: '注册类药物临床试验', sopVersion: 'SOP-CTMS-01 V3.2', enabled: true, intentionRequired: true,
    nodes: [
      { id: 'n1', name: '申请人提交', mode: '串行', role: '申办方/CRO', limit: '—' },
      { id: 'n2', name: '机构办公室形式审查', mode: '串行', role: '机构办秘书', limit: '1工作日' },
      { id: 'n3', name: '专业组审核', mode: '并行', role: '专业组长 + 药品管理员', limit: '2工作日' },
      { id: 'n4', name: '机构主任审批', mode: '串行', role: '机构主任', limit: '2工作日' },
      { id: 'n5', name: '生成立项批件', mode: '系统', role: '系统自动', limit: '即时' }
    ]
  },
  {
    id: 'WF-002', name: '上市后研究简化流程', projectType: '上市后研究', sopVersion: 'SOP-CTMS-02 V2.0', enabled: true, intentionRequired: false,
    nodes: [
      { id: 'a1', name: '申请人提交', mode: '串行', role: '申办方/CRO', limit: '—' },
      { id: 'a2', name: '机构办公室审核', mode: '串行', role: '机构办秘书', limit: '1工作日' },
      { id: 'a3', name: '机构主任审批', mode: '串行', role: '机构主任', limit: '2工作日' },
      { id: 'a4', name: '生成立项批件', mode: '系统', role: '系统自动', limit: '即时' }
    ]
  }
]

export const approvalDocuments = [
  { id: 'CERT-260830-01', projectNo: 'CTMS-2026-006', projectName: 'ADC-09 HER2低表达乳腺癌研究', approvalNo: 'GCP-LX-2026-026', approvedAt: '2026-08-30', approver: '褚主任', packageCount: 16, archivedAt: '2026-08-30 17:42', status: '已归档' },
  { id: 'CERT-260825-03', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 免疫原性与安全性临床试验', approvalNo: 'GCP-LX-2026-025', approvedAt: '2026-08-25', approver: '褚主任', packageCount: 14, archivedAt: '2026-08-25 16:28', status: '已归档' },
  { id: 'CERT-260820-02', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', approvalNo: 'GCP-LX-2026-024', approvedAt: '2026-08-20', approver: '褚主任', packageCount: 12, archivedAt: '2026-08-20 15:14', status: '已归档' }
]

export const projectAuditRows = [
  { time: '2026-09-03 09:18:42', user: '朱某', action: '查看立项审批详情', object: 'APP-260903-01', ip: '10.22.18.36' },
  { time: '2026-09-03 08:31:15', user: '系统', action: '流程流转', object: 'APR-260903-02 → 机构办公室形式审查', ip: 'SYSTEM' },
  { time: '2026-09-03 08:26:09', user: '曹某', action: '提交立项申请', object: 'APP-260903-01', ip: '172.18.3.21' },
  { time: '2026-09-02 16:30:02', user: '孙老师', action: '形式审查通过', object: 'APP-260902-03', ip: '10.22.18.15' },
  { time: '2026-09-02 15:40:35', user: '曹某', action: '上传立项资料', object: 'CRF_Sample_V1.0.pdf', ip: '172.18.3.21' }
]

export const reportRows = [
  { applicationId: 'APP-260903-01', projectName: 'GLP-1长效制剂肥胖症III期研究', sponsor: '正**新药', department: '内分泌科', pi: '严某', submittedAt: '2026-09-03', currentNode: '机构办公室形式审查', elapsed: '1.2小时', status: '待受理' },
  { applicationId: 'APP-260902-03', projectName: 'BTK-110复发难治CLL II期研究', sponsor: '星**生物', department: '血液科', pi: '秦某', submittedAt: '2026-09-02', currentNode: '专业组审核', elapsed: '17.1小时', status: '审批中' },
  { applicationId: 'APP-260901-05', projectName: '多价肺炎疫苗研究', sponsor: '华**生物', department: '感染科', pi: '李某', submittedAt: '2026-09-01', currentNode: '申请人修改', elapsed: '2.0天', status: '已退回' },
  { applicationId: 'APP-260830-02', projectName: 'ADC-09 HER2低表达乳腺癌研究', sponsor: '瑞**医药', department: '肿瘤科', pi: '钱某', submittedAt: '2026-08-30', currentNode: '已完成', elapsed: '1.4天', status: '已通过' }
]
