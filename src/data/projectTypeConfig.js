import { reactive } from 'vue'

export const projectTypeOptions = [
  {
    value: '药物临床试验',
    label: '药物临床试验',
    description: '药品注册、疫苗、生物等效性及上市后药物研究',
    subTypes: ['注册类药物临床试验', '疫苗临床试验', '生物等效性试验（BE）', '上市后药物研究'],
    sponsorLabel: '申办方',
    croLabel: 'CRO',
    productLabel: '试验药物/产品',
    phaseOptions: ['I期', 'II期', 'III期', 'IV期', '不适用']
  },
  {
    value: '医疗器械临床试验',
    label: '医疗器械临床试验',
    description: '用于医疗器械注册或上市后评价的临床试验',
    subTypes: ['注册类医疗器械临床试验', '上市后医疗器械研究'],
    sponsorLabel: '申办方',
    croLabel: 'CRO',
    productLabel: '试验器械',
    phaseOptions: ['不适用']
  },
  {
    value: '体外诊断试剂临床试验',
    label: '体外诊断试剂临床试验',
    description: '体外诊断试剂注册临床试验及上市后性能研究',
    subTypes: ['注册类体外诊断试剂临床试验', '上市后性能研究'],
    sponsorLabel: '申办方',
    croLabel: 'CRO',
    productLabel: '试验试剂/配套仪器',
    phaseOptions: ['不适用']
  },
  {
    value: '研究者发起临床研究（IIT）',
    label: '研究者发起临床研究（IIT）',
    description: '不以药品、器械（含IVD）产品注册为目的的研究者发起研究',
    subTypes: ['干预性研究', '观察性研究'],
    sponsorLabel: '资助方/合作方',
    croLabel: '受托机构/CRO',
    productLabel: '研究干预/研究对象',
    phaseOptions: ['不适用']
  },
  {
    value: '特殊医学用途配方食品临床试验',
    label: '特殊医学用途配方食品临床试验',
    description: '特殊医学用途配方食品注册或上市后临床研究',
    subTypes: ['注册类特医食品临床试验', '上市后研究'],
    sponsorLabel: '申办方',
    croLabel: 'CRO',
    productLabel: '试验产品',
    phaseOptions: ['不适用']
  }
]

const commonDocuments = [
  { key: 'application', category: '立项申请', name: '项目立项申请表', required: true },
  { key: 'protocol', category: '研究方案', name: '临床试验/临床研究方案', required: true },
  { key: 'icf', category: '试验参与者资料', name: '知情同意书或豁免知情同意申请', required: true },
  { key: 'crf', category: '数据采集', name: '病例报告表（CRF）/数据采集表', required: true },
  { key: 'pi_cv', category: '研究者资质', name: '主要研究者简历及资格证明', required: true },
  { key: 'team', category: '研究者资质', name: '研究团队成员表', required: true },
  { key: 'ethics', category: '伦理资料', name: '组长单位伦理批件/伦理相关资料（如适用）', required: false },
  { key: 'recruitment', category: '试验参与者资料', name: '招募材料及其他提供给试验参与者的资料（如适用）', required: false }
]

