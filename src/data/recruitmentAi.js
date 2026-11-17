/**
 * 智能招募 —— 规则能力数据与推理（Mock）
 *
 * 说明：
 *  - 所有 判定结论**由现有数据实时推导**（条件组 criteria × hisPatients），不是写死的假结果，
 *    条件组一改、判定随之变化，仅用于合成演示，不代表真实临床判断。
 *  - 三态判定：ok(命中/未触发) / no(未命中/触发排除) / na(待确认，需人工或补充检查)。
 *  - 该文件为**新增文件**，不改动 recruitmentManagement.js 的既有数据结构。
 */

import { reactive } from 'vue'
import { nowText } from '../utils/datetime.js'
import { standaloneProtos } from './recruitmentProtocol.js'

/* ---------------- 人工确认覆盖 ---------------- */

/**
 * 人工复核按患者、条件组和标准保存，必须附带来源。
 *
 * 规则判「待确认（na）」的条目（诊断分型待病理、影像报告待评估等）由研究者/CRC 人工确认，
 * 确认结果写在这里；aiVerdict 会据此覆盖判定并**重算结论** ——
 * 全部待确认项都确认后，患者结论即从「待确认」变为「符合 / 不符合」。
 */
const verdictOverrides = reactive({})

// Type-preserving snapshot: invalid numeric values and missing fields must not
// collapse into the same JSON representation and inherit another review.
function taggedSnapshot(value, seen = new Set()) {
  if (value === null) return ['null']
  if (typeof value === 'undefined') return ['undefined']
  if (typeof value === 'string' || typeof value === 'boolean') return [typeof value, value]
  if (typeof value === 'number') return ['number', Number.isNaN(value) ? 'NaN' : Object.is(value, -0) ? '-0' : String(value)]
  if (typeof value !== 'object' || seen.has(value)) throw new Error('unsupported review context')
  seen.add(value)
  try {
    if (Array.isArray(value)) return ['array', Array.from({ length: value.length }, (_, i) => Object.hasOwn(value, i) ? taggedSnapshot(value[i], seen) : ['hole'])]
    if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new Error('unsupported review context')
    return ['object', Object.keys(value).sort().map(key => [key, taggedSnapshot(value[key], seen)])]
  } finally { seen.delete(value) }
}

// A confirmation is usable only for the exact project/condition snapshot and,
// for standalone recruitment, the unique current protocol snapshot. Missing or
// ambiguous context fails closed; prior entries remain in memory for audit/reversion.
export function verdictReviewContext(group) {
  if (!group || typeof group !== 'object' || group.id == null || !String(group.id).trim() || !group.criteria || typeof group.criteria !== 'object' || Array.isArray(group.criteria)) return null
  const projectNo = typeof group.projectNo === 'string' ? group.projectNo.trim() : ''
  const protocolNo = typeof group.protocolNo === 'string' ? group.protocolNo.trim() : ''
  if (!projectNo && !protocolNo) return null
  // A project-level group must carry protocol identity and version/source
  // metadata. The generic project file list is not a verified association.
  if (projectNo) {
    const sourceName = typeof group.sourceFile?.name === 'string' ? group.sourceFile.name.trim() : ''
    const version = [group.protocolVersion, group.version, group.sourceFile?.version].some(v => typeof v === 'string' && v.trim())
    if ((!protocolNo && !sourceName) || (!version && !sourceName)) return null
  }
  let protocol = null
  if (!projectNo) {
    const matches = standaloneProtos.value.filter(p => p && p.protocolNo === protocolNo)
    if (matches.length !== 1) return null
    protocol = matches[0]
  }
  try { return JSON.stringify(taggedSnapshot({ group, protocol })) } catch { return null }
}
function verdictOverrideKey(group, rowText, evidence) {
  const context = verdictReviewContext(group)
  if (!context || typeof rowText !== 'string' || !rowText || typeof evidence !== 'string' || !evidence) return null
  return JSON.stringify([context, rowText, evidence])
}
export function setVerdictOverride(patientId, rowText, verdict, source, group, evidence) {
  const provenance = typeof source === 'string' ? source.trim() : ''
  const key = verdictOverrideKey(group, rowText, evidence)
  if (!patientId || !key || !['ok', 'no'].includes(verdict) || !provenance) return false
  if (!verdictOverrides[patientId]) verdictOverrides[patientId] = {}
  verdictOverrides[patientId][key] = { verdict, source: provenance }
  return true
}
export function clearVerdictOverride(patientId, rowText, group, evidence) {
  const key = verdictOverrideKey(group, rowText, evidence)
  if (key && verdictOverrides[patientId]) delete verdictOverrides[patientId][key]
}
export function clearVerdictOverrides(patientId) { delete verdictOverrides[patientId] }
export function verdictOverrideOf(patientId, rowText, group, evidence) {
  const key = verdictOverrideKey(group, rowText, evidence)
  return key ? (verdictOverrides[patientId] || {})[key] || null : null
}

