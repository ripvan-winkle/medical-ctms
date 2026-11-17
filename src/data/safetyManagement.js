import { fieldLabel } from '../utils/fieldLabels.js'

/* ==========================================================================
 * 个例安全性报告（SAE / SUSAR）—— 报告字段字典
 *
 * 这是「报告模板」**唯一可引用的字段来源**：模板只能勾选这里登记的字段、
 * 决定顺序与分组，**不能自己造字段** —— 否则同一事件在不同模板下会读出不同结果。
 *
 * - 中文标签统一走 `utils/fieldLabels.js` 的 `fieldLabel(key)`，这里**不写第二份**
 * - `from` 标明取值来源，这就是「报告字段 ↔ 业务属性」的对照表：
 *     'event'   ← safetyRows 记录自身（默认）
 *     'subject' ← 试验参与者主数据 subjectRows（按 subjectNo ↔ screenNo 关联）
 *     'project' ← 项目主数据 safetyProjectRows
 *   试验参与者人口学（出生日期/年龄/性别/体重/身高/既往史）**属于试验参与者主数据**，
 *   报告只做关联取值，不在安全事件里再存一份。
 * - `required` = 法规必填项（CIOMS-I / NMPA 个例安全性报告）。
 *   模板发布时校验：必填项没被包含就不允许发布。
 *
 * ⚠️ 新增字段时：先在 safetyRows 里补数据 → 再在此登记 → 最后在 fieldLabels 里加标签。
 * ========================================================================== */
export const REPORT_FIELD_GROUPS = [
  { key: 'A', label: '报告信息', hint: '报告类型、编号、报告对象' },
  { key: 'B', label: '试验参与者', hint: '人口学与既往史（取自试验参与者主数据）' },
  { key: 'C', label: '可疑药物', hint: '怀疑与研究药物相关的用药信息' },
  { key: 'D', label: '合并用药', hint: '事件期间合并使用的其他药物' },
  { key: 'E', label: '事件描述', hint: '严重性、起止、转归与处理措施' },
  { key: 'F', label: '因果评价', hint: '关联性判定方法与依据' },
  { key: 'G', label: '报告者', hint: '研究者与机构信息' },
  { key: 'H', label: '时限与随访', hint: '模拟提醒状态与随访情况' }
]