const documentConfig = {
  '药物临床试验': [
    { key: 'nmpa_drug', category: '监管文件', name: 'NMPA临床试验许可/临床试验通知书（如适用）', required: true },
    { key: 'ib', category: '药物资料', name: '研究者手册（IB）', required: true },
    { key: 'drug_test', category: '药物资料', name: '试验用药药检报告/检验报告', required: true },
    { key: 'drug_label', category: '药物资料', name: '试验用药说明书/标签（如适用）', required: false },
    { key: 'sponsor_qualification', category: '资质证明', name: '申办方/CRO资质及委托函', required: true },
    { key: 'insurance', category: '保险合同', name: '试验参与者临床试验责任保险', required: true },
    { key: 'lab_qualification', category: '其他', name: '中心实验室资质文件（如适用）', required: false }
  ],
  '医疗器械临床试验': [
    { key: 'device_approval', category: '监管文件', name: '医疗器械临床试验备案/审批证明（如适用）', required: true },
    { key: 'device_requirement', category: '器械资料', name: '产品技术要求', required: true },
    { key: 'device_test', category: '器械资料', name: '产品检验报告/注册检验报告', required: true },
    { key: 'device_preclinical', category: '器械资料', name: '临床前研究相关资料', required: true },
    { key: 'device_ib', category: '器械资料', name: '研究者手册', required: true },
    { key: 'device_qms', category: '质量体系', name: '试验用器械研制质量管理体系符合性声明', required: true },
    { key: 'device_label', category: '器械资料', name: '试验器械标签及产品说明书', required: true },
    { key: 'sponsor_qualification', category: '资质证明', name: '申办方/CRO资质及委托函', required: true },
    { key: 'insurance', category: '保险合同', name: '试验参与者保险文件（如适用）', required: false }
  ],
  '体外诊断试剂临床试验': [
    { key: 'ivd_approval', category: '监管文件', name: '体外诊断试剂临床试验备案/审批资料（如适用）', required: true },
    { key: 'ivd_requirement', category: '试剂资料', name: '产品技术要求', required: true },
    { key: 'ivd_test', category: '试剂资料', name: '产品检验报告', required: true },
    { key: 'ivd_instruction', category: '试剂资料', name: '试剂说明书/标签', required: true },
    { key: 'ivd_ib', category: '试剂资料', name: '研究者手册', required: true },
    { key: 'ivd_instrument', category: '试剂资料', name: '配套仪器及校准/质控资料（如适用）', required: false },
    { key: 'ivd_sample', category: '样本管理', name: '样本采集、保存与检测操作说明', required: true },
    { key: 'sponsor_qualification', category: '资质证明', name: '申办方/CRO资质及委托函', required: true },
    { key: 'insurance', category: '保险合同', name: '试验参与者保险文件（如适用）', required: false }
  ],
  '研究者发起临床研究（IIT）': [
    { key: 'iit_scientific', category: '科学性审查', name: '科学性审查申请材料/审查意见', required: true },
    { key: 'iit_ethics_application', category: '伦理资料', name: '伦理初始审查申请表', required: true },
    { key: 'iit_pi_statement', category: '研究者声明', name: '主要研究者责任声明', required: true },
    { key: 'iit_coi', category: '研究者声明', name: '利益冲突声明', required: true },
    { key: 'iit_funding', category: '经费资料', name: '项目经费来源说明/无资助声明', required: true },
    { key: 'iit_hgr', category: '合规资料', name: '人类遗传资源事项声明/备案材料（如适用）', required: false },
    { key: 'iit_agreement', category: '合作资料', name: '合作协议/委托书（如适用）', required: false },
    { key: 'iit_insurance', category: '保险合同', name: '试验参与者保险或暂缓递交说明（如适用）', required: false }
  ],
  '特殊医学用途配方食品临床试验': [
    { key: 'fsmp_registration', category: '监管文件', name: '产品注册/申报相关证明材料', required: true },
    { key: 'fsmp_instruction', category: '产品资料', name: '产品说明书及标签', required: true },
    { key: 'fsmp_test', category: '产品资料', name: '产品检验报告', required: true },
    { key: 'fsmp_qualification', category: '资质证明', name: '申办方/生产企业/CRO资质文件', required: true },
    { key: 'fsmp_insurance', category: '保险合同', name: '试验参与者保险文件（如适用）', required: false }
  ]
}

export function getProjectTypeConfig(type) {
  return projectTypeOptions.find(item => item.value === type) || projectTypeOptions[0]
}

/**
 * 清单可维护 store
 * ─────────────────────────────────────────────────────────────
 * 原先清单是 commonDocuments + documentConfig 拼出来的**只读**结果，
 * 甲方要求「按项目类型设置不同文件清单 + 自定义上传目录」，
 * 所以改成响应式 store：每个 (项目类型, 子类型) 一份可编辑清单，
 * 首次访问时由内置种子生成，之后以 store 为准。
 *
 * 条目的 category 即「目录」（一级目录），name 为二级文件 —— 自定义目录
 * 就是维护 category，不再另开一套文件树。
 */
export const checklistStore = reactive({})

/** 子类型追加项（原逻辑，保留为种子） */
const SUBTYPE_EXTRAS = {
  '药物临床试验||疫苗临床试验': [
    { key: 'vaccine_release', category: '药物资料', name: '疫苗批签发/检定相关证明（如适用）', required: true }
  ],
  '药物临床试验||生物等效性试验（BE）': [
    { key: 'be_reference', category: 'BE资料', name: '参比制剂来源及说明资料', required: true },
    { key: 'be_bioanalysis', category: 'BE资料', name: '生物样本分析方法及验证资料', required: true }
  ],
  '研究者发起临床研究（IIT）||干预性研究': [
    { key: 'iit_risk', category: '科学性审查', name: '研究性干预措施依据及风险评估', required: true }
  ],
  '研究者发起临床研究（IIT）||观察性研究': [
    { key: 'iit_data_source', category: '研究资料', name: '研究数据来源及变量/观察指标说明', required: true }
  ]
}

