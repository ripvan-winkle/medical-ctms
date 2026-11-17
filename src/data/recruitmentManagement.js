import { reactive } from 'vue'

export const recruitmentProjects = [
  { projectNo: 'CTMS-2026-001', projectName: 'CT-101晚期实体瘤I期', pi: '钱某', disease: '晚期实体瘤' },
  { projectNo: 'CTMS-2026-003', projectName: '新型抗凝药房颤研究', pi: '蒋某', disease: '非瓣膜性房颤' },
  { projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤多中心研究', pi: '韩某', disease: '复发难治淋巴瘤' },
  { projectNo: 'CTMS-2026-005', projectName: '疫苗 A 试验', pi: '李某', disease: '疫苗免疫原性' }
]

export const recruitmentTemplates = [
  {
    id: 'TPL-TUMOR-01',
    name: '肿瘤标准入排条件模板',
    diseaseType: '肿瘤',
    projectNo: 'CTMS-2026-001',
    ageMin: 18,
    ageMax: 75,
    icd10: 'C',
    diagnosis: '癌',
    labItem: 'eGFR',
    labOperator: '>=',
    labValue: 50,
    medication: '免疫抑制剂',
    medicationRule: 'NOT',
    logicMode: 'AND',
    sources: ['住院', '门诊', '出院', '检验检查'],
    note: '成人实体瘤基础筛查：诊断、肾功能与禁用药史组合条件'
  },
  {
    id: 'TPL-CARDIO-01',
    name: '心血管标准入排条件模板',
    diseaseType: '心血管',
    projectNo: 'CTMS-2026-003',
    ageMin: 45,
    ageMax: 85,
    icd10: 'I48',
    diagnosis: '房颤',
    labItem: 'PLT',
    labOperator: '>=',
    labValue: 100,
    medication: '华法林',
    medicationRule: 'NOT',
    logicMode: 'AND',
    sources: ['住院', '门诊', '出院'],
    note: '房颤患者基础筛查：年龄、ICD-10、血小板及既往抗凝用药'
  },
  {
    id: 'TPL-LYMPHOMA-01',
    name: '淋巴瘤标准入排条件模板',
    diseaseType: '肿瘤',
    projectNo: 'CTMS-2026-004',
    ageMin: 18,
    ageMax: 80,
    icd10: 'C83',
    diagnosis: '淋巴瘤',
    labItem: 'HGB',
    labOperator: '>=',
    labValue: 80,
    medication: 'CAR-T',
    medicationRule: 'NOT',
    logicMode: 'AND',
    sources: ['住院', '门诊', '检验检查'],
    note: '复发难治淋巴瘤基础筛查：诊断、血红蛋白及既往治疗史'
  },
  {
    id: 'TPL-VACCINE-01',
    name: '疫苗标准入排条件模板',
    diseaseType: '疫苗',
    projectNo: 'CTMS-2026-005',
    ageMin: 18,
    ageMax: 60,
    icd10: '',
    diagnosis: '',
    labItem: 'ALT',
    labOperator: '<=',
    labValue: 80,
    medication: '免疫抑制剂',
    medicationRule: 'NOT',
    logicMode: 'AND',
    sources: ['门诊', '体检', '检验检查'],
    note: '健康成人疫苗筛查：年龄、肝功能和免疫抑制药物排除条件'
  }
]


/**
 * 条件组（纳排标准 + 匹配阈值）
 *
 * ⚠️ 用 reactive 包一层：条件组里的**匹配阈值范围**与纳排条件是配置态，
 *    修改后要立即影响「患者筛选工作台」的分流结果，普通数组做不到。
 */
export const initialCriteriaGroups = reactive([
  // ── 项目外招募的**通用纳排标准**（projectNo 为空 = 不绑定项目，2026-10-26）──
  // 项目外招募不依赖项目，纳排标准维护与项目无关，筛出来的候选审核通过时才选项目
  {
    id: 'CRG-20261026-G01',
    name: '通用 · 实体瘤基础预筛',
    projectNo: '',
    protocolNo: 'LP-2026-012',
    status: '实时监听',
    createdAt: '2026-10-26 10:00',
    updatedAt: '2026-10-26 10:00',
    sourceType: '手动配置',
    sourceFile: null,
    inclusionText: '1. 年龄 18~75 岁\n2. 病理确诊恶性肿瘤\n3. eGFR >= 50',
    inclusionConditions: ['年龄 18~75 岁', '病理确诊恶性肿瘤', 'eGFR >= 50'],
    exclusionText: '1. 使用免疫抑制剂',
    exclusionConditions: ['使用免疫抑制剂'],
    criteria: { ageMin: 18, ageMax: 75, icd10: 'C', diagnosis: '', labItem: 'eGFR', labOperator: '>=', labValue: 50, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '出院', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20261026-G02',
    name: '通用 · 健康志愿者（疫苗类）',
    projectNo: '',
    protocolNo: 'LP-2026-015',
    status: '已停用',
    createdAt: '2026-10-26 10:20',
    updatedAt: '2026-10-26 10:20',
    sourceType: '文件解析',
    sourceFile: { name: '通用入排标准模板_V1.pdf', size: 1024000, type: 'application/pdf' },
    inclusionText: '1. 年龄 18~55 岁\n2. 无重大基础疾病\n3. BMI 18.5~30',
    inclusionConditions: ['年龄 18~55 岁', '无重大基础疾病', 'BMI 18.5~30'],
    exclusionText: '1. 妊娠或哺乳期',
    exclusionConditions: ['妊娠或哺乳期'],
    criteria: { ageMin: 18, ageMax: 55, icd10: '', diagnosis: '', labItem: '', labOperator: '>=', labValue: 0, medication: '', medicationRule: 'NOT', logicMode: 'AND', sources: ['门诊', '体检'], scoreLow: 40, scoreHigh: 80 }
  },

  {
    id: 'CRG-20260901-001',
    name: '晚期实体瘤基础预筛组',
    projectNo: 'CTMS-2026-001',
    status: '实时监听',
    createdAt: '2026-09-01 09:30',
    updatedAt: '2026-09-01 09:30',
    sourceType: '手动配置',
    sourceFile: null,
    inclusionText: '1. 年龄 18~75 岁\n2. ICD-10 以 C 开头\n3. eGFR >= 50',
    inclusionConditions: ['年龄 18~75 岁', 'ICD-10 以 C 开头', 'eGFR >= 50'],
    exclusionText: '1. 使用免疫抑制剂',
    exclusionConditions: ['使用免疫抑制剂'],
    criteria: { ageMin: 18, ageMax: 75, icd10: 'C', diagnosis: '', labItem: 'eGFR', labOperator: '>=', labValue: 50, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '出院', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260902-002',
    name: '肺癌候选患者实时组',
    projectNo: 'CTMS-2026-001',
    status: '实时监听',
    createdAt: '2026-09-02 14:10',
    updatedAt: '2026-09-02 14:10',
    sourceType: '文件解析',
    sourceFile: { name: 'CT-101方案V2.0.pdf', size: 2488320, type: 'application/pdf' },
    inclusionText: '1. 年龄 18~75 岁\n2. 恶性肿瘤诊断\n3. eGFR >= 50',
    inclusionConditions: ['年龄 18~75 岁', '恶性肿瘤诊断', 'eGFR >= 50'],
    exclusionText: '1. 近期使用免疫抑制剂',
    exclusionConditions: ['近期使用免疫抑制剂'],
    criteria: { ageMin: 18, ageMax: 75, icd10: 'C', diagnosis: '癌', labItem: 'eGFR', labOperator: '>=', labValue: 50, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '出院', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260903-004',
    name: '肺癌高匹配实时组',
    projectNo: 'CTMS-2026-001',
    status: '实时监听',
    createdAt: '2026-09-03 08:20',
    updatedAt: '2026-09-03 09:05',
    sourceType: '手动配置',
    sourceFile: null,
    inclusionText: '1. 年龄 40~75 岁\n2. ICD-10 C34\n3. eGFR >= 60',
    inclusionConditions: ['年龄 40~75 岁', 'ICD-10 C34（肺癌）', 'eGFR >= 60'],
    exclusionText: '1. 近期使用免疫抑制剂',
    criteria: { ageMin: 40, ageMax: 75, icd10: 'C34', diagnosis: '肺癌', labItem: 'eGFR', labOperator: '>=', labValue: 60, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260903-005',
    name: '消化道肿瘤预筛组',
    projectNo: 'CTMS-2026-001',
    status: '实时监听',
    createdAt: '2026-09-03 08:45',
    updatedAt: '2026-09-03 08:45',
    sourceType: '文件解析',
    sourceFile: { name: 'CT-101消化道肿瘤纳排标准.docx', size: 485376, type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    inclusionText: '1. 年龄 18~75 岁\n2. 恶性消化道肿瘤\n3. eGFR >= 50',
    inclusionConditions: ['年龄 18~75 岁', '恶性消化道肿瘤诊断', 'eGFR >= 50'],
    exclusionText: '1. 免疫抑制治疗',
    exclusionConditions: ['免疫抑制治疗'],
    criteria: { ageMin: 18, ageMax: 75, icd10: 'C1', diagnosis: '癌', labItem: 'eGFR', labOperator: '>=', labValue: 50, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '出院'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260903-006',
    name: '肾功能安全窗口组',
    projectNo: 'CTMS-2026-001',
    status: '实时监听',
    createdAt: '2026-09-03 09:00',
    updatedAt: '2026-09-03 09:00',
    sourceType: '手动配置',
    sourceFile: null,
    inclusionText: '1. 成人患者\n2. eGFR >= 70',
    inclusionConditions: ['年龄 18~75 岁（成人）', 'eGFR >= 70'],
    exclusionText: '1. 无额外排除用药条件',
    exclusionConditions: ['eGFR < 70'],
    criteria: { ageMin: 18, ageMax: 75, icd10: 'C', diagnosis: '', labItem: 'eGFR', labOperator: '>=', labValue: 70, medication: '', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260902-007',
    name: '既往方案预筛组（停用）',
    projectNo: 'CTMS-2026-001',
    status: '已停用',
    createdAt: '2026-09-02 10:10',
    updatedAt: '2026-09-03 08:10',
    sourceType: '文件解析',
    sourceFile: { name: 'CT-101方案V1.0.pdf', size: 2162688, type: 'application/pdf' },
    inclusionText: '1. 年龄 18~70 岁\n2. ICD-10 C\n3. eGFR >= 60',
    inclusionConditions: ['年龄 18~70 岁', 'ICD-10 C 开头（恶性肿瘤）', 'eGFR >= 60'],
    exclusionText: '1. 使用免疫抑制剂',
    criteria: { ageMin: 18, ageMax: 70, icd10: 'C', diagnosis: '', labItem: 'eGFR', labOperator: '>=', labValue: 60, medication: '免疫抑制剂', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260901-004',
    name: '淋巴瘤标准预筛组',
    projectNo: 'CTMS-2026-004',
    status: '实时监听',
    createdAt: '2026-09-01 10:40',
    updatedAt: '2026-09-01 10:40',
    sourceType: '文件解析',
    sourceFile: { name: 'CT-201方案V1.2.pdf', size: 2314240, type: 'application/pdf' },
    inclusionText: '1. 年龄 18~80 岁\n2. ICD-10 C83\n3. HGB >= 80',
    inclusionConditions: ['年龄 18~80 岁', 'ICD-10 C83（淋巴瘤）', 'HGB >= 80 g/L'],
    exclusionText: '1. 既往 CAR-T 治疗',
    exclusionConditions: ['既往 CAR-T 治疗史'],
    criteria: { ageMin: 18, ageMax: 80, icd10: 'C83', diagnosis: '淋巴瘤', labItem: 'HGB', labOperator: '>=', labValue: 80, medication: 'CAR-T', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '检验检查'], scoreLow: 40, scoreHigh: 80 }
  },
  {
    id: 'CRG-20260901-003',
    name: '房颤抗凝预筛组',
    projectNo: 'CTMS-2026-003',
    status: '实时监听',
    createdAt: '2026-09-01 11:20',
    updatedAt: '2026-09-01 11:20',
    sourceType: '手动配置',
    sourceFile: null,
    inclusionText: '1. 年龄 45~85 岁\n2. ICD-10 I48\n3. PLT >= 100',
    inclusionConditions: ['年龄 45~85 岁', 'ICD-10 I48（房颤）', 'PLT >= 100 ×10⁹/L'],
    exclusionText: '1. 华法林用药史',
    exclusionConditions: ['华法林用药史'],
    criteria: { ageMin: 45, ageMax: 85, icd10: 'I48', diagnosis: '房颤', labItem: 'PLT', labOperator: '>=', labValue: 100, medication: '华法林', medicationRule: 'NOT', logicMode: 'AND', sources: ['住院', '门诊', '出院'], scoreLow: 40, scoreHigh: 80 }
  }
])

export const hisPatients = [
  {
    patientId: 'P260903001', name: '唐某', maskedName: '赵**', hospitalNo: 'ZY26090301', source: '住院', age: 58, sex: '男',
    diagnosis: '非小细胞肺癌', icd10: 'C34.90', labs: { eGFR: 82, ALT: 36, AST: 31, HGB: 126, PLT: 196 },
    imaging: '可测量病灶 ≥ 1 个（RECIST 1.1，2026-08-30 增强 CT）',
    medications: ['奥美拉唑', '氨氯地平'], latestReport: '2026-09-22 08:21',
    projectScores: { 'CTMS-2026-001': 96 }, matchReasons: ['年龄 58 岁符合 18-75 岁', 'ICD-10 C34.90 属于恶性肿瘤', 'eGFR 82 ≥ 50', '未发现免疫抑制剂用药史']
  },
  {
    patientId: 'P260903002', name: '薛某', maskedName: '钱**', hospitalNo: 'MZ26090316', source: '门诊', age: 66, sex: '女',
    diagnosis: '结直肠癌', icd10: 'C18.70', labs: { eGFR: 68, ALT: 42, AST: 35, HGB: 108, PLT: 166 },
    imaging: '可测量病灶 ≥ 1 个（RECIST 1.1，2026-08-28 增强 CT）',
    medications: ['卡培他滨', '奥沙利铂'], latestReport: '2026-09-22 08:06',
    projectScores: { 'CTMS-2026-001': 91 }, matchReasons: ['年龄符合', '恶性肿瘤诊断符合', 'eGFR 68 ≥ 50', '未发现排除用药']
  },
  {
    patientId: 'P260903003', name: '雷某', maskedName: '孙**', hospitalNo: 'ZY26090288', source: '住院', age: 71, sex: '男',
    diagnosis: '非瓣膜性房颤', icd10: 'I48.91', labs: { eGFR: 61, ALT: 29, AST: 28, HGB: 131, PLT: 145 },
    imaging: '未见可测量病灶（2026-08-25 影像评估）',
    medications: ['阿托伐他汀', '美托洛尔'], latestReport: '2026-09-22 07:45',
    projectScores: { 'CTMS-2026-003': 95 }, matchReasons: ['年龄 71 岁符合 45-85 岁', 'ICD-10 I48.91 匹配房颤', 'PLT 145 ≥ 100', '未发现华法林用药史']
  },
  {
    patientId: 'P260903004', name: '贺某', maskedName: '周**', hospitalNo: 'MZ26090172', source: '门诊', age: 54, sex: '女',
    diagnosis: '持续性房颤', icd10: 'I48.19', labs: { eGFR: 75, ALT: 26, AST: 25, HGB: 119, PLT: 132 },
    medications: ['华法林', '比索洛尔'], latestReport: '2026-09-22 09:12',
    projectScores: { 'CTMS-2026-003': 72 }, matchReasons: ['年龄符合', '房颤诊断符合', 'PLT 132 ≥ 100', '存在华法林用药史，需人工确认']
  },
  {
    patientId: 'P260903005', name: '倪某', maskedName: '吴**', hospitalNo: 'ZY26083135', source: '住院', age: 46, sex: '男',
    diagnosis: '弥漫大B细胞淋巴瘤', icd10: 'C83.39', labs: { eGFR: 88, ALT: 51, AST: 43, HGB: 98, PLT: 120 },
    medications: ['利妥昔单抗', '泼尼松'], latestReport: '2026-09-22 06:55',
    projectScores: { 'CTMS-2026-004': 93 }, matchReasons: ['年龄符合', 'C83.39 匹配淋巴瘤', 'HGB 98 ≥ 80', '未记录 CAR-T 治疗史']
  },
  {
    patientId: 'P260903006', name: '汤某', maskedName: '郑**', hospitalNo: 'MZ26090342', source: '门诊', age: 35, sex: '女',
    diagnosis: '健康体检', icd10: 'Z00.00', labs: { eGFR: 102, ALT: 21, AST: 20, HGB: 132, PLT: 228 },
    medications: ['维生素D'], latestReport: '2026-09-22 09:03',
    projectScores: { 'CTMS-2026-005': 97 }, matchReasons: ['年龄 35 岁符合', 'ALT 21 ≤ 80', '未发现免疫抑制剂用药史', '近期体检指标无明显异常']
  },
  {
    patientId: 'P260903007', name: '罗某', maskedName: '冯**', hospitalNo: 'TJ26090309', source: '体检', age: 29, sex: '女',
    diagnosis: '健康体检', icd10: 'Z00.00', labs: { eGFR: 110, ALT: 33, AST: 27, HGB: 128, PLT: 238 },
    medications: [], latestReport: '2026-09-22 08:54',
    projectScores: { 'CTMS-2026-005': 94 }, matchReasons: ['年龄符合', 'ALT 33 ≤ 80', '无免疫抑制剂用药史']
  },
  {
    patientId: 'P260903008', name: '毕某', maskedName: '陈**', hospitalNo: 'CY26090212', source: '出院', age: 63, sex: '男',
    diagnosis: '胃癌术后复发', icd10: 'C16.90', labs: { eGFR: 44, ALT: 38, AST: 39, HGB: 92, PLT: 151 },
    priorTumor: true, priorTumorNote: '2019 年结肠癌根治术后（已治愈，5 年内）',
    medications: ['替吉奥'], latestReport: '2026-09-21 15:12',
    projectScores: { 'CTMS-2026-001': 78 }, matchReasons: ['年龄符合', '胃癌诊断符合', 'eGFR 44 < 50，肾功能条件不满足']
  },
  {
    patientId: 'P260903009', name: '郝某', maskedName: '林**', hospitalNo: 'JY26090377', source: '检验检查', age: 52, sex: '女',
    diagnosis: '滤泡性淋巴瘤', icd10: 'C82.90', labs: { eGFR: 73, ALT: 48, AST: 41, HGB: 86, PLT: 104 },
    imaging: '可测量病灶 ≥ 1 个（RECIST 1.1，2026-08-26 增强 CT）',
    medications: ['苯达莫司汀'], latestReport: '2026-09-22 09:18',
    projectScores: { 'CTMS-2026-004': 84 }, matchReasons: ['年龄符合', '淋巴瘤诊断相关', 'HGB 86 ≥ 80', 'ICD-10 非 C83，建议 PI 复核病理类型']
  },
  {
    // 区间内、未命中项**均可人工确认 / 豁免** → 留在筛选工作台
    patientId: 'P260903010', name: '安某', maskedName: '何**', hospitalNo: 'ZY26090355', source: '住院', age: 62, sex: '女',
    diagnosis: '食管癌', icd10: 'C15.90', labs: { eGFR: 42, ALT: 30, AST: 27, HGB: 112, PLT: 178 },
    medications: ['免疫抑制剂（甲氨蝶呤）'], latestReport: '2026-09-22 07:30',
    projectScores: { 'CTMS-2026-001': 58 },
    matchReasons: ['年龄 62 岁符合 18-75 岁', 'ICD-10 C15.90 以 C 开头', 'eGFR 42 < 50，可经研究者评估豁免', '存在免疫抑制剂用药，需 PI 豁免']
  },
  {
    // 符合度不低，但**年龄属不可豁免硬性条件** → 自动排除
    patientId: 'P260903011', name: '常某', maskedName: '许**', hospitalNo: 'ZY26090267', source: '住院', age: 82, sex: '男',
    diagnosis: '胃癌', icd10: 'C16.90', labs: { eGFR: 76, ALT: 24, AST: 22, HGB: 121, PLT: 189 },
    imaging: '可测量病灶 ≥ 1 个（RECIST 1.1，2026-09-20 增强 CT）',
    medications: [], latestReport: '2026-09-22 08:40',
    projectScores: { 'CTMS-2026-001': 87 },
    matchReasons: ['ICD-10 C16.90 以 C 开头', 'eGFR 76 ≥ 50', '年龄 82 岁超出 18-75 岁，属不可豁免硬性条件']
  },
  {
    // 符合度 100%、无未命中且**无待确认项** → 自动推送至待审核
    patientId: 'P260903012', name: '傅某', maskedName: '邓**', hospitalNo: 'MZ26090418', source: '门诊', age: 55, sex: '女',
    diagnosis: '弥漫大B细胞淋巴瘤', icd10: 'C83.39', labs: { eGFR: 71, ALT: 33, AST: 29, HGB: 104, PLT: 152 },
    imaging: '可测量病灶 ≥ 1 个（RECIST 1.1，2026-09-19 增强 CT）',
    medications: ['利妥昔单抗'], latestReport: '2026-09-22 06:20',
    projectScores: { 'CTMS-2026-001': 87 },
    matchReasons: ['年龄 55 岁符合 18-75 岁', 'ICD-10 C83.39 以 C 开头', 'eGFR 71 ≥ 50', '未发现免疫抑制剂用药史']
  },
  {
    // 可豁免的肾功能 / 用药未命中 + 影像待确认 → 留工作台人工确认或豁免
    patientId: 'P260903013', name: '康某', maskedName: '罗**', hospitalNo: 'ZY26090391', source: '门诊', age: 66, sex: '男',
    diagnosis: '胰腺占位性病变', icd10: 'C25.90', labs: { eGFR: 47, ALT: 41, AST: 38, HGB: 118, PLT: 143 },
    medications: ['免疫抑制剂（他克莫司）'], latestReport: '2026-09-21 16:45',
    projectScores: { 'CTMS-2026-001': 76 },
    matchReasons: ['年龄 66 岁符合 18-75 岁', 'ICD-10 C25.90 以 C 开头', 'eGFR 47 < 50，可经研究者评估豁免', '存在免疫抑制剂用药，需 PI 豁免', '影像评估报告未出，需研究者确认']
  },
  {
    // 来源不符 + 可豁免用药 → 留工作台人工豁免
    patientId: 'P260903014', name: '伍某', maskedName: '韦**', hospitalNo: 'TJ26090406', source: '体检', age: 59, sex: '女',
    diagnosis: '直肠癌', icd10: 'C20.90', labs: { eGFR: 52, ALT: 26, AST: 23, HGB: 125, PLT: 201 },
    medications: ['免疫抑制剂（硫唑嘌呤）'], latestReport: '2026-09-22 09:25',
    projectScores: { 'CTMS-2026-001': 79 },
    matchReasons: ['年龄 59 岁符合 18-75 岁', 'ICD-10 C20.90 以 C 开头', 'eGFR 52 ≥ 50', '存在免疫抑制剂用药，需 PI 豁免']
  }
]

export const initialRecruitmentRows = [
  {
    candidateNo: 'REC-20260902-001', patientId: 'P260903001', maskedName: '赵**', hospitalNo: 'ZY26****301', source: '住院', age: 58, sex: '男',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101晚期实体瘤I期', criteriaGroupId: 'CRG-20260902-002', criteriaGroupName: '肺癌候选患者实时组', diagnosis: '非小细胞肺癌', icd10: 'C34.90', score: 96,
    matchSummary: '年龄、诊断、eGFR、用药史均满足', status: '待审核', reviewResult: '', reviewOpinion: '', reviewer: '', reviewedAt: '', addedAt: '2026-09-02 16:20', pi: '钱某', piSubmittedBy: '', piSubmittedAt: '', piSubmitRemark: '',
    matchReasons: ['年龄 58 岁符合 18-75 岁', 'ICD-10 C34.90 属于恶性肿瘤', 'eGFR 82 ≥ 50', '未发现免疫抑制剂用药史']
  },
  {
    candidateNo: 'REC-20260902-003', patientId: 'P260903002', maskedName: '钱**', hospitalNo: 'MZ26****316', source: '门诊', age: 66, sex: '女',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101晚期实体瘤I期', criteriaGroupId: 'CRG-20260902-002', criteriaGroupName: '肺癌候选患者实时组', diagnosis: '结直肠癌', icd10: 'C18.70', score: 91,
    matchSummary: '年龄、恶性肿瘤诊断及肾功能满足当前预筛条件', status: '审核通过', reviewResult: '审核通过', reviewOpinion: '患者基础指标满足当前条件组，建议提交 PI 进一步核对瘤种队列及完整入排标准。', reviewer: '招募审核员', reviewedAt: '2026-09-03 09:18', addedAt: '2026-09-03 09:05', pi: '钱某', piSubmittedBy: '', piSubmittedAt: '', piSubmitRemark: '',
    matchReasons: ['年龄符合', '恶性肿瘤诊断符合', 'eGFR 68 ≥ 50', '未发现排除用药']
  },
  {
    candidateNo: 'REC-20260903-004', patientId: 'P260903001', maskedName: '赵**', hospitalNo: 'ZY26****301', source: '住院', age: 58, sex: '男',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101晚期实体瘤I期', criteriaGroupId: 'CRG-20260903-004', criteriaGroupName: '肺癌高匹配实时组', diagnosis: '非小细胞肺癌', icd10: 'C34.90', score: 96,
    matchSummary: '肺癌诊断、年龄及肾功能均满足高匹配条件', status: '已提交PI', reviewResult: '审核通过', reviewOpinion: '患者匹配度高，关键结构化条件均符合，建议 PI 优先评估。', reviewer: '招募审核员', reviewedAt: '2026-09-03 09:26', addedAt: '2026-09-03 09:12', pi: '钱某', piSubmittedBy: '招募专员', piSubmittedAt: '2026-09-03 09:32', piSubmitRemark: '高匹配候选患者，建议优先核查既往治疗线数、病理结果和靶病灶情况。',
    matchReasons: ['年龄 58 岁符合 40-75 岁', 'ICD-10 C34.90 匹配肺癌', 'eGFR 82 ≥ 60', '未发现免疫抑制剂用药史']
  },
  {
    candidateNo: 'REC-20260903-005', patientId: 'P260903005', maskedName: '吴**', hospitalNo: 'ZY26****135', source: '住院', age: 46, sex: '男',
    projectNo: 'CTMS-2026-001', projectName: 'CT-101晚期实体瘤I期', criteriaGroupId: 'CRG-20260901-001', criteriaGroupName: '晚期实体瘤基础预筛组', diagnosis: '弥漫大B细胞淋巴瘤', icd10: 'C83.39', score: 88,
    matchSummary: '结构化条件命中，但瘤种适配性需人工复核', status: '审核驳回', reviewResult: '审核驳回', reviewOpinion: '虽满足基础结构化条件，但当前队列不纳入该瘤种，暂不提交 PI。', reviewer: '招募审核员', reviewedAt: '2026-09-03 09:40', addedAt: '2026-09-03 09:21', pi: '钱某', piSubmittedBy: '', piSubmittedAt: '', piSubmitRemark: '',
    matchReasons: ['年龄符合', 'ICD-10 以 C 开头', 'eGFR 88 ≥ 50', '未发现免疫抑制剂用药史']
  },
  {
    candidateNo: 'REC-20260902-002', patientId: 'P260903005', maskedName: '吴**', hospitalNo: 'ZY26****135', source: '住院', age: 46, sex: '男',
    projectNo: 'CTMS-2026-004', projectName: 'CT-201淋巴瘤多中心研究', criteriaGroupId: 'CRG-20260901-004', criteriaGroupName: '淋巴瘤标准预筛组', diagnosis: '弥漫大B细胞淋巴瘤', icd10: 'C83.39', score: 93,
    matchSummary: '诊断、HGB及治疗史满足初筛条件', status: '已提交PI', reviewResult: '审核通过', reviewOpinion: '患者诊断、血红蛋白及既往治疗史符合当前项目预筛条件，同意进入 PI 进一步评估。', reviewer: '招募审核员', reviewedAt: '2026-09-02 15:18', addedAt: '2026-09-02 15:06', pi: '韩某', piSubmittedBy: '招募专员', piSubmittedAt: '2026-09-02 15:26', piSubmitRemark: '候选患者基础条件匹配度高，已完成招募审核，请 PI 进一步评估完整入排标准及可入组性。',
    matchReasons: ['年龄符合', 'C83.39 匹配淋巴瘤', 'HGB 98 ≥ 80', '未记录 CAR-T 治疗史']
  }
]

export const labOptions = [
  { label: 'eGFR（mL/min/1.73㎡）', value: 'eGFR' },
  { label: 'ALT（U/L）', value: 'ALT' },
  { label: 'AST（U/L）', value: 'AST' },
  { label: 'HGB（g/L）', value: 'HGB' },
  { label: 'PLT（×10⁹/L）', value: 'PLT' }
]

export const sourceOptions = ['住院', '门诊', '出院', '检验检查', '体检']
