/**
 * 纳排标准维护（Mock）
 *
 * 设计：**两层模型**
 *   ① 标准原文（方案语言，面向医生）—— 可读、可追溯
 *   ② 结构化规则（字段 / 操作符 / 阈值 / 来源 / 硬性 / 权重）—— 供匹配引擎逐条判定
 *
 * 结合现有「纳排条件组」（initialCriteriaGroups）的分组：
 *   每个条件组的 criteria 字段被翻译成结构化规则行，条件组的自由文本条件作为补充行。
 */

/** 版本状态：草稿 → 已发布 → 已归档；只有「已发布」被引擎使用 */
export const CRITERIA_VERSIONS = [
  { v: 'v2.1', status: '草稿', date: '2026-09-17 15:20', by: '谢某（医学）', note: '新增 EGFR 19del 亚组入组要求；排除项补充「未控制的脑转移」' },
  { v: 'v2.0', status: '已发布', date: '2026-08-20 10:05', by: '谢某（医学）', note: '方案修订 A1 同步；调整 ECOG 与预期生存期要求' },
  { v: 'v1.0', status: '已归档', date: '2026-05-10 09:30', by: '沈某（PI）', note: '初始版本，依据方案 V1.0 录入' }
]

export const OP_OPTIONS = ['≥', '≤', '=', '≠', '>', '<', 'in', 'contains', 'exists', 'within', 'startsWith', 'between']

/**
 * 运算符中文标签。
 * 数学符号本身可读，保留原样；英文单词必须转中文，
 * 否则条件展示区（如「年龄 between 45~85」）和操作符下拉会直接露出英文。
 */
export const OP_LABELS = {
  'in': '属于',
  'contains': '包含',
  'exists': '存在（有值）',
  'within': '在范围内',
  'startsWith': '以…开头',
  'between': '介于'
}

/** 取运算符的展示文案，未登记的符号原样返回 */
export function opLabel(op) {
  return OP_LABELS[op] || op
}

/**
 * 数据源 → 可选结构化字段
 *
 * 「结构化字段」是引擎去数据源取值的键，**不能手输**：
 * 拼写不一致会让引擎取不到值（运行时才暴露），且与数据源对不上。
 * 这里为每个数据源维护字段字典，字段带 type 用于约束可用操作符。
 */
export const SOURCE_FIELDS = {
  '病历/人口学': [
    { name: '年龄', type: 'number', unit: '岁' },
    { name: '性别', type: 'enum' },
    { name: '出生日期', type: 'date' },
    { name: '身高', type: 'number', unit: 'cm' },
    { name: '体重', type: 'number', unit: 'kg' },
    { name: 'BMI', type: 'number' }
  ],
  '病历文本': [
    { name: '诊断', type: 'text' },
    { name: 'ICD-10', type: 'text' },
    { name: '既往肿瘤史', type: 'text' },
    { name: '既往病史', type: 'text' },
    { name: '知情同意', type: 'enum' },
    { name: '数据来源', type: 'enum' }
  ],
  '检验报告': [
    { name: 'eGFR', type: 'number', unit: 'mL/min/1.73m2' },
    { name: 'ALT', type: 'number', unit: 'U/L' },
    { name: 'AST', type: 'number', unit: 'U/L' },
    { name: 'HGB', type: 'number', unit: 'g/L' },
    { name: 'PLT', type: 'number', unit: '10^9/L' },
    { name: '肌酐', type: 'number', unit: 'umol/L' },
    { name: '总胆红素', type: 'number', unit: 'umol/L' },
    { name: '白细胞计数', type: 'number', unit: '10^9/L' },
    { name: '中性粒细胞绝对值', type: 'number', unit: '10^9/L' }
  ],
  '病理报告': [
    { name: '病理分型', type: 'text' },
    { name: '组织学类型', type: 'text' },
    { name: '分化程度', type: 'enum' },
    { name: '免疫组化', type: 'text' }
  ],
  '基因报告': [
    { name: '基因突变', type: 'text' },
    { name: '融合基因', type: 'text' },
    { name: 'PD-L1 表达', type: 'number', unit: '%' },
    { name: 'MSI 状态', type: 'enum' }
  ],
  '影像报告': [
    { name: '影像评估', type: 'text' },
    { name: '可测量病灶', type: 'enum' },
    { name: 'RECIST 评估', type: 'enum' },
    { name: '肿瘤负荷', type: 'text' }
  ],
  '用药记录': [
    { name: '用药记录', type: 'text' },
    { name: '既往治疗线数', type: 'number', unit: '线' },
    { name: '抗凝药', type: 'text' },
    { name: '皮质类固醇', type: 'text' }
  ],
  '手术史': [
    { name: '手术史', type: 'text' },
    { name: '手术日期', type: 'date' }
  ],
  '研究者判断': [
    { name: '研究者判断', type: 'text' },
    { name: 'ECOG 评分', type: 'number', unit: '分' }
  ],
  '手工录入': [
    { name: '手工录入', type: 'text' }
  ]
}