/* ---------------- 入排标准豁免 ---------------- */

/**
 * 豁免记录：{ [patientId]: { [标准文案]: { reason, by, at } } }
 *
 * 语义：研究者（PI）基于专业判断，认定某条**不符合**的标准不再阻塞入组。
 * 约束：
 *   · 法规 / 方案硬性项不可豁免（年龄、知情同意、诊断类型等，见 row.waivable === false）
 *   · 必须填写理由，并记录豁免人与时间（写入审计留痕）
 *   · 豁免后该条不再计入「关键不符项」，结论可恢复正常
 */
const waivers = reactive({})

export function setWaiver(patientId, rowText, reason, by) {
  if (!waivers[patientId]) waivers[patientId] = {}
  waivers[patientId][rowText] = {
    reason,
    by,
    at: nowText()
  }
}

export function clearWaiver(patientId, rowText) {
  const m = waivers[patientId]
  if (m) delete m[rowText]
}

export function waiverOf(patientId, rowText) {
  return (waivers[patientId] || {})[rowText] || null
}

/* ---------------- 通用比较 ---------------- */
export function compareLab(actual, operator, expected) {
  const number = value => {
    if (typeof value === 'number') return value
    if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) return null
    return Number(value)
  }
  const a = number(actual), e = number(expected)
  if (a == null || e == null || !Number.isFinite(a) || !Number.isFinite(e)) return null
  if (operator === '>=') return a >= e
  if (operator === '>') return a > e
  if (operator === '<=') return a <= e
  if (operator === '<') return a < e
  if (operator === '!=') return a !== e
  if (operator === '=') return a === e
  return null
}

const OP_TEXT = { '>=': '≥', '<=': '≤', '>': '>', '<': '<', '=': '=', '!=': '≠' }

/* ---------------- 病历结构化（从患者数据抽取字段 + 置信度） ---------------- */
export function aiStructuredFields(patient) {
  if (!patient) return []
  const labs = patient.labs || {}
  const conf = (seed, base) => base + (String(seed).split('').reduce((s, c) => s + c.charCodeAt(0), 0) % 8)
  return [
    { k: '诊断', v: patient.diagnosis, conf: conf(patient.diagnosis, 92) },
    { k: 'ICD-10', v: patient.icd10, conf: conf(patient.icd10, 94) },
    { k: '年龄/性别', v: `${patient.age} 岁 / ${patient.sex}`, conf: 99 },
    { k: '数据来源', v: patient.source, conf: 99 },
    { k: 'eGFR', v: labs.eGFR != null ? String(labs.eGFR) : '—', conf: conf('egfr' + patient.patientId, 90) },
    { k: 'ALT', v: labs.ALT != null ? String(labs.ALT) : '—', conf: conf('alt' + patient.patientId, 88) },
    { k: 'HGB', v: labs.HGB != null ? String(labs.HGB) : '—', conf: conf('hgb' + patient.patientId, 89) },
    { k: 'PLT', v: labs.PLT != null ? String(labs.PLT) : '—', conf: conf('plt' + patient.patientId, 87) },
    { k: '用药史', v: (patient.medications || []).join('、') || (patient.medicationsRecorded === true ? '明确记录无用药' : '未记录，待复核'), conf: conf('med' + patient.patientId, 85) },
    { k: '病理分型', v: '待病理报告确认', conf: 62 },
    { k: '知情同意', v: '未记录，待核对', conf: 95 }
  ]
}

export function aiStructuredConfidence(fields) {
  if (!fields.length) return 0
  return Math.round(fields.reduce((s, f) => s + f.conf, 0) / fields.length)
}