export const reportFieldDict = [
  /* ---- A 报告信息 ---- */
  { key: 'eventNo', group: 'A', required: true, type: 'text' },
  { key: 'reportType', group: 'A', required: true, type: 'select' },
  { key: 'reportNo', group: 'A', type: 'text' },
  { key: 'reportTarget', group: 'A', required: true, type: 'text' },
  { key: 'source', group: 'A', type: 'select' },
  { key: 'occurredAt', group: 'A', required: true, type: 'date' },

  /* ---- B 试验参与者（人口学取自试验参与者主数据） ---- */
  { key: 'subjectNo', group: 'B', required: true, type: 'text' },
  { key: 'subjectName', group: 'B', required: true, type: 'text' },
  { key: 'birthDate', group: 'B', required: true, type: 'date', from: 'subject' },
  { key: 'age', group: 'B', required: true, type: 'number', from: 'subject', unit: '岁' },
  { key: 'sex', group: 'B', required: true, type: 'select', from: 'subject' },
  { key: 'weight', group: 'B', type: 'number', from: 'subject', unit: 'kg' },
  { key: 'height', group: 'B', type: 'number', from: 'subject', unit: 'cm' },
  { key: 'medicalHistory', group: 'B', type: 'textarea', from: 'subject' },

  /* ---- C 可疑药物 ---- */
  { key: 'suspectDrug', group: 'C', required: true, type: 'text' },
  { key: 'drugBatchNo', group: 'C', type: 'text' },
  { key: 'dose', group: 'C', required: true, type: 'text' },
  { key: 'route', group: 'C', required: true, type: 'select' },
  { key: 'frequency', group: 'C', type: 'text' },
  { key: 'indication', group: 'C', required: true, type: 'text' },
  { key: 'drugStartDate', group: 'C', type: 'date' },
  { key: 'drugEndDate', group: 'C', type: 'date' },
  { key: 'blinded', group: 'C', required: true, type: 'select' },

  /* ---- D 合并用药 ---- */
  { key: 'concomitantMeds', group: 'D', type: 'textarea' },

  /* ---- E 事件描述 ---- */
  { key: 'eventName', group: 'E', required: true, type: 'text' },
  { key: 'severity', group: 'E', required: true, type: 'select' },
  { key: 'seriousnessCriteria', group: 'E', required: true, type: 'multiselect' },
  { key: 'eventStartDate', group: 'E', required: true, type: 'date' },
  { key: 'eventEndDate', group: 'E', type: 'date' },
  { key: 'eventOutcome', group: 'E', required: true, type: 'select' },
  { key: 'actionTaken', group: 'E', type: 'multiselect' },
  { key: 'labFindings', group: 'E', type: 'textarea' },

  /* ---- F 因果评价 ---- */
  { key: 'relationship', group: 'F', required: true, type: 'select' },
  { key: 'causalityMethod', group: 'F', required: true, type: 'select' },
  { key: 'causalityBasis', group: 'F', type: 'textarea' },

  /* ---- G 报告者 ---- */
  { key: 'reporter', group: 'G', required: true, type: 'text' },
  { key: 'reporterTitle', group: 'G', type: 'text' },
  { key: 'reporterOrg', group: 'G', required: true, type: 'text' },
  { key: 'reporterDept', group: 'G', type: 'text' },
  { key: 'reporterPhone', group: 'G', type: 'text' },
  { key: 'reporterDate', group: 'G', required: true, type: 'date' },

  /* ---- H 时限与随访 ---- */
  { key: 'deadlineStatus', group: 'H', required: true, type: 'text' },
  { key: 'followup', group: 'H', type: 'textarea' }
]

/** 报告字段的候选值（下拉 / 多选）—— 报告表单与模板设计器共用 */
export const REPORT_FIELD_OPTIONS = {
  reportType: ['首次报告', '随访报告', '最终报告'],
  sex: ['男', '女'],
  route: ['静脉滴注', '静脉注射', '口服', '皮下注射', '肌肉注射', '外用'],
  blinded: ['是（盲态）', '否（已揭盲）'],
  seriousnessCriteria: ['死亡', '危及生命', '导致住院或住院时间延长', '持续或显著的残疾/功能障碍', '先天异常/出生缺陷', '其他重要医学事件'],
  eventOutcome: ['痊愈', '好转', '未好转', '有后遗症', '死亡', '未知'],
  actionTaken: ['停药', '减量', '暂停用药', '对症治疗', '未采取措施'],
  causalityMethod: ['WHO-UMC 评定法', 'Naranjo 评分法', '研究者综合判断']
}

/** 法规必填字段（模板发布时校验用） */
export const REPORT_REQUIRED_FIELDS = reportFieldDict.filter(f => f.required).map(f => f.key)

/**
 * 字段中文名 —— 统一走 fieldLabels 字典
 * ⚠️ `fieldLabel(key)` 返回的是 `{ label, known }` 对象，**不是字符串**，别直接渲染
 */
export const reportFieldLabel = field => fieldLabel(field.key).label

/** 该字段是否已在 fieldLabels 字典登记（未登记的要在 UI 上标注） */
export const reportFieldKnown = field => fieldLabel(field.key).known

/** 按分组取字段 */
export const reportFieldsOfGroup = groupKey => reportFieldDict.filter(f => f.group === groupKey)

/**
 * 取某个报告字段的值（报告渲染唯一入口）
 *
 * @param {object} record 安全事件记录
 * @param {object} field  reportFieldDict 的一项
 * @param {object} ctx    { subjects, projects } 关联主数据
 * @returns {string} 已按 type 归一化的显示值；无值返回 ''
 */