/** 字段类型 → 可用操作符（数值型不该出现 contains / startsWith） */
export const OPERATORS_BY_TYPE = {
  number: ['≥', '≤', '=', '≠', '>', '<', 'between'],
  text: ['=', '≠', 'contains', 'startsWith', 'exists'],
  date: ['≥', '≤', 'between', 'within'],
  enum: ['=', '≠', 'in', 'exists']
}

/** 标准原文关键词 → 推荐字段（用于「原文自动推荐」，人工可改） */
export const FIELD_KEYWORDS = [
  { keywords: ['年龄', '岁'], source: '病历/人口学', field: '年龄' },
  { keywords: ['性别'], source: '病历/人口学', field: '性别' },
  { keywords: ['egfr', '肾小球滤过率'], source: '检验报告', field: 'eGFR' },
  { keywords: ['alt', '谷丙'], source: '检验报告', field: 'ALT' },
  { keywords: ['ast', '谷草'], source: '检验报告', field: 'AST' },
  { keywords: ['hgb', '血红蛋白'], source: '检验报告', field: 'HGB' },
  { keywords: ['plt', '血小板'], source: '检验报告', field: 'PLT' },
  { keywords: ['肌酐'], source: '检验报告', field: '肌酐' },
  { keywords: ['胆红素'], source: '检验报告', field: '总胆红素' },
  { keywords: ['icd'], source: '病历文本', field: 'ICD-10' },
  { keywords: ['诊断'], source: '病历文本', field: '诊断' },
  { keywords: ['知情同意', 'icf'], source: '病历文本', field: '知情同意' },
  { keywords: ['可测量病灶', 'recist'], source: '影像报告', field: '可测量病灶' },
  { keywords: ['影像'], source: '影像报告', field: '影像评估' },
  { keywords: ['既往肿瘤', '恶性肿瘤'], source: '病历文本', field: '既往肿瘤史' },
  { keywords: ['用药', '治疗线'], source: '用药记录', field: '用药记录' },
  { keywords: ['抗凝'], source: '用药记录', field: '抗凝药' },
  { keywords: ['ecog', '体能状态'], source: '研究者判断', field: 'ECOG 评分' },
  { keywords: ['基因', '突变'], source: '基因报告', field: '基因突变' },
  { keywords: ['pd-l1'], source: '基因报告', field: 'PD-L1 表达' },
  { keywords: ['分型', '组织学'], source: '病理报告', field: '病理分型' }
]

/** 某数据源下的字段定义 */
export function fieldsOfSource(source) {
  return SOURCE_FIELDS[source] || []
}

/** 数据源 + 字段名 → 字段定义（不在字典中返回 null） */
export function fieldMeta(source, name) {
  return fieldsOfSource(source).find(f => f.name === name) || null
}

/** 字段类型对应的可用操作符 */
export function operatorsOf(source, field) {
  const meta = fieldMeta(source, field)
  return OPERATORS_BY_TYPE[(meta && meta.type) || 'text'] || OP_OPTIONS
}

/**
 * 由「标准原文」推荐结构化字段
 * 按关键词命中返回 { source, field, matched }；命中不到返回 null，由人工选择。
 */
export function suggestField(text) {
  const t = String(text || '').toLowerCase()
  if (!t) return null
  for (const item of FIELD_KEYWORDS) {
    const hit = item.keywords.find(k => t.includes(k))
    if (hit) return { source: item.source, field: item.field, matched: hit }
  }
  return null
}

export const SOURCE_OPTIONS = [
  '病历/人口学', '病历文本', '检验报告', '病理报告', '基因报告',
  '影像报告', '用药记录', '手术史', '研究者判断', '手工录入'
]

export const MODE_OPTIONS = ['规则', '模型', '人工确认']

/**
 * 由条件组的 criteria 生成结构化规则行。
 * 自由文本条件（inclusionConditions / exclusionConditions）中无法映射的，作为「人工确认」行保留。
 */
