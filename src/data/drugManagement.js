import { reactive } from 'vue'

export const drugInventoryRows = reactive([
  {
    id: 1, drug: 'CT-101', spec: '50mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260501', expireDate: '2027-05-31', randomCode: 'KX050001-KX050160', location: 'GCP药房-A01', totalQty: 160, availableQty: 118, isolatedQty: 0, recoveredQty: 14, minStock: 20, statuses: ['正常'],
    logs: [
      { type: '接收', time: '2026-05-08 10:20', qty: 160, operator: '药品管理员', remark: '运输温度合格，完成接收' },
      { type: '发放', time: '2026-08-21 10:16', qty: 2, operator: '药品管理员', remark: 'S001-018 / C1D1 / HIS处方 RX260821018' },
      { type: '发放', time: '2026-08-27 09:16', qty: 2, operator: '药品管理员', remark: 'S001-022 / C1D1 / HIS处方 RX260827022' },
      { type: '发放', time: '2026-09-02 09:16', qty: 2, operator: '药品管理员', remark: 'S001-018 / C2D1' },
      { type: '发放', time: '2026-09-02 14:42', qty: 2, operator: '药品管理员', remark: 'S001-027 / C2D1' },
      { type: '回收', time: '2026-09-03 08:55', qty: 4, operator: '药品管理员', remark: 'S001-019 / 安全随访 / 剩余药品及空包装' }
    ],
    reports: [
      { type: '药检报告', fileName: 'KX301_COA_KX260501.pdf', date: '2026-05-08', conclusion: '合格', uploadedBy: '药品管理员', uploadedAt: '2026-05-08 10:28', remark: '批次放行检验结果符合质量标准' },
      { type: '运输温度报告', fileName: 'KX260501_temperature.pdf', date: '2026-05-08', conclusion: '合格', uploadedBy: '药品管理员', uploadedAt: '2026-05-08 10:30', remark: '运输温度全程 2-8℃' }
    ]
  },
  {
    id: 2, drug: 'CT-101', spec: '100mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260422', expireDate: '2026-11-30', randomCode: 'KX100201-KX100260', location: 'GCP药房-A02', totalQty: 60, availableQty: 26, isolatedQty: 0, recoveredQty: 5, minStock: 20, statuses: ['近效期'],
    logs: [
      { type: '接收', time: '2026-04-28 14:40', qty: 60, operator: '药品管理员', remark: '完成批次接收' },
      { type: '发放', time: '2026-08-14 09:10', qty: 2, operator: '药品管理员', remark: 'S001-023 / C2D1' },
      { type: '发放', time: '2026-08-30 10:35', qty: 2, operator: '药品管理员', remark: 'S001-021 / 基线后备药' }
    ],
    reports: [{ type: '运输温度报告', fileName: 'KX260422_temperature.pdf', date: '2026-04-28', conclusion: '合格' }]
  },
  {
    id: 3, drug: 'CT-101', spec: '25mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260615', expireDate: '2027-06-30', randomCode: 'KX025301-KX025380', location: 'GCP药房-A03', totalQty: 80, availableQty: 12, isolatedQty: 0, recoveredQty: 18, minStock: 20, statuses: ['低库存'],
    logs: [
      { type: '接收', time: '2026-06-20 09:22', qty: 80, operator: '药品管理员', remark: '批次接收，运输温度合格' },
      { type: '发放', time: '2026-08-17 11:20', qty: 2, operator: '药品管理员', remark: 'S001-027 / C1D1' },
      { type: '发放', time: '2026-08-21 09:18', qty: 2, operator: '药品管理员', remark: 'S001-030 / C1D1' },
      { type: '回收', time: '2026-08-30 14:08', qty: 3, operator: '药品管理员', remark: 'S001-025 / EOS 回收' }
    ],
    reports: [{ type: '药检报告', fileName: 'KX301_COA_KX260615.pdf', date: '2026-06-20', conclusion: '合格' }]
  },
  {
    id: 4, drug: 'CT-101', spec: '50mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260312', expireDate: '2026-10-20', randomCode: 'KX040001-KX040080', location: 'GCP药房-A04', totalQty: 80, availableQty: 34, isolatedQty: 0, recoveredQty: 11, minStock: 40, statuses: ['低库存', '近效期'],
    logs: [
      { type: '接收', time: '2026-03-18 10:05', qty: 80, operator: '药品管理员', remark: '首批药物接收' },
      { type: '发放', time: '2026-07-23 10:16', qty: 2, operator: '药品管理员', remark: 'S001-023 / C1D1' },
      { type: '回收', time: '2026-09-01 15:06', qty: 2, operator: '药品管理员', remark: 'S001-024 / 提前终止访视回收' }
    ],
    reports: [
      { type: '药检报告', fileName: 'KX301_COA_KX260312.pdf', date: '2026-03-18', conclusion: '合格' },
      { type: '运输温度报告', fileName: 'KX260312_temperature.pdf', date: '2026-03-18', conclusion: '合格' }
    ]
  },
  {
    id: 5, drug: 'CT-101', spec: '100mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260730', expireDate: '2027-07-31', randomCode: 'KX110001-KX110100', location: 'GCP药房-A05', totalQty: 100, availableQty: 76, isolatedQty: 0, recoveredQty: 4, minStock: 20, statuses: ['正常'],
    logs: [
      { type: '接收', time: '2026-08-02 11:18', qty: 100, operator: '药品管理员', remark: '补货批次接收' },
      { type: '发放', time: '2026-08-28 09:33', qty: 2, operator: '药品管理员', remark: 'S001-018 / C1D8' },
      { type: '发放', time: '2026-09-03 09:12', qty: 2, operator: '药品管理员', remark: 'S001-022 / C1D8' }
    ],
    reports: [{ type: '运输温度报告', fileName: 'KX260730_temperature.pdf', date: '2026-08-02', conclusion: '合格' }]
  },
  {
    id: 6, drug: 'CT-101', spec: '50mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', batch: 'KX260210', expireDate: '2027-02-28', randomCode: 'KX030001-KX030040', location: '隔离区-Q01', totalQty: 40, availableQty: 0, isolatedQty: 8, recoveredQty: 12, minStock: 10, statuses: ['低库存', '已隔离'],
    logs: [
      { type: '接收', time: '2026-02-16 09:40', qty: 40, operator: '药品管理员', remark: '完成接收' },
      { type: '隔离', time: '2026-08-31 13:15', qty: 8, operator: '药品管理员', remark: '药瓶标签局部受潮，批次待申办方确认' }
    ],
    reports: [{ type: '偏差说明', fileName: 'KX260210_isolation_note.pdf', date: '2026-08-31', conclusion: '待确认' }]
  },
  {
    id: 21, drug: 'ABX-102', spec: '20mg/片', projectNo: 'CTMS-2026-002', projectName: 'ABX-102随机对照', batch: 'AB260701', expireDate: '2028-06-30', randomCode: 'ABX001-ABX080', location: 'GCP药房-B03', totalQty: 80, availableQty: 8, isolatedQty: 0, recoveredQty: 0, minStock: 15, statuses: ['低库存'], logs: [{ type: '接收', time: '2026-07-22 11:10', qty: 80, operator: '药品管理员', remark: '完成接收' }], reports: []
  },
  {
    id: 22, drug: 'CT-201', spec: '10mg/支', projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', batch: 'RC251201', expireDate: '2027-12-01', randomCode: 'RC88001-RC88060', location: '隔离区-Q02', totalQty: 60, availableQty: 0, isolatedQty: 12, recoveredQty: 20, minStock: 10, statuses: ['低库存', '已隔离'], logs: [{ type: '隔离', time: '2026-08-29 13:15', qty: 12, operator: '药品管理员', remark: '外包装破损，等待申办方确认' }], reports: []
  },
  {
    id: 23, drug: '疫苗 A', spec: '0.5mL/支', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', batch: 'V21260601', expireDate: '2027-06-30', randomCode: 'V210001-V210120', location: '冷藏柜-C01', totalQty: 120, availableQty: 74, isolatedQty: 0, recoveredQty: 2, minStock: 25, statuses: ['正常'], logs: [{ type: '接收', time: '2026-06-10 08:55', qty: 120, operator: '药品管理员', remark: '2-8℃运输温度合格' }], reports: [{ type: '运输温度报告', fileName: 'V21_temp_20260610.pdf', date: '2026-06-10', conclusion: '合格' }]
  },

  {
    id: 13, drug: 'ZY-417', spec: '20mg/片', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', batch: 'ZY260302', expireDate: '2028-03-31', randomCode: 'ZY030001-ZY030240', location: 'GCP药房-B02', totalQty: 240, availableQty: 156, isolatedQty: 0, recoveredQty: 24, minStock: 30, statuses: ['正常'],
    logs: [
      { type: '接收', time: '2026-04-28 09:40', qty: 240, operator: '药品管理员', remark: '2-8℃ 运输温度合格，完成接收' },
      { type: '发放', time: '2026-09-15 10:05', qty: 4, operator: '药品管理员', remark: 'S003-011 / 访视 V3 / HIS处方 RX260915011' },
      { type: '回收', time: '2026-09-15 10:40', qty: 1, operator: '药品管理员', remark: '试验参与者漏服 1 片，回收并记录' }
    ],
    reports: [{ type: '检验报告', fileName: 'ZY417_QC_20260428.pdf', date: '2026-04-28', conclusion: '合格' }]
  },
  {
    id: 14, drug: 'ZY-417', spec: '20mg/片', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', batch: 'ZY260810', expireDate: '2028-08-31', randomCode: 'ZY080001-ZY080120', location: 'GCP药房-B03', totalQty: 120, availableQty: 34, isolatedQty: 0, recoveredQty: 6, minStock: 40, statuses: ['低库存', '近效期'],
    logs: [
      { type: '接收', time: '2026-08-12 14:20', qty: 120, operator: '药品管理员', remark: '运输温度合格，完成接收' },
      { type: '发放', time: '2026-09-17 09:30', qty: 6, operator: '药品管理员', remark: 'S003-018 / 访视 V4 / HIS处方 RX260917006' }
    ],
    reports: [{ type: '检验报告', fileName: 'ZY417_QC_20260812.pdf', date: '2026-08-12', conclusion: '合格' }]
  },
  {
    id: 15, drug: 'ZY-417 安慰剂', spec: '20mg/片', projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', batch: 'ZY260302P', expireDate: '2028-03-31', randomCode: 'ZY03P001-ZY03P240', location: 'GCP药房-B04', totalQty: 240, availableQty: 162, isolatedQty: 8, recoveredQty: 22, minStock: 30, statuses: ['已隔离'],
    logs: [
      { type: '接收', time: '2026-04-28 09:45', qty: 240, operator: '药品管理员', remark: '与试验药同批次接收' },
      { type: '隔离', time: '2026-09-10 16:10', qty: 8, operator: '药品管理员', remark: '包装破损 8 片，隔离待质检确认' }
    ],
    reports: [{ type: '检验报告', fileName: 'ZY417P_QC_20260428.pdf', date: '2026-04-28', conclusion: '合格' }]
  }
])