export function reportFieldValue(record, field, ctx = {}) {
  if (!record || !field) return ''
  const { subjects = [], projects = [] } = ctx
  let v
  if (field.from === 'subject') {
    const sub = subjects.find(s => s.screenNo === record.subjectNo)
    v = sub ? sub[field.key] : ''
  } else if (field.from === 'project') {
    const proj = projects.find(p => p.projectNo === record.projectNo)
    v = proj ? proj[field.key] : ''
  } else {
    v = record[field.key]
  }
  if (Array.isArray(v)) v = v.join('、')
  if (v === null || v === undefined || v === '') return ''
  return field.unit ? `${v} ${field.unit}` : String(v)
}

export const safetyProjectRows = [
  { projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', pi: '钱某' },
  { projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', pi: '蒋某' },
  { projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', pi: '韩某' },
  { projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', pi: '李某' }
]

export const safetyTypeOptions = ['SAE', 'SUSAR', 'DSUR']
export const safetySourceOptions = ['院内', '院外', 'EDC同步', '申办方']
export const safetySeverityOptions = ['轻度', '中度', '重度', '危及生命', '死亡']
export const safetyRelationOptions = ['肯定有关', '很可能有关', '可能有关', '可能无关', '肯定无关', '待评估']
export const safetyStatusOptions = [
  '待提交', '待CRA审核', '待申办方审核', '已上报', '随访中', '已结束',
  'DSUR待上报', 'DSUR待签收', 'DSUR已签收'
]

export const safetyRows = [
  {
    id: 909,
    eventNo: 'SUSAR-260830-02',
    eventType: 'SUSAR',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    subjectNo: 'S001-022',
    subjectName: '陈**',
    source: '院内',
    eventName: '可疑非预期严重不良反应 - 免疫相关性心肌炎',
    severity: '危及生命',
    relationship: '肯定有关',
    occurredAt: '2026-08-28 22:15',
    reportType: '首次报告',
    reportNo: 'SUSAR-260830-02-R1',
    suspectDrug: 'CT-101 注射液',
    drugBatchNo: 'KX260501',
    dose: '200 mg',
    route: '静脉滴注',
    frequency: '每 3 周 1 次（Q3W）',
    indication: '晚期实体瘤',
    drugStartDate: '2026-08-20',
    drugEndDate: '2026-08-28',
    blinded: '否（已揭盲）',
    concomitantMeds: '奥美拉唑 20 mg 口服 qd；氨氯地平 5 mg 口服 qd（既往降压治疗）',
    seriousnessCriteria: ['危及生命', '导致住院或住院时间延长'],
    eventStartDate: '2026-08-28',
    eventEndDate: '',
    eventOutcome: '好转',
    actionTaken: ['停药', '对症治疗'],
    labFindings: 'hs-cTnI 8.6 ng/mL（↑，正常 <0.03）；NT-proBNP 4210 pg/mL（↑）；LVEF 42%（心脏超声，2026-08-29）',
    causalityMethod: 'WHO-UMC 评定法',
    causalityBasis: '用药与事件时间关系合理（首剂后 8 天）；停药并给予糖皮质激素后症状缓解；未发现其他明确病因；符合免疫相关性心肌炎表现。',
    reporterTitle: '主任医师',
    reporterOrg: '医药**附属医院',
    reporterDept: '肿瘤科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-08-29',
    reporter: '研究者-钱某',
    cra: 'CRA-孙某',
    sponsorReviewer: '申办方PV-孔某',
    status: '已上报',
    deadlineStatus: '模拟阈值内',
    deadlineLevel: 'success',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SUSAR-00021',
    reportTarget: '申办方 / 机构 / 伦理 / 药监',
    followup: '持续随访至事件转归',
    craOpinion: '事件判定符合 SUSAR 标准，申办者按适用要求评估并报告。',
    sponsorOpinion: '已完成 SUSAR 首次报告并递交药监与伦理。',
    updatedAt: '2026-09-02 16:40',
    history: [
      { time: '2026-08-28 22:15', action: '研究者新增院内 SUSAR 事件', user: '钱某' },
      { time: '2026-08-29 08:10', action: 'CRA 审核确认符合 SUSAR 判定标准', user: '孙某' },
      { time: '2026-09-02 16:40', action: '申办方模拟记录 SUSAR 首次报告', user: '孔某' }
    ]
  },
  {
    id: 907,
    eventNo: 'SAE-260815-008',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    subjectNo: 'S001-023',
    subjectName: '林**',
    source: '院内',
    eventName: 'IV级血小板减少',
    severity: '重度',
    relationship: '很可能有关',
    occurredAt: '2026-08-15 09:30',
    reportType: '首次报告',
    reportNo: 'SAE-260815-008-R1',
    suspectDrug: 'CT-101 注射液',
    drugBatchNo: 'KX260501',
    dose: '200 mg',
    route: '静脉滴注',
    frequency: '每 3 周 1 次（Q3W）',
    indication: '晚期实体瘤',
    drugStartDate: '2026-08-06',
    drugEndDate: '2026-08-15',
    blinded: '否（已揭盲）',
    concomitantMeds: '重组人血小板生成素注射液 15000 U 皮下注射 qd',
    seriousnessCriteria: ['导致住院或住院时间延长'],
    eventStartDate: '2026-08-15',
    eventEndDate: '2026-08-26',
    eventOutcome: '痊愈',
    actionTaken: ['暂停用药', '对症治疗'],
    labFindings: 'PLT 12 ×10⁹/L（↓，最低值，正常 125~350）；HGB 96 g/L；WBC 3.1 ×10⁹/L',
    causalityMethod: 'WHO-UMC 评定法',
    causalityBasis: '同类药物有血小板减少的已知报道；给药后 9 天出现，停药并升血小板治疗后恢复；不能用疾病进展解释。',
    reporterTitle: '主任医师',
    reporterOrg: '医药**附属医院',
    reporterDept: '肿瘤科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-08-16',
    reporter: '研究者-沈某',
    cra: 'CRA-孙某',
    sponsorReviewer: '申办方PV-孔某',
    status: '已结束',
    deadlineStatus: '已完成',
    deadlineLevel: 'success',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SAE-00165',
    reportTarget: '申办方 / 机构',
    followup: '随访 14 天后恢复至 I 级，事件结束',
    craOpinion: '上报时限内完成，随访记录完整。',
    sponsorOpinion: '已归档。',
    updatedAt: '2026-09-01 10:05',
    history: [
      { time: '2026-08-15 09:30', action: '研究者新增院内 SAE 事件', user: '沈某' },
      { time: '2026-08-15 14:20', action: '模拟 CRA 审核记录（内部审批不作为对外报告前置）', user: '孙某' },
      { time: '2026-09-01 10:05', action: '完成随访并结束安全事件', user: '钱某' }
    ]
  },
  {
    id: 908,
    eventNo: 'SAE-260910-002',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    subjectNo: 'S001-027',
    subjectName: '郑**',
    source: '院外',
    eventName: '肺炎（非预期住院）',
    severity: '中度',
    relationship: '可能无关',
    occurredAt: '2026-09-10 19:05',
    reportType: '首次报告',
    reportNo: 'SAE-260910-002-R1',
    suspectDrug: 'CT-101 注射液',
    drugBatchNo: 'KX260601',
    dose: '200 mg',
    route: '静脉滴注',
    frequency: '每 3 周 1 次（Q3W）',
    indication: '晚期实体瘤',
    drugStartDate: '2026-08-25',
    drugEndDate: '',
    blinded: '否（已揭盲）',
    concomitantMeds: '莫西沙星 0.4 g 静脉滴注 qd；氨溴索 30 mg 口服 tid',
    seriousnessCriteria: ['导致住院或住院时间延长'],
    eventStartDate: '2026-09-10',
    eventEndDate: '',
    eventOutcome: '未好转',
    actionTaken: ['暂停用药', '对症治疗'],
    labFindings: 'WBC 12.8 ×10⁹/L（↑）；中性粒细胞 86.2%（↑）；CRP 96 mg/L（↑）；胸部 CT 示右下肺斑片状渗出',
    causalityMethod: '研究者综合判断',
    causalityBasis: '发生时间与给药无明确关联；存在社区获得性肺炎的流行病学与影像学证据；抗感染治疗后体温下降，考虑与试验药物无关。',
    reporterTitle: '副主任医师',
    reporterOrg: '医药**附属医院',
    reporterDept: '肿瘤科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-09-11',
    reporter: '研究者-钱某',
    cra: 'CRA-孙某',
    sponsorReviewer: '申办方PV-孔某',
    status: '待CRA审核',
    deadlineStatus: '剩余 18h 20m',
    deadlineLevel: 'info',
    edcSync: '待同步',
    edcRecordNo: '',
    reportTarget: '申办方 / 机构',
    followup: '',
    craOpinion: '',
    sponsorOpinion: '',
    updatedAt: '2026-09-10 20:12',
    history: [
      { time: '2026-09-10 19:05', action: '研究者新增院外 SAE 事件', user: '钱某' },
      { time: '2026-09-10 20:12', action: '提交至 CRA 审核', user: '钱某' }
    ]
  },
  {
    id: 901,
    eventNo: 'SAE-260903-001',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    subjectNo: 'S001-018',
    subjectName: '张**',
    source: '院内',
    eventName: 'III级中性粒细胞减少',
    severity: '重度',
    relationship: '很可能有关',
    occurredAt: '2026-09-03 05:42',
    reportType: '首次报告',
    reportNo: 'SAE-260903-001-R1',
    suspectDrug: 'CT-101 注射液',
    drugBatchNo: 'KX260601',
    dose: '200 mg',
    route: '静脉滴注',
    frequency: '每 3 周 1 次（Q3W）',
    indication: '晚期实体瘤',
    drugStartDate: '2026-08-17',
    drugEndDate: '2026-09-03',
    blinded: '否（已揭盲）',
    concomitantMeds: '重组人粒细胞集落刺激因子 300 μg 皮下注射 qd',
    seriousnessCriteria: ['导致住院或住院时间延长'],
    eventStartDate: '2026-09-03',
    eventEndDate: '2026-09-12',
    eventOutcome: '痊愈',
    actionTaken: ['暂停用药', '对症治疗'],
    labFindings: 'ANC 0.42 ×10⁹/L（↓，III 级，正常 ≥1.8）；WBC 1.6 ×10⁹/L；PLT 186 ×10⁹/L',
    causalityMethod: 'WHO-UMC 评定法',
    causalityBasis: '骨髓抑制为该类药物已知不良反应；给药后 17 天出现，G-CSF 治疗后恢复；无合并感染或放疗等混杂因素。',
    reporterTitle: '主任医师',
    reporterOrg: '医药**附属医院',
    reporterDept: '肿瘤科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-09-04',
    reporter: '研究者-钱某',
    cra: 'CRA-孙某',
    sponsorReviewer: '申办方PV-孔某',
    status: '待CRA审核',
    deadlineStatus: '剩余 2h 39m',
    deadlineLevel: 'warning',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SAE-00182',
    reportTarget: '申办方 / 机构',
    followup: '',
    craOpinion: '',
    sponsorOpinion: '',
    updatedAt: '2026-09-03 07:21',
    history: [
      { time: '2026-09-03 05:42', action: '研究者新增院内 SAE 事件', user: '钱某' },
      { time: '2026-09-03 05:43', action: '事件完整信息同步至 EDC', user: '系统' },
      { time: '2026-09-03 07:21', action: '提交至 CRA 审核', user: '钱某' }
    ]
  },
  {
    id: 902,
    eventNo: 'SAE-260902-004',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-003',
    projectName: '新型抗凝药房颤研究',
    subjectNo: 'S003-006',
    subjectName: '孙**',
    source: 'EDC同步',
    eventName: '消化道出血',
    severity: '重度',
    relationship: '可能有关',
    occurredAt: '2026-09-02 14:20',
    reportType: '首次报告',
    reportNo: 'SAE-260902-004-R1',
    suspectDrug: 'CT-102 片',
    drugBatchNo: 'KX302607',
    dose: '20 mg',
    route: '口服',
    frequency: '每日 1 次（qd）',
    indication: '非瓣膜性房颤抗凝治疗',
    drugStartDate: '2026-08-10',
    drugEndDate: '2026-09-02',
    blinded: '否（已揭盲）',
    concomitantMeds: '阿司匹林肠溶片 100 mg 口服 qd；泮托拉唑 40 mg 静脉注射 qd',
    seriousnessCriteria: ['导致住院或住院时间延长'],
    eventStartDate: '2026-09-02',
    eventEndDate: '2026-09-10',
    eventOutcome: '好转',
    actionTaken: ['停药', '对症治疗'],
    labFindings: 'Hb 78 g/L（↓，较基线下降 45 g/L）；粪隐血（+++）；胃镜示胃体部溃疡伴活动性出血',
    causalityMethod: 'WHO-UMC 评定法',
    causalityBasis: '抗凝治疗增加出血风险属已知药理作用；用药期间发生、停药后未再出血；但合并使用阿司匹林且有胃溃疡病史，故判定为可能有关。',
    reporterTitle: '主任医师',
    reporterOrg: '华**临床中心',
    reporterDept: '心内科',
    reporterPhone: '021-6437****',
    reporterDate: '2026-09-03',
    reporter: '研究者-蒋某',
    cra: 'CRA-何某',
    sponsorReviewer: '申办方PV-张某',
    status: '随访中',
    deadlineStatus: '已上报',
    deadlineLevel: 'success',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SAE-00167',
    reportTarget: '申办方 / 机构',
    followup: '生命体征稳定，持续观察血红蛋白变化。',
    craOpinion: '原始记录完整，同意上报。',
    sponsorOpinion: '确认 SAE，进入随访。',
    updatedAt: '2026-09-03 08:10',
    history: [
      { time: '2026-09-02 14:21', action: '从 EDC 自动同步 SAE 完整信息', user: '系统' },
      { time: '2026-09-02 15:03', action: 'CRA 审核通过', user: '何某' },
      { time: '2026-09-02 16:12', action: '申办方审核并完成上报', user: '张某' },
      { time: '2026-09-03 08:10', action: '研究者更新 SAE 随访信息', user: '蒋某' }
    ]
  },
  {
    id: 903,
    eventNo: 'SUSAR-260901-01',
    eventType: 'SUSAR',
    projectNo: 'CTMS-2026-004',
    projectName: 'CT-201淋巴瘤研究',
    subjectNo: 'S004-031',
    subjectName: '周**',
    source: '院内',
    eventName: '严重过敏反应',
    severity: '危及生命',
    relationship: '肯定有关',
    occurredAt: '2026-09-01 09:11',
    reportType: '首次报告',
    reportNo: 'SUSAR-260901-01-R1',
    suspectDrug: 'CT-201 注射液',
    drugBatchNo: 'RC260701',
    dose: '375 mg/m²',
    route: '静脉滴注',
    frequency: '每 2 周 1 次（Q2W）',
    indication: '复发难治弥漫大 B 细胞淋巴瘤',
    drugStartDate: '2026-09-01',
    drugEndDate: '2026-09-01',
    blinded: '否（已揭盲）',
    concomitantMeds: '地塞米松 10 mg 静脉注射（抢救用药）；异丙嗪 25 mg 肌肉注射',
    seriousnessCriteria: ['危及生命', '导致住院或住院时间延长'],
    eventStartDate: '2026-09-01',
    eventEndDate: '2026-09-03',
    eventOutcome: '痊愈',
    actionTaken: ['停药', '对症治疗'],
    labFindings: '输注后 15 分钟血压 78/45 mmHg、血氧饱和度 88%；血清类胰蛋白酶 26.4 μg/L（↑，正常 <11.4）',
    causalityMethod: 'WHO-UMC 评定法',
    causalityBasis: '输注开始后 15 分钟内出现典型过敏反应表现，符合 I 型超敏反应；血清类胰蛋白酶升高；停药并抗过敏治疗后迅速缓解。',
    reporterTitle: '主任医师',
    reporterOrg: '京**临床中心',
    reporterDept: '血液科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-09-02',
    reporter: '研究者-韩某',
    cra: 'CRA-郑某',
    sponsorReviewer: '申办方PV-邹某',
    status: '已结束',
    deadlineStatus: '模拟阈值内',
    deadlineLevel: 'success',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SUSAR-0031',
    reportTarget: '申办方 / 机构 / 伦理',
    followup: '患者经抢救后生命体征稳定。',
    craOpinion: '符合 SUSAR 上报条件。',
    sponsorOpinion: '确认 SUSAR，已按法规要求上报。',
    updatedAt: '2026-09-01 15:30',
    history: [
      { time: '2026-09-01 09:11', action: '新增 SAE 事件', user: '韩某' },
      { time: '2026-09-01 10:18', action: 'CRA 审核通过', user: '郑某' },
      { time: '2026-09-01 13:40', action: '申办方评估确认为 SUSAR', user: '邹某' },
      { time: '2026-09-01 15:30', action: '完成 SUSAR 上报并生成报告', user: '邹某' }
    ]
  },
  {
    id: 904,
    eventNo: 'SAE-260831-003',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-005',
    projectName: '疫苗 A 试验',
    subjectNo: 'S005-057',
    subjectName: '吴**',
    source: '院外',
    eventName: '高热伴惊厥',
    severity: '重度',
    relationship: '可能有关',
    occurredAt: '2026-08-31 20:05',
    reportType: '首次报告',
    reportNo: 'SAE-260831-003-R1',
    suspectDrug: '疫苗 A',
    drugBatchNo: 'V21-260701',
    dose: '0.5 mL',
    route: '肌肉注射',
    frequency: '第 0、28 天各接种 1 剂',
    indication: '预防 V21 相关感染',
    drugStartDate: '2026-08-30',
    drugEndDate: '2026-08-30',
    blinded: '否（已揭盲）',
    concomitantMeds: '对乙酰氨基酚 0.5 g 口服（退热处理）',
    seriousnessCriteria: ['导致住院或住院时间延长', '其他重要医学事件'],
    eventStartDate: '2026-08-31',
    eventEndDate: '2026-09-04',
    eventOutcome: '痊愈',
    actionTaken: ['对症治疗'],
    labFindings: '体温峰值 40.2 ℃；WBC 9.6 ×10⁹/L；CRP 18 mg/L；脑电图未见异常放电；头颅 CT 未见异常',
    causalityMethod: '研究者综合判断',
    causalityBasis: '接种后约 32 小时出现，时间关系合理；同类疫苗有发热惊厥报告；无中枢神经系统感染证据；未再接种后未复发。',
    reporterTitle: '副主任医师',
    reporterOrg: '南**临床中心',
    reporterDept: '感染科',
    reporterPhone: '020-6278****',
    reporterDate: '2026-09-01',
    reporter: '研究者-李某',
    cra: 'CRA-戚某',
    sponsorReviewer: '申办方PV-章某',
    status: '已结束',
    deadlineStatus: '已完成',
    deadlineLevel: 'success',
    edcSync: '已同步',
    edcRecordNo: 'EDC-SAE-00143',
    reportTarget: '申办方 / 机构',
    followup: '随访结束，未遗留后遗症。',
    craOpinion: '资料完整。',
    sponsorOpinion: '同意上报并随访。',
    updatedAt: '2026-09-02 10:05',
    history: [
      { time: '2026-08-31 20:05', action: '新增院外 SAE 事件', user: '李某' },
      { time: '2026-08-31 22:12', action: 'CRA 审核通过', user: '戚某' },
      { time: '2026-09-01 08:30', action: '申办方审核并完成上报', user: '章某' },
      { time: '2026-09-02 10:05', action: '研究者完成末次随访并结束事件', user: '李某' }
    ]
  },
  {
    id: 905,
    eventNo: 'SAE-260903-006',
    eventType: 'SAE',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    subjectNo: 'S001-021',
    subjectName: '赵**',
    source: '院内',
    eventName: '肝功能异常',
    severity: '重度',
    relationship: '待评估',
    occurredAt: '2026-09-03 08:16',
    reportType: '首次报告',
    reportNo: 'SAE-260903-006-R1',
    suspectDrug: 'CT-101 注射液',
    drugBatchNo: 'KX260601',
    dose: '200 mg',
    route: '静脉滴注',
    frequency: '每 3 周 1 次（Q3W）',
    indication: '晚期实体瘤',
    drugStartDate: '2026-08-13',
    drugEndDate: '',
    blinded: '否（已揭盲）',
    concomitantMeds: '异甘草酸镁注射液 150 mg 静脉滴注 qd；还原型谷胱甘肽 1.2 g 静脉滴注 qd',
    seriousnessCriteria: ['导致住院或住院时间延长'],
    eventStartDate: '2026-09-03',
    eventEndDate: '',
    eventOutcome: '未好转',
    actionTaken: ['暂停用药', '对症治疗'],
    labFindings: 'ALT 286 U/L（↑，正常 ≤40）；AST 214 U/L（↑）；TBIL 32.6 μmol/L（↑）；ALP 168 U/L（↑）',
    causalityMethod: '研究者综合判断',
    causalityBasis: '待评估 —— 尚需排除病毒性肝炎、胆道疾病后再判定关联性；合并用药为保肝药物，不构成混杂。',
    reporterTitle: '主任医师',
    reporterOrg: '医药**附属医院',
    reporterDept: '肿瘤科',
    reporterPhone: '010-6915****',
    reporterDate: '2026-09-04',
    reporter: '研究者-钱某',
    cra: 'CRA-孙某',
    sponsorReviewer: '申办方PV-孔某',
    status: '待提交',
    deadlineStatus: '倒计时中',
    deadlineLevel: 'info',
    edcSync: '待同步',
    edcRecordNo: '',
    reportTarget: '申办方 / 机构',
    followup: '',
    craOpinion: '',
    sponsorOpinion: '',
    updatedAt: '2026-09-03 08:16',
    history: [{ time: '2026-09-03 08:16', action: '研究者创建 SAE 草稿', user: '钱某' }]
  },
  {
    id: 906,
    eventNo: 'DSUR-2026-003',
    eventType: 'DSUR',
    projectNo: 'CTMS-2026-003',
    projectName: '新型抗凝药房颤研究',
    subjectNo: '-',
    subjectName: '-',
    source: '申办方',
    eventName: '2026年度DSUR安全性更新报告',
    severity: '-',
    relationship: '-',
    occurredAt: '2026-09-02 11:00',
    reporter: '申办方PV-张某',
    cra: '-',
    sponsorReviewer: '申办方PV-张某',
    status: 'DSUR待签收',
    deadlineStatus: '-',
    deadlineLevel: 'info',
    edcSync: '不适用',
    edcRecordNo: '',
    reportTarget: '研究者 / 机构 / 伦理',
    followup: '',
    craOpinion: '',
    sponsorOpinion: '已向研究者、机构和伦理上报。',
    updatedAt: '2026-09-02 11:20',
    history: [
      { time: '2026-09-02 11:00', action: '申办方新增 DSUR 事件', user: '张某' },
      { time: '2026-09-02 11:20', action: 'DSUR 已上报研究者、机构和伦理，等待签收', user: '张某' }
    ]
  }
]
