/**
 * 经费预算科目与税费
 *
 * 依据《GCP 运行指南》第二章（七）临床试验合同 2. 经费标准与报价：
 *
 *   F 经费合计（不含税）= 研究者经费 + 机构管理费
 *   E 总经费（含税）    = 研究者经费 + 机构管理费 + 税费
 *
 *   增值税  税率 3%   公式：（E×3%）/（100%+3%）    简化：E×3/103
 *   附加税  税率 12%  公式：增值税×12%              简化：E×9/2575
 *           （含教育费附加费 / 地方教育附加费 / 其他城市维护建设费）
 *
 *   E-（E×3%）/（100%+3%）-〔（E×3%）/（100%+3%）〕×12% = F
 *   简化：E = F × 2575/2491
 *
 * ⚠️ 合同中必须插入医院《经费预算表》，**不允许增加、删除、修改预算科目名称**。
 */

/** 研究者经费预算科目（8 项） */
export const RESEARCHER_SUBJECTS = [
  { key: 'compensation', name: '试验参与者补偿金及补助', standard: '无标准', note: '' },
  { key: 'diagnosis', name: '辅助诊疗费', standard: '研究者提供报价', note: '包括各种检查、检验等费用' },
  { key: 'labor', name: '劳务费 / 专家咨询费', standard: '无标准', note: '根据实际情况，与研究者协商' },
  { key: 'equipment', name: '设备购置费', standard: '无标准', note: '' },
  { key: 'reagent', name: '试剂费 / 材料费', standard: '无标准', note: '' },
  { key: 'travel', name: '差旅费 / 培训费', standard: '无标准', note: '' },
  { key: 'meeting', name: '会议费', standard: '无标准', note: '' },
  { key: 'other', name: '其他费用', standard: '无标准', note: '无法归类的其他费用，与研究者协商' }
]

/** 机构管理费预算科目（7 项） */
export const INSTITUTION_SUBJECTS = [
  { key: 'archive', name: '资料保存费', standard: '500 元/单元/年', note: '1 单元=50 厘米厚度（以资料厚度计算），不足 50 厘米者按 50 厘米计算' },
  { key: 'remote', name: '远程监查费', standard: '暂无', note: '' },
  { key: 'prepare', name: '筹备费', standard: '暂无或根据实际情况填写（如有）', note: '' },
  { key: 'crcService', name: '项目协作及服务费', standard: 'CRC 服务费，以实际情况收费（如适用）', note: '' },
  { key: 'manage', name: '项目管理费', standard: '研究者经费总和的 15%', note: '除试验参与者补助外' },
  { key: 'crcManage', name: 'CRC 管理费', standard: 'CRC 服务费的 15%', note: '' },
  { key: 'pharmacy', name: '药事管理费', standard: '由 GCP 中心药房报价', note: '' }
]

/** 税率常量（按规范公式的精确分数，避免浮点误差） */
export const TAX_RATE = {
  vat: 3 / 100,          // 增值税 3%
  surcharge: 12 / 100,   // 附加税 12%
  /** E = F × 2575/2491 */
  E_OVER_F: 2575 / 2491
}

/** 四舍五入到分 */
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100 }

/**
 * 由「不含税经费 F」推算含税总经费 E 及税费
 * @param f 经费合计（不含税）= 研究者经费 + 机构管理费
 */
export function calcFromNet(f) {
  const F = Number(f) || 0
  const E = round2(F * TAX_RATE.E_OVER_F)
  const vat = round2(E * 3 / 103)              // 增值税
  const surcharge = round2(E * 9 / 2575)       // 附加税 = 增值税 × 12%
  return { F: round2(F), E, vat, surcharge, tax: round2(vat + surcharge), check: round2(E - vat - surcharge) }
}

/**
 * 由「含税总经费 E」反推不含税经费 F 及税费
 * @param e 总经费（含税）
 */
export function calcFromGross(e) {
  const E = Number(e) || 0
  const vat = round2(E * 3 / 103)
  const surcharge = round2(E * 9 / 2575)
  const F = round2(E - vat - surcharge)
  return { E: round2(E), vat, surcharge, tax: round2(vat + surcharge), F }
}

/**
 * 由「研究者经费 + 机构管理费」推算全表
 * @param researcher 研究者经费合计
 * @param institution 机构管理费合计
 */
export function calcBudget(researcher, institution) {
  const F = (Number(researcher) || 0) + (Number(institution) || 0)
  return { researcher: round2(researcher), institution: round2(institution), ...calcFromNet(F) }
}

/** 项目管理费参考值：研究者经费（除试验参与者补助）总和的 15% */
export function suggestManageFee(researcher, compensation = 0) {
  const base = (Number(researcher) || 0) - (Number(compensation) || 0)
  return round2(Math.max(base, 0) * 0.15)
}

/** CRC 管理费参考值：CRC 服务费的 15% */
export function suggestCrcManageFee(crcService = 0) {
  return round2((Number(crcService) || 0) * 0.15)
}

/** 金额格式化 */
export function money(v) {
  const n = Number(v) || 0
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