/** 预警阈值兜底：历史批次未单独设置时，临期默认 90 天、库存下限默认 10（新批次由递送单填写） */
drugInventoryRows.forEach(r => {
  if (r.expireWarnDays === undefined) r.expireWarnDays = 90
  if (r.minStock === undefined) r.minStock = 10
})

/**
 * 药品基础信息（药品字典）—— 单 / 多规格模型
 *
 * 数据结构（贴合机构 CTMS「药品基础信息维护」习惯；单中心原型未引入多中心维度）：
 *   · 同一「通用名」归为一个药品（masterId 相同），其下可挂 **1 个或多个包装规格（spec）**；
 *       仅 1 个规格 ⇒ 单规格；≥2 个规格 ⇒ 多规格。
 *   · 基础信息（通用名/英文名/商品名/药品类型/剂型/储存条件/生产厂商/批准文号/申办方/
 *       编码前缀/是否设盲/状态）在同一药品的各规格间**共享**，编辑基础信息时一次性应用到全部规格。
 *   · 每个规格只维护差异项：规格(spec)、剂量(dose)、最小使用单位(unit)。
 *   · 为保证「接收 / 包装规格备案 / 设盲」等下游页面仍能按 DD- 编号精确引用，
 *       每个规格仍保留独立 id（DD-xxx），与原有消费方完全兼容。
 */