export function buildCriteriaRows(group) {
  const c = group?.criteria || {}
  const inc = []
  const exc = []

  if (c.ageMin != null || c.ageMax != null) {
    inc.push({ text: `年龄 ${c.ageMin ?? '-'}~${c.ageMax ?? '-'} 岁`, field: '年龄', op: 'between', value: `${c.ageMin ?? '-'}~${c.ageMax ?? '-'}`, source: '病历/人口学', hard: true, weight: 100, mode: '规则' })
  }
  if (c.icd10) {
    inc.push({ text: `ICD-10 以 ${c.icd10} 开头（恶性肿瘤）`, field: 'ICD-10', op: 'startsWith', value: c.icd10, source: '病理报告', hard: true, weight: 100, mode: '规则' })
  }
  if (c.diagnosis) {
    inc.push({ text: `诊断包含「${c.diagnosis}」`, field: '诊断', op: 'contains', value: c.diagnosis, source: '病理报告', hard: true, weight: 90, mode: '规则' })
  }
  if (c.labItem && c.labValue != null) {
    const op = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=', '!=': '≠' }[c.labOperator] || c.labOperator
    inc.push({ text: `${c.labItem} ${op} ${c.labValue}`, field: c.labItem, op, value: String(c.labValue), source: '检验报告', hard: true, weight: 85, mode: '规则' })
  }
  if (c.sources?.length) {
    inc.push({ text: `数据来源属于「${c.sources.join('/')}」`, field: '数据来源', op: 'in', value: c.sources.join(','), source: '手工录入', hard: false, weight: 60, mode: '规则' })
  }
  if (c.medication) {
    exc.push({ text: `${c.medicationRule === 'NOT' ? '不得存在' : '须存在'}「${c.medication}」用药`, field: '用药记录', op: 'contains', value: c.medication, source: '用药记录', hard: true, weight: 100, mode: '规则' })
  }

  // 机器判不了、必须人工的通用项（与匹配引擎口径一致）
  inc.push({ text: '至少有一个可测量病灶（RECIST 1.1）', field: '影像评估', op: 'exists', value: '可测量病灶', source: '影像报告', hard: true, weight: 75, mode: '模型' })
  inc.push({ text: '能够并愿意签署知情同意书', field: '知情同意', op: 'exists', value: '已签署', source: '手工录入', hard: true, weight: 80, mode: '人工确认' })
  exc.push({ text: '5 年内罹患其他恶性肿瘤（已治愈的皮肤基底细胞癌等除外）', field: '既往肿瘤史', op: 'within', value: '5 年', source: '病历文本', hard: true, weight: 70, mode: '人工确认' })

  // 条件组里人工写的自由文本条件（未被上面覆盖的）保留为可维护条目
  const covered = inc.concat(exc).map(r => r.text)
  const freeInc = (group?.inclusionConditions || []).filter(t => !covered.some(x => x.includes(t.slice(0, 6))))
  const freeExc = (group?.exclusionConditions || []).filter(t => !covered.some(x => x.includes(t.slice(0, 6))))
  freeInc.forEach(t => inc.push({ text: t, field: '待映射', op: 'exists', value: '—', source: '方案原文', hard: false, weight: 50, mode: '人工确认' }))
  freeExc.forEach(t => exc.push({ text: t, field: '待映射', op: 'exists', value: '—', source: '方案原文', hard: false, weight: 50, mode: '人工确认' }))

  return { inc, exc }
}

/** 方案文件（方案信息页用） */
export const PROTOCOL_FILES = [
  { id: 'F1', name: 'CT-101 临床试验方案 V2.0（修订 A1）.pdf', type: '方案正文', size: '2.4 MB', version: 'V2.0', uploadedAt: '2026-08-20', uploadedBy: '谢某（医学）', pages: 86, status: '现行' },
  { id: 'F2', name: 'CT-101 知情同意书（ICF）V2.0.docx', type: '知情同意书', size: '486 KB', version: 'V2.0', uploadedAt: '2026-08-20', uploadedBy: '谢某（医学）', pages: 12, status: '现行' },
  { id: 'F3', name: 'CT-101 研究者手册（IB）第 5 版.pdf', type: '研究者手册', size: '8.1 MB', version: 'IB v5', uploadedAt: '2026-07-15', uploadedBy: '沈某（PI）', pages: 214, status: '现行' },
  { id: 'F4', name: 'CT-101 纳排标准速查表.docx', type: '纳排标准', size: '92 KB', version: 'V2.0', uploadedAt: '2026-08-21', uploadedBy: '谢某（医学）', pages: 3, status: '现行' },
  { id: 'F5', name: 'CT-101 临床试验方案 V1.0.pdf', type: '方案正文', size: '2.1 MB', version: 'V1.0', uploadedAt: '2026-05-10', uploadedBy: '沈某（PI）', pages: 78, status: '已作废' }
]