/* ---------------- 逐条入排判定 ---------------- */
export function aiVerdict(patient, group) {
  const c = group?.criteria || {}
  const rows = []
  /**
   * @param blocking 是否阻塞入排结论。
   *   「知情同意」属于**筛选通过之后**的流程环节（见 CONCLUSION_META.pass.hint：
   *   「可进入知情同意与筛选流程」），筛选阶段必然未签署，
   *   若计入 pendingCount 会导致**任何患者都至少一项待确认 → 结论永远出不了「符合」**。
   *   因此保留该行供研究者知悉，但不阻塞结论。
   */
  /**
   * @param blocking  是否阻塞入排结论（如「知情同意」属筛选之后的流程环节，不阻塞）
   * @param waivable  是否允许豁免（法规 / 方案硬性项为 false，不提供豁免入口）
   */
  const add = (side, text, verdict, evidence, weight, blocking = true, waivable = true) =>
    rows.push({ side, text, verdict, evidence, weight, blocking, waivable })

  if (c.ageMin != null || c.ageMax != null) {
    const validNumber = value => (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()) && Number.isFinite(Number(value)))
    const age = validNumber(patient.age) ? Number(patient.age) : NaN
    const min = c.ageMin == null ? null : Number(c.ageMin), max = c.ageMax == null ? null : Number(c.ageMax)
    const validBound = v => v == null || validNumber(v)
    const valid = Number.isFinite(age) && validBound(c.ageMin) && validBound(c.ageMax) && (min == null || max == null || min <= max)
    const ok = valid && (min == null || age >= min) && (max == null || age <= max)
    add('inc', `年龄 ${c.ageMin ?? '-'}~${c.ageMax ?? '-'} 岁`, !valid ? 'na' : ok ? 'ok' : 'no', `合成人口学：${patient.age ?? '未记录'}${valid ? '' : '（数据或阈值待核对）'}`, 100, true, false)
  }
  if (c.icd10) {
    const ok = String(patient.icd10 || '').toLowerCase().startsWith(String(c.icd10).trim().toLowerCase())
    add('inc', `ICD-10 以 ${c.icd10} 开头`, !String(patient.icd10 || '').trim() ? 'na' : ok ? 'ok' : 'no', `诊断编码：${patient.icd10 || '未记录'}`, 100, true, false)
  }
  if (c.diagnosis) {
    const ok = String(patient.diagnosis || '').includes(String(c.diagnosis).trim())
    add('inc', `诊断包含「${c.diagnosis}」`, ok ? 'ok' : 'na', `主要诊断：${patient.diagnosis}（需病理报告确认分型）`, 90, true, false)
  }
  if (c.labItem) {
    const actual = patient.labs?.[c.labItem]
    const result = compareLab(actual, c.labOperator, c.labValue)
    add('inc', `${c.labItem} ${OP_TEXT[c.labOperator] || c.labOperator || '待核对'} ${c.labValue ?? '待核对'}`, result === null ? 'na' : result ? 'ok' : 'no',
      `合成检验记录：${c.labItem} = ${actual ?? '未记录'}${result === null ? '（检验值或比较阈值无效，待复核）' : ''}`, 85)
  }
  if (c.sources?.length) {
    const ok = c.sources.includes(patient.source)
    add('inc', `数据来源属于「${c.sources.join('/')}」`, !patient.source ? 'na' : ok ? 'ok' : 'no', `本次来源：${patient.source || '未记录'}`, 60)
  }
  if (c.medication) {
    const meds = Array.isArray(patient.medications) ? patient.medications : []
    const has = meds.some(m => typeof m === 'string' && m.toLowerCase().includes(String(c.medication).trim().toLowerCase()))
    // A partial or empty list does not establish an explicit negative.
    const known = has || (Array.isArray(patient.medications) && patient.medicationsRecorded === true && meds.every(m => typeof m === 'string' && !!m.trim()))
    const isExclude = c.medicationRule === 'NOT'
    const verdict = !known || !['NOT', 'INCLUDE'].includes(c.medicationRule) ? 'na' : (isExclude ? has : !has) ? 'no' : 'ok'
    add('exc', `${isExclude ? '不得存在' : '须存在'}「${c.medication}」用药`, verdict,
      `合成用药记录：${meds.join('、') || (patient.medicationsRecorded === true ? '明确记录无用药' : '未记录')} ${known ? '' : '（用药史不完整，待复核）'}`, 100)
  }
  // —— 以下三条原先写死为「待确认」，与患者数据无关，
  //    导致每位患者都至少一项待确认、结论永远出不了「符合」。改为数据驱动。

  // 可测量病灶：看影像评估结果；未出报告才算「待确认」
  const imaging = String(patient.imaging || '').trim()
  const negativeImaging = /(?:未见|无|不存在)可测量病灶/.test(imaging)
  const positiveImaging = !negativeImaging && !/(?:待|无法|不能|未能).{0,8}(?:评估|确认|测量)/.test(imaging) && /(?:存在可测量病灶|有可测量病灶|可测量病灶\s*(?:≥|>=|[1-9]))/.test(imaging)
  add('inc', '至少有一个可测量病灶（RECIST 1.1）', negativeImaging ? 'no' : positiveImaging ? 'ok' : 'na', `合成影像记录：${imaging || '未记录，待复核'}`, 75)

  const priorTumor = patient.priorTumor
  add('exc', '5 年内罹患其他恶性肿瘤（除外本研究瘤种）',
    priorTumor === true ? 'no' : priorTumor === false ? 'ok' : 'na',
    priorTumor === true ? `合成病史：${patient.priorTumorNote || '明确记载有既往恶性肿瘤史'}` : priorTumor === false ? '合成病史：明确记载无该病史' : '合成病史未记录，待复核', 70)

  // 知情同意：筛选通过后才签署，不阻塞入排结论
  add('inc', '能够并愿意签署知情同意书', 'na',
    '签署状态未核对；此示例不判定知情同意，须由研究团队另行核对', 80, false, false)

  // 应用人工确认：把「待确认」替换为人工判定结果（并标注来源，便于区分 规则判定与人工判定）
  rows.forEach(r => {
    const ov = verdictOverrideOf(patient?.patientId, r.text, group, r.evidence)
    if (r.verdict === 'na' && r.blocking !== false && ov?.source && ['ok', 'no'].includes(ov.verdict)) {
      r.originalEvidence = r.evidence
      r.verdict = ov.verdict
      r.confirmed = true
      const label = r.side === 'exc' ? (ov.verdict === 'ok' ? '未触发' : '触发') : (ov.verdict === 'ok' ? '命中' : '未命中')
      r.evidence = `${r.evidence} · 人工复核来源：${ov.source} · 确认${label}`
    }
  })

  // 应用豁免：已豁免的「未命中」不再阻塞入组
  const wv = waivers[patient?.patientId] || {}
  rows.forEach(r => {
    const w = wv[r.text]
    if (w) {
      r.waived = true
      r.waiverReason = w.reason
      r.waiverBy = w.by
      r.waiverAt = w.at
    }
  })

  const disq = rows.some(r => !r.waived && ((r.side === 'inc' && r.verdict === 'no') || (r.side === 'exc' && r.verdict === 'no')))
  // 阻塞性待确认（不含「知情同意」这类流程项）
  const pendingCount = rows.filter(r => r.verdict === 'na' && r.blocking !== false).length
  const totW = rows.reduce((s, r) => s + r.weight, 0) || 1
  const okW = rows.filter(r => r.verdict === 'ok').reduce((s, r) => s + r.weight, 0)
  return {
    conclusion: disq ? 'disq' : (pendingCount ? 'pending' : 'pass'),
    score: Math.round((okW / totW) * 100),
    rows,
    pendingCount,
    fails: rows.filter(r => r.verdict === 'no' && !r.waived)
  }
}