export const DRUG_BASE_FIELDS = [
  'genericName', 'englishName', 'brandName', 'drugType', 'dosageForm',
  'storageTemp', 'manufacturer', 'approvalNo', 'sponsor', 'codePrefix', 'isBlinded', 'status',
  // 临床属性（用于指导发药 / 给药，非必填）
  'usage', 'route', 'indication', 'shelfLife', 'shelfLifeUnit'
]

export const drugDictionary = reactive([
  { id: 'DD-001', masterId: 'DM-CT101', genericName: 'CT-101', englishName: 'Trialmab', brandName: 'TRIALMAB', drugType: '试验药', dosageForm: '注射剂', spec: '50mg/瓶', dose: '50mg', unit: '瓶', storageTemp: '2-8℃冷藏', manufacturer: 'ABC生物制药有限公司', approvalNo: '国药准字S20260001', sponsor: 'ABC（北京）医药科技有限公司', codePrefix: 'KX', isBlinded: '否', status: '启用' },
  { id: 'DD-002', masterId: 'DM-CT101', genericName: 'CT-101', englishName: 'Trialmab', brandName: 'TRIALMAB', drugType: '试验药', dosageForm: '注射剂', spec: '100mg/瓶', dose: '100mg', unit: '瓶', storageTemp: '2-8℃冷藏', manufacturer: 'ABC生物制药有限公司', approvalNo: '国药准字S20260001', sponsor: 'ABC（北京）医药科技有限公司', codePrefix: 'KX', isBlinded: '否', status: '启用' },
  { id: 'DD-003', masterId: 'DM-CT101', genericName: 'CT-101', englishName: 'Trialmab', brandName: 'TRIALMAB', drugType: '试验药', dosageForm: '注射剂', spec: '25mg/瓶', dose: '25mg', unit: '瓶', storageTemp: '2-8℃冷藏', manufacturer: 'ABC生物制药有限公司', approvalNo: '国药准字S20260001', sponsor: 'ABC（北京）医药科技有限公司', codePrefix: 'KX', isBlinded: '否', status: '启用' },
  { id: 'DD-004', masterId: 'DM-ABEXIN', genericName: 'Abexinib', englishName: 'Abexinib', brandName: 'ABEXIN', drugType: '对照药', dosageForm: '片剂', spec: '20mg/片', dose: '20mg', unit: '片', storageTemp: '常温', manufacturer: '辉******司', approvalNo: '国药准字H2026xxxx', sponsor: '辉******司', codePrefix: 'AB', isBlinded: '否', status: '启用' },
  { id: 'DD-005', masterId: 'DM-RTX', genericName: 'Rituximab', englishName: 'Rituximab', brandName: '美罗华', drugType: '联合用药', dosageForm: '注射剂', spec: '10mg/支', dose: '10mg', unit: '支', storageTemp: '2-8℃冷藏', manufacturer: '罗**********司', approvalNo: '国药准字J2026xxxx', sponsor: '罗**********司', codePrefix: 'RX', isBlinded: '否', status: '启用' },
  { id: 'DD-006', masterId: 'DM-V21', genericName: 'V21 Antigen', englishName: 'V21 Recombinant Antigen', brandName: 'VAX-21', drugType: '试验药', dosageForm: '注射剂', spec: '0.5mL/支', dose: '0.5mL', unit: '支', storageTemp: '2-8℃冷藏', manufacturer: 'ABC生物制药有限公司', approvalNo: '国药准字S2026xxxx', sponsor: 'ABC（北京）医药科技有限公司', codePrefix: 'V2', isBlinded: '否', status: '启用' },
  { id: 'DD-007', masterId: 'DM-CT201', genericName: 'CT-201 Antibody', englishName: 'CT-201 Monoclonal Antibody', brandName: 'RC88', drugType: '试验药', dosageForm: '注射剂', spec: '10mg/支', dose: '10mg', unit: '支', storageTemp: '2-8℃冷藏', manufacturer: 'ABC生物制药有限公司', approvalNo: '国药准字S2026xxxx', sponsor: 'ABC（北京）医药科技有限公司', codePrefix: 'RC', isBlinded: '否', status: '启用' },
  { id: 'DD-008', masterId: 'DM-SALINE', genericName: 'Saline', englishName: '0.9% Sodium Chloride Injection', brandName: '生理盐水', drugType: '安慰剂', dosageForm: '大容量注射剂', spec: '100mL/袋', dose: '100mL', unit: '袋', storageTemp: '常温', manufacturer: '恒********司', approvalNo: '国药准字H2026xxxx', sponsor: '恒********司', codePrefix: 'SL', isBlinded: '是', status: '启用' }
])