/**
 * 所有项目类型清单条目的**并集**（按 key 去重）
 * 供「材料类型设置」里选「带入立项资料」的目标 —— 因为材料类型是全局的，
 * 而清单是按项目类型维护的，这里取并集给出可选范围。
 */
export function allChecklistEntries() {
  const map = new Map()
  projectTypeOptions.forEach(t => {
    ;(t.subTypes || ['']).forEach(sub => {
      getChecklistItems(t.value, sub).forEach(item => {
        if (!map.has(item.key)) map.set(item.key, { key: item.key, category: item.category, name: item.name })
      })
    })
  })
  return [...map.values()]
}

/**
 * 默认「材料评审阶段需要上传」的清单条目
 * —— 即由申办方/CRO 在**立项前**提交、供机构办评审用的那批材料。
 * 可在「资料清单模板」里逐条调整。
 */
const REVIEW_STAGE_KEYS = [
  'protocol', 'icf', 'crf', 'pi_cv', 'team',
  'ib', 'drug_test', 'drug_label',
  'sponsor_qualification', 'insurance',
  'device_requirement', 'device_test', 'device_preclinical', 'device_ib', 'device_label',
  'ivd_requirement', 'ivd_test', 'ivd_instruction', 'ivd_ib',
  'be_reference', 'be_bioanalysis',
  'vaccine_release'
]

export function defaultReviewStage(key) {
  return REVIEW_STAGE_KEYS.includes(key)
}

export function checklistKeyOf(type, subType = '') {
  return `${type}||${subType}`
}

/** 由内置种子生成某类型的初始清单 */
function seedChecklist(type, subType) {
  const specific = documentConfig[type] || []
  const extra = SUBTYPE_EXTRAS[checklistKeyOf(type, subType)] || []
  return [...commonDocuments, ...specific, ...extra].map((item, i) => {
    const key = item.key || `c${i + 1}`
    return {
      key,
      category: item.category,
      name: item.name,
      required: !!item.required,
      enabled: true,
      /** 是否「材料评审阶段」需上传的文档（在资料清单模板里可改） */
      reviewStage: defaultReviewStage(key)
    }
  })
}

/** 取可编辑清单（首次访问时按种子生成） */
export function getChecklistItems(type, subType = '') {
  const k = checklistKeyOf(type, subType)
  if (!checklistStore[k]) checklistStore[k] = seedChecklist(type, subType)
  return checklistStore[k]
}

/** 保存整份清单 */
export function saveChecklistItems(type, subType, items) {
  checklistStore[checklistKeyOf(type, subType)] = items.map(i => ({ ...i }))
}

/** 从另一个类型复制清单 */
export function copyChecklistFrom(fromType, fromSub, toType, toSub) {
  const src = getChecklistItems(fromType, fromSub)
  saveChecklistItems(toType, toSub, src.map(i => ({ ...i })))
  return src.length
}

/** 新增条目的默认值 */
export function newChecklistItem(category = '其他资料') {
  return { key: `custom_${Date.now()}`, category, name: '', required: false, enabled: true, reviewStage: false }
}

/**
 * 取「材料评审阶段」需上传的清单条目
 * —— 材料评审的上传界面据此列出该项目的应传文档
 */
export function getReviewStageChecklist(type, subType = '') {
  return getChecklistItems(type, subType).filter(i => i.enabled !== false && i.reviewStage)
}

/** 目录列表（去重，保序） */
export function checklistDirs(type, subType = '') {
  const seen = []
  getChecklistItems(type, subType).forEach(i => { if (!seen.includes(i.category)) seen.push(i.category) })
  return seen
}

/**
 * 对外保持原签名：返回**启用中**的清单（带 id）
 * 调用方：ApplicationDialog / projectManagement.js / ProjectManagementView
 */
export function getProjectDocumentChecklist(type, subType = '') {
  return getChecklistItems(type, subType)
    .filter(i => i.enabled !== false)
    .map((item, index) => ({ ...item, id: `${type}-${index + 1}` }))
}