export function verdictText(row) {
  // 「后续环节」= 属于筛选之后的流程环节（如知情同意签署），规则本就不在此阶段判定，
  // 与真正需要人工确认的「待确认」区分开，避免用户找不到确认入口
  if (row.verdict === 'na' && row.blocking === false) return '后续环节'
  if (row.verdict === 'na') return '待确认'
  if (row.side === 'inc') return row.verdict === 'ok' ? '命中' : '未命中'
  return row.verdict === 'ok' ? '未触发' : '触发排除'
}
export function verdictTagType(row) {
  if (row.verdict === 'na' && row.blocking === false) return 'info'
  if (row.verdict === 'na') return 'warning'
  if (row.verdict === 'ok') return row.side === 'inc' ? 'success' : 'info'
  return 'danger'
}
export const CONCLUSION_META = {
  pass: { short: '未发现冲突', text: '示例规则未发现冲突', type: 'success', hint: '仅供演示，研究团队仍需核对方案与来源' },
  pending: { short: '待确认', text: '部分项目待复核', type: 'warning', hint: '资料或阈值不完整，请补充来源并由研究团队核对' },
  disq: { short: '存在冲突', text: '示例规则发现冲突', type: 'danger', hint: '请由研究团队核对依据，不作为临床结论' }
}