/**
 * 临床属性种子（用法用量 / 给药途径 / 适应症 / 有效期(月)）——按药品 master 统一补充。
 * 这些属性在同一药品的各规格间共享，用于指导发放与给药。
 */
const DRUG_CLINICAL_SEED = {
  'DM-CT101': { usage: '静脉输注，每次 200mg，每 3 周一次（Q3W）', route: '静脉滴注', indication: '晚期实体瘤（I 期剂量递增）', shelfLife: 24, shelfLifeUnit: '个月' },
  'DM-ABEXIN': { usage: '口服，每次 20mg，每日一次，随餐服用', route: '口服', indication: 'EGFR 突变阳性非小细胞肺癌', shelfLife: 36, shelfLifeUnit: '个月' },
  'DM-RTX': { usage: '静脉滴注，每次 375mg/m²，每周一次，共 4 次', route: '静脉滴注', indication: 'CD20 阳性 B 细胞非霍奇金淋巴瘤', shelfLife: 36, shelfLifeUnit: '个月' },
  'DM-V21': { usage: '肌内注射，每次 0.5mL，0 / 1 / 2 月各一剂', route: '肌内注射', indication: '研究性预防疫苗', shelfLife: 24, shelfLifeUnit: '个月' },
  'DM-CT201': { usage: '静脉滴注，每次 10mg/kg，每 2 周一次', route: '静脉滴注', indication: '复发/难治性淋巴瘤', shelfLife: 24, shelfLifeUnit: '个月' },
  'DM-SALINE': { usage: '静脉输注，按需 100mL 用于冲洗或药物稀释', route: '静脉输注', indication: '安慰剂对照 / 药物稀释', shelfLife: 24, shelfLifeUnit: '个月' }
}
/** 有效期单位字典（多数药品以月计；细胞治疗/放射性/配制后效期可能以天计，个别以年计） */
export const DRUG_SHELF_LIFE_UNITS = ['个月', '天', '年']
drugDictionary.forEach(d => Object.assign(d, DRUG_CLINICAL_SEED[d.masterId] || {}))

export const drugTypeOptions = ['试验药', '对照药', '安慰剂', '联合用药', '救助用药', '其他']

/** 剂型字典（药品基础信息维护可下拉选择，也可手输） */
export const DRUG_DOSAGE_FORMS = ['注射剂', '冻干粉针', '片剂', '胶囊剂', '口服液', '栓剂', '贴剂', '大容量注射剂', '其他']
/** 给药途径字典 */
export const DRUG_ROUTES = ['静脉滴注', '静脉注射', '肌内注射', '皮下注射', '口服', '外用', '吸入', '其他']
/** 储存条件字典（与「药品入库」运输温控要求一致：常温 / 阴凉 / 2-8℃冷藏 / -20℃冷冻） */
export const DRUG_STORAGE_TEMPS = ['常温', '阴凉(≤20℃)', '2-8℃冷藏', '2-8℃冷藏(避光)', '-20℃冷冻']
/** 申办方字典（可扩展） */
export const DRUG_SPONSORS = [
  'ABC（北京）医药科技有限公司', '天**************室',
  '辉******司', '罗**********司', '恒********司'
]
/** 计量单位字典（规格最小使用单位；与递送/发放单位一致） */
export const DRUG_UNIT_OPTIONS = ['支', '瓶', '盒', '片', '袋', '板', '粒', 'ml', '其他']

let _drugSeq = drugDictionary.length
/** 生成新的规格编号（DD-xxx），保持与下游引用兼容 */
export function nextDrugId() {
  return 'DD-' + String(++_drugSeq).padStart(3, '0')
}

let _masterSeq = 200
/** 生成新的药品（master）编号 */
export function nextMasterId() {
  return 'DM-' + String(++_masterSeq)
}

/** 把扁平字典聚合为「药品 = 基础信息 + 规格列表」 */
export function drugMasterList() {
  const map = new Map()
  for (const d of drugDictionary) {
    if (!map.has(d.masterId)) {
      const base = {}
      DRUG_BASE_FIELDS.forEach(f => { base[f] = d[f] })
      map.set(d.masterId, { masterId: d.masterId, base, specs: [] })
    }
    const m = map.get(d.masterId)
    m.specs.push({ id: d.id, spec: d.spec, dose: d.dose, unit: d.unit })
  }
  return [...map.values()]
}

/** 复制某条基础信息字段（供新增规格时带出共享字段） */
export function baseFieldsOf(base) {
  const copy = {}
  DRUG_BASE_FIELDS.forEach(f => { copy[f] = base[f] })
  return copy
}

/**
 * 药品退回 / 销毁记录
 * 依据 GCP 2020 第四十七条：试验用药品的退回与销毁应有记录，销毁须经申办方书面同意并留档。
 */
export const drugReturnRows = [
  {
    id: 'RT-260901-01', batch: 'KX260312', drug: 'CT-101', spec: '50mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    type: '退回申办方', qty: 6, referenceNo: 'RT-20260901-006', reason: '近效期批次（2026-10-20 到期）退回申办方统一处理',
    operator: '药品管理员', time: '2026-09-01 16:20', status: '已交接'
  },
  {
    id: 'RT-260826-02', batch: 'KX260210', drug: 'CT-101', spec: '50mg/瓶', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期',
    type: '退回申办方', qty: 8, referenceNo: 'RT-20260826-008', reason: '标签受潮批次隔离后经申办方确认退回',
    operator: '药品管理员', time: '2026-08-26 10:45', status: '已交接'
  },
  {
    id: 'RT-260812-03', batch: 'RC251201', drug: 'CT-201', spec: '10mg/支', projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究',
    type: '特殊药品销毁', qty: 4, referenceNo: 'DES-20260812-004', reason: '破损安瓿，经申办方书面同意后就地销毁',
    operator: '药品管理员', time: '2026-08-12 14:30', status: '已销毁', witness: '王某（质量保证）'
  },
  {
    id: 'RT-260805-04', batch: 'AB260701', drug: 'ABX-102', spec: '20mg/片', projectNo: 'CTMS-2026-002', projectName: 'ABX-102随机对照',
    type: '退回申办方', qty: 12, referenceNo: 'RT-20260805-012', reason: '项目暂停入组，剩余药品退回',
    operator: '药品管理员', time: '2026-08-05 09:50', status: '运输中'
  }
]