/* ---------------- 从方案文件解析 ---------------- */
export function aiExtractFromProtocol(projectNo, fileName = '') {
  const name = String(fileName || '')
  let preset = 'tumor'
  if (name.includes('房颤') || name.includes('抗凝')) preset = 'cardio'
  else if (name.includes('淋巴')) preset = 'lymphoma'
  else if (name.includes('疫苗')) preset = 'vaccine'

  const presets = {
    tumor: { disease: '晚期实体瘤', rules: [
      { side: 'inc', text: '年龄 ≥ 18 岁且 ≤ 75 岁，性别不限', field: '年龄', op: 'between', value: '18~75', source: '病历/人口学', hard: true, weight: 100, conf: 98 },
      { side: 'inc', text: '组织学或细胞学确诊为晚期实体瘤（ICD-10 以 C 开头）', field: 'ICD-10', op: 'startsWith', value: 'C', source: '病理报告/诊断', hard: true, weight: 100, conf: 96 },
      { side: 'inc', text: '肾功能良好：eGFR ≥ 50 mL/min/1.73㎡', field: 'eGFR', op: '>=', value: '50', source: '检验报告', hard: true, weight: 90, conf: 94 },
      { side: 'inc', text: '至少有一个可测量病灶（RECIST 1.1）', field: '影像评估', op: 'exists', value: '可测量病灶', source: '影像报告', hard: true, weight: 85, conf: 71 },
      { side: 'exc', text: '正在使用或近期使用免疫抑制剂', field: '用药记录', op: 'contains', value: '免疫抑制剂', source: '用药记录', hard: true, weight: 100, conf: 92 },
      { side: 'exc', text: '首次给药前 4 周内接受过重大手术', field: '手术史', op: 'within', value: '4 周', source: '病历文本', hard: true, weight: 95, conf: 68 }
    ] },
    cardio: { disease: '非瓣膜性房颤', rules: [
      { side: 'inc', text: '年龄 45~85 岁', field: '年龄', op: 'between', value: '45~85', source: '病历/人口学', hard: true, weight: 100, conf: 97 },
      { side: 'inc', text: '确诊非瓣膜性房颤（ICD-10 I48）', field: 'ICD-10', op: 'startsWith', value: 'I48', source: '诊断/心电报告', hard: true, weight: 100, conf: 93 },
      { side: 'inc', text: '血小板计数 PLT ≥ 100 ×10⁹/L', field: 'PLT', op: '>=', value: '100', source: '检验报告', hard: true, weight: 90, conf: 95 },
      { side: 'exc', text: '既往使用华法林等维生素 K 拮抗剂', field: '用药记录', op: 'contains', value: '华法林', source: '用药记录', hard: true, weight: 100, conf: 89 }
    ] },
    lymphoma: { disease: '复发难治淋巴瘤', rules: [
      { side: 'inc', text: '年龄 18~80 岁', field: '年龄', op: 'between', value: '18~80', source: '病历/人口学', hard: true, weight: 100, conf: 98 },
      { side: 'inc', text: '经病理确诊为淋巴瘤（ICD-10 C83 等）', field: 'ICD-10', op: 'startsWith', value: 'C83', source: '病理报告', hard: true, weight: 100, conf: 91 },
      { side: 'inc', text: '血红蛋白 HGB ≥ 80 g/L', field: 'HGB', op: '>=', value: '80', source: '检验报告', hard: true, weight: 85, conf: 94 },
      { side: 'exc', text: '既往接受过 CAR-T 治疗', field: '治疗史', op: 'contains', value: 'CAR-T', source: '病历文本', hard: true, weight: 95, conf: 76 }
    ] },
    vaccine: { disease: '疫苗免疫原性', rules: [
      { side: 'inc', text: '年龄 18~60 岁健康成人', field: '年龄', op: 'between', value: '18~60', source: '病历/人口学', hard: true, weight: 100, conf: 97 },
      { side: 'inc', text: '肝功能 ALT ≤ 80 U/L', field: 'ALT', op: '<=', value: '80', source: '检验报告', hard: true, weight: 90, conf: 95 },
      { side: 'exc', text: '使用免疫抑制剂或免疫调节剂', field: '用药记录', op: 'contains', value: '免疫抑制剂', source: '用药记录', hard: true, weight: 100, conf: 90 },
      { side: 'exc', text: '妊娠期或哺乳期女性', field: '妊娠状态', op: '=', value: '阳性', source: '检验报告', hard: true, weight: 100, conf: 66 }
    ] }
  }

  const picked = presets[preset]
  const rules = picked.rules.map((r, i) => ({ ...r, id: `${projectNo}-R${i + 1}` }))
  const confidence = Math.round(rules.reduce((s, r) => s + r.conf, 0) / rules.length)
  const manual = rules.filter(r => r.conf < 80).map(r => r.text)
  return {
    projectNo,
    fileName: fileName || '（未命名方案文件）',
    disease: picked.disease,
    rules,
    confidence,
    manual,
    summary: `共抽取 ${rules.length} 条标准（纳入 ${rules.filter(r => r.side === 'inc').length} 条 / 排除 ${rules.filter(r => r.side === 'exc').length} 条），其中 ${manual.length} 条置信度偏低需人工校对。`
  }
}

/* ---------------- 匹配引擎 ---------------- */
export const AI_PIPELINE = [
  { title: '样本数据', desc: '读取本地合成样本，不连接真实病历系统' },
  { title: '字段展示', desc: '展示合成样本字段，不调用模型抽取' },
  { title: '入排规则匹配', desc: '按条件组逐条判定，输出命中 / 未命中 / 待确认' },
  { title: '示例计分', desc: '按本地示例权重计算，仅供界面演示' },
  { title: '结论与理由', desc: '输出「符合 / 待确认 / 不符合」并附可解释理由，进入人工复核' }
]
export const AI_ENGINE_KPIS = [
  { label: '累计筛查病历', value: '18,642', unit: '例' },
  { label: '自动命中', value: '1,137', unit: '例' },
  { label: '人工采纳率', value: '78.4', unit: '%' },
  { label: '平均判定耗时', value: '未评估', unit: '' },
  { label: '模型准确率', value: '未评估', unit: '' },
  { label: '在监条件组', value: '6', unit: '个' }
]
export const AI_ENGINE_LOGS = [
  '14:22:07  [ingest ] 同步住院病历 P260903001（非小细胞肺癌）',
  '14:22:07  [extract] 结构化字段 11 项，综合置信度 94%',
  '14:22:08  [match  ] 命中条件组 CRG-20260902-002（肺癌候选患者实时组）',
  '14:22:08  [score  ] 综合符合度 96%，结论：待确认（2 项需人工）',
  '14:22:08  [audit  ] 写入审计日志 audit-20260918-142208-001'
]
export const AI_MODEL_INFO = { name: 'CTMS-Recruit-LLM', version: 'v2.4.1', updatedAt: '2026-09-15', scope: '实体瘤 / 心血管 / 血液 / 疫苗' }

/* ---------------- 数据概览（漏斗 / 中心成效） ---------------- */
export const AI_FUNNEL = [
  { name: '自动筛查', value: 18642, color: '#93b4f8' },
  { name: '潜在命中', value: 1137, color: '#6f9bf5' },
  { name: '人工采纳', value: 891, color: '#4a80ef' },
  { name: '已推荐', value: 642, color: '#2f6bed' },
  { name: '已入组', value: 486, color: '#0fb5a4' }
]
export const AI_SITE_STATS = [
  { name: '京**临床中心', screen: 3120, hit: 412, adopt: 326, enroll: 71, status: '招募中' },
  { name: '申**临床中心', screen: 2680, hit: 351, adopt: 272, enroll: 62, status: '招募中' },
  { name: '广州**一院', screen: 2140, hit: 268, adopt: 198, enroll: 48, status: '招募中' },
  { name: '蜀**临床中心', screen: 1960, hit: 221, adopt: 142, enroll: 25, status: '预警' },
  { name: '江**临床中心', screen: 1780, hit: 205, adopt: 164, enroll: 44, status: '招募中' },
  { name: '之**附属临床中心', screen: 1520, hit: 172, adopt: 131, enroll: 39, status: '招募中' }
]
export const AI_OVERVIEW_KPIS = [
  { label: '累计筛查', value: '18,642', unit: '例', delta: '▲ 12.4% 环比' },
  { label: '自动命中', value: '1,137', unit: '例', delta: '▲ 8.1% 环比' },
  { label: '人工采纳率', value: '78.4', unit: '%', delta: '▲ 2.6pt 环比' },
  { label: '平均判定耗时', value: '未评估', unit: '', delta: '无实测数据' },
  { label: '辅助入组', value: '486', unit: '例', delta: '▲ 19 例 本月' }
]