/** 药品流转环节配置（供子页面复用） */
export const DRUG_FLOW_TYPES = [
  { key: 'receive', logType: '接收', title: '药品接收', desc: '登记试验用药品到货、核对运输温度与质检报告后入库' },
  { key: 'dispense', logType: '发放', title: '药品发放', desc: '按随机号与访视计划向试验参与者发放，关联 HIS 处方号' },
  { key: 'recover', logType: '回收', title: '药品回收', desc: '回收试验参与者剩余药品与空包装，核对依从性' },
  { key: 'return', logType: '退回', title: '药品退回', desc: '剩余/破损药品退回申办方或经书面同意后销毁' },
  { key: 'isolate', logType: '隔离', title: '药品隔离', desc: '对异常批次（标签、包装、温度偏差）隔离并等待申办方确认' }
]

/**
 * 库存位置（药品接收时选择）—— 药房货架 / 冷藏柜 / 隔离区
 * ⚠️ 必须覆盖现有库存里出现过的所有位置（A01~A05 / B02~B04 / C01 / Q01~Q02），
 *    并补几个空闲位（B01 / C02），否则新批次选不到空货架。
 */
export const DRUG_LOCATIONS = [
  'GCP药房-A01', 'GCP药房-A02', 'GCP药房-A03', 'GCP药房-A04', 'GCP药房-A05',
  'GCP药房-B01', 'GCP药房-B02', 'GCP药房-B03', 'GCP药房-B04',
  '冷藏柜-C01', '冷藏柜-C02',
  '隔离区-Q01', '隔离区-Q02'
]

/** 常用计量单位（递送/发放的最小单位，原型可手工新增） */
export const DRUG_UNITS = ['支', '瓶', '盒', '片', '袋', '板', '粒', '支/盒', '支/板']

/**
 * 连续规则编码展开：把「起始编码 ~ 结束编码」展开成完整编码数组。
 * 用于有编码药物「规则编码区」自动生成，数量 = 编码个数。
 * 例：KX261001-001 ~ KX261001-120 ⇒ 120 个连续编码（前缀相同、尾部等宽补零）。
 */
export function expandCodeRange(start, end) {
  if (!start || !end) return []
  const s = String(start).trim()
  const e = String(end).trim()
  const m1 = s.match(/^(.*?)(\d+)$/)
  const m2 = e.match(/^(.*?)(\d+)$/)
  if (!m1 || !m2 || m1[1] !== m2[1]) return []
  const prefix = m1[1]
  const a = parseInt(m1[2], 10)
  const b = parseInt(m2[2], 10)
  if (isNaN(a) || isNaN(b) || b < a) return []
  const width = Math.max(m1[2].length, m2[2].length)
  const out = []
  for (let i = a; i <= b; i++) out.push(prefix + String(i).padStart(width, '0'))
  return out
}

/**
 * 自由编码解析：每行 / 逗号分隔一个编码，去空、去重、保序。
 * 用于有编码药物「自由编码区」手动录入，数量 = 解析后的编码个数。
 */
export function parseFreeCodes(text) {
  if (!text) return []
  const set = new Set()
  String(text).split(/[\n,，;；]+/).forEach(raw => {
    const v = raw.trim()
    if (v) set.add(v)
  })
  return [...set]
}

/**
 * 药品递送单（入库前置流程，对应机构 CTMS「CRA 发起药品递送 → 机构药物管理员审核」）
 *
 * 单中心原型下不区分申办方/中心仓库，统一由「递送人（CRA）」发起，
 * 机构药物管理员在【药品接收】页审核通过后写入库存。
 *
 * status: 待审核 | 已入库 | 已退回
 * 每个 items 即一份「药品明细」：无编码药物填递送数量；有编码药物按规则/自由编码区自动算数量。
 */
export const drugDeliveryRows = reactive([
  {
    id: 'DL-20261028-001',
    deliveryNo: 'SH-20261028-001',
    projectNo: 'CTMS-2026-001',
    projectName: 'CT-101实体瘤I期',
    carrier: '顺****链',
    tempRecord: '合格',
    eta: '2026-10-30',
    deliverer: 'CRA-孙某',
    createdAt: '2026-10-28 09:30',
    status: '待审核',
    reviewer: '', reviewTime: '', reviewRemark: '',
    items: [
      {
        drugId: 'DD-001', drug: 'CT-101', englishName: 'Trialmab', brandName: 'TRIALMAB',
        spec: '50mg/瓶', dose: '50mg', drugType: '试验药', batch: 'KX261001',
        produceDate: '2026-09-15', expireDate: '2027-09-14', unit: '瓶', storageTemp: '2-8℃冷藏',
        location: '冷藏柜-C02', hasCode: true, codeMode: 'rule',
        codeStart: 'KX261001-001', codeEnd: 'KX261001-120', codes: [], freeCodes: '',
        qty: 120,
        attachments: [
          { name: 'KX261001_COA.pdf', type: '药检报告' },
          { name: 'KX261001_temp.pdf', type: '运输温度报告' }
        ]
      }
    ]
  }
])

/**
 * 项目试验用药品目录（项目级）
 *
 * 与平台【药品字典】的关系：
 *   · 药品字典是「平台 / 全院主数据」，记录药物本身的基础信息（通用名/规格/剂型/储存…）；
 *   · 本目录是「单个临床试验项目用到哪些药」的配置 —— 从字典里挑选本研究使用的药品，
 *     并记录**项目特定**的属性：本研究中的角色/用途、是否设盲、使用哪些规格、方案用法备注。
 *   · 它是「本试验用哪些药」的唯一权威来源，可驱动接收校验、方案用药总览等。
 *
 * 单中心原型下不引入多中心维度，按 projectNo 区分项目。
 */
export const projectDrugRows = reactive([
  // CT-101 实体瘤 I 期：试验药 + 安慰剂（盲法对照）
  { id: 'PD-001', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', masterId: 'DM-CT101', role: '试验药', isBlinded: '否', useSpecs: ['50mg/瓶', '100mg/瓶', '25mg/瓶'], usageNote: '静脉输注，每 21 天为一周期，C1D1 / C1D8 给药', status: '启用' },
  { id: 'PD-002', projectNo: 'CTMS-2026-001', projectName: 'CT-101实体瘤I期', masterId: 'DM-SALINE', role: '安慰剂', isBlinded: '是', useSpecs: ['100mL/袋'], usageNote: '盲法对照，外观与试验药输液袋保持一致', status: '启用' },
  // ABX-102 随机对照：对照药
  { id: 'PD-003', projectNo: 'CTMS-2026-002', projectName: 'ABX-102随机对照', masterId: 'DM-ABEXIN', role: '对照药', isBlinded: '否', useSpecs: ['20mg/片'], usageNote: '口服，每日一次，随餐服用', status: '启用' },
  // CT-201 淋巴瘤研究：试验药
  { id: 'PD-004', projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤研究', masterId: 'DM-CT201', role: '试验药', isBlinded: '否', useSpecs: ['10mg/支'], usageNote: '静脉滴注，D1 给药', status: '启用' },
  // 疫苗 A 试验：试验药
  { id: 'PD-005', projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', masterId: 'DM-V21', role: '试验药', isBlinded: '否', useSpecs: ['0.5mL/支'], usageNote: '肌肉注射，0 / 1 / 2 月免疫程序', status: '启用' }
])

let _pdSeq = projectDrugRows.length
/** 生成新的项目用药记录编号（PD-xxx） */
export function nextProjectDrugId() {
  return 'PD-' + String(++_pdSeq).padStart(3, '0')
}

/** 按 masterId 取字典基础信息 + 规格（供项目用药页联表展示） */
export function drugMasterById(masterId) {
  return drugMasterList().find(m => m.masterId === masterId) || null
}

/**
 * 库存药品「逐条编码」追踪模型
 *
 * 入库时对有编码药物记录了 randomCode 区间（如 KX050001-KX050160），但此前没有
 * 单支/单盒级别的编码追踪。这里把区间展开为可追踪的编码数组，发放时即可逐条关联
 * 具体「药品编号」，实现全程可追溯（与机构 CTMS「药品编号管理」一致）。
 *
 * 编码状态：
 *   · 在库    —— 可用于发放
 *   · 已发放  —— 已随发放登记关联到受试者（含 dispensedTo / dispensedAt）
 *   · 已隔离  —— 异常批次隔离
 *   · 历史已用 —— 系统接入编码追踪前已消耗（发放/回收/退回），仅作数量对账
 *
 * 仅「有编码」批次拥有 codes 数组；「无编码」批次 codes 为 null（按数量管理）。
 */
/**
 * 发放一笔药品，并（若有编码）将指定药品编号标记为「已发放」。
 * 返回本次发放的编码列表（用于日志与展示）；无编码批次 codes 为 null。
 * 该方法同时负责扣减可用库存，供【药品发放】页与【库存管理】发放按钮统一调用。
 */
export function applyDispense(b, payload, time) {
  if (!b) return []
  const codes = payload.codes || null
  if (codes && b.codes) {
    codes.forEach(code => {
      const c = b.codes.find(x => x.code === code)
      if (c && c.status === '在库') {
        c.status = '已发放'
        c.dispensedTo = payload.screenNo || ''
        c.dispensedAt = time
      }
    })
  }
  const qty = codes ? codes.length : (payload.qty || 0)
  b.availableQty = Math.max(0, (b.availableQty || 0) - qty)
  return codes || []
}

/**
 * 把批次指定编码批量标记为某一状态，并写入元信息（如回收/隔离时间、消耗标识）。
 * 仅当编码存在时才转移（防御脏数据）。
 */
function markBatchCodes(b, codes, toStatus, meta = {}) {
  if (!b || !b.codes || !codes || !codes.length) return
  codes.forEach(code => {
    const c = b.codes.find(x => x.code === code)
    if (c) {
      c.status = toStatus
      Object.assign(c, meta)
    }
  })
}

/**
 * 回收：有编码批次将回收的「剩余药品」编号从「已发放」转回「在库」（剩余药品回到药房可用）；
 * 空包装不涉及编码。无编码批次 codes 为 null。返回本次关联的编码列表。
 */
export function applyRecover(b, payload, time) {
  if (!b || payload.exempt) return []
  const hasCodes = !!(b.codes && b.codes.length)
  let selected = []
  const drugQty = payload.drugQty || 0
  const emptyQty = payload.emptyQty || 0
  if (hasCodes && payload.codes && payload.codes.length) {
    selected = payload.codes
    markBatchCodes(b, selected, '在库', { recoveredAt: time, dispensedTo: '', dispensedAt: '' })
  }
  // 数量同步（统一在此处理，视图不再重复扣减）：回收总量计入 recoveredQty，仅剩余药品回到可用库存
  b.recoveredQty = (b.recoveredQty || 0) + drugQty + emptyQty
  b.availableQty = (b.availableQty || 0) + drugQty
  return selected
}

/**
 * 退回 / 销毁：有编码批次从「在库」取 qty 个，标记为「历史已用」（离开系统、可追溯）。
 * 无编码批次 codes 为 null。返回本次关联的编码列表。
 */
export function applyReturn(b, payload, time) {
  if (!b) return []
  const hasCodes = !!(b.codes && b.codes.length)
  let selected = []
  const qty = (hasCodes && payload.codes && payload.codes.length) ? payload.codes.length : (payload.qty || 0)
  if (hasCodes && payload.codes && payload.codes.length) {
    selected = payload.codes
    markBatchCodes(b, selected, '历史已用', { consumedAt: time })
  }
  // 数量同步（统一在此处理）：退回 / 销毁从可用库存扣减
  b.availableQty = Math.max(0, (b.availableQty || 0) - qty)
  return selected
}

/**
 * 隔离：有编码批次从「在库」取 qty 个，标记为「已隔离」。
 * 无编码批次 codes 为 null。返回本次关联的编码列表。
 */
export function applyIsolate(b, payload, time) {
  if (!b) return []
  const hasCodes = !!(b.codes && b.codes.length)
  let selected = []
  const qty = (hasCodes && payload.codes && payload.codes.length) ? payload.codes.length : (payload.qty || 0)
  if (hasCodes && payload.codes && payload.codes.length) {
    selected = payload.codes
    markBatchCodes(b, selected, '已隔离', { isolatedAt: time })
  }
  // 数量同步（统一在此处理）：从可用扣减并转入隔离
  b.availableQty = Math.max(0, (b.availableQty || 0) - qty)
  b.isolatedQty = (b.isolatedQty || 0) + qty
  return selected
}

/**
 * 初始化库存逐条编码：把 randomCode 区间展开为 codes 数组，并按现有库存数量对账。
 * 对账规则：库存总量 = 区间编码数；已用部分（总量 - 可用 - 隔离）标记为「历史已用」，
 * 隔离部分标记为「已隔离」，其余为「在库」。幂等（已初始化则跳过）。
 */
function initInventoryCodes() {
  drugInventoryRows.forEach(r => {
    if (r.codes) return
    if (!r.randomCode || !/^\s*[A-Za-z0-9]+\d+\s*-\s*[A-Za-z0-9]+\d+\s*$/.test(r.randomCode)) {
      r.codes = null
      return
    }
    const [start, end] = r.randomCode.split('-')
    const codes = expandCodeRange(start, end)
    if (!codes.length) { r.codes = null; return }
    const total = codes.length
    const available = r.availableQty || 0
    const isolated = r.isolatedQty || 0
    const usedNoIsolated = Math.max(0, total - available - isolated)
    r.codes = codes.map((code, i) => {
      let status = '在库'
      if (i < isolated) status = '已隔离'
      else if (i < isolated + usedNoIsolated) status = '历史已用'
      return { code, status, dispensedTo: '', dispensedAt: '' }
    })
  })
}
initInventoryCodes()


