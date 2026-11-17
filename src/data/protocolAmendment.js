/**
 * 方案变更（Protocol Amendment）—— 影响评估规则
 *
 * ## 法规口径
 * · 中国《药物临床试验质量管理规范》(2020)：方案修正须经伦理审查；涉及受试者权益/安全的，
 *   须重新获取知情同意。
 * · ICH E6(R2/R3)：实质性修正（substantial amendment）须伦理批准后方可实施；
 *   出现可能影响受试者继续参与的新信息时，应及时告知并重新知情。
 * · 21 CFR 312.30：方案修正须向监管提交（安全性相关 30 天内）。
 * · 2026 修订稿导向：**非实质性变更走简化审查、不需重签知情**，但机构应建立内部判定清单
 *   —— 本文件就是这份清单。
 *
 * ## 设计要点
 * 1. 先判**变更性质**（实质性 / 非实质性），再判**变更章节**，两者共同决定触发哪些待办；
 * 2. 每项待办都带 **责任角色 / 是否阻断 / 为什么触发 / 去哪个模块处理**；
 * 3. 「阻断」= 该项未完成前，新版本不得实施（伦理未批、培训未做、重知情未完成…）。
 */

export const CHANGE_TYPES = [
  { value: '实质性', label: '实质性变更', hint: '影响受试者安全/权益、数据可靠性或试验实施' },
  { value: '非实质性', label: '非实质性变更', hint: '排版、文字澄清、联系方式等，不改变风险获益' }
]

export const CHANGE_SECTIONS = [
  { key: 'objective', label: '研究目的 / 终点' },
  { key: 'eligibility', label: '入排标准' },
  { key: 'dose', label: '给药方案 / 剂量' },
  { key: 'visit', label: '访视计划 / 检查项' },
  { key: 'sample', label: '样本量 / 统计方法' },
  { key: 'icf', label: '知情同意书' },
  { key: 'ip', label: '试验药物 / 包装标签' },
  { key: 'site', label: '研究机构 / 研究者' },
  { key: 'risk', label: '风险获益描述' },
  { key: 'text', label: '文字 / 排版 / 联系方式' }
]

export const IMPACT_GROUPS = ['合规审批', '受试者', '数据与文件', '执行资源']

/**
 * 影响项规则
 * @param when.types        适用的变更性质
 * @param when.sections     适用章节（空 = 不限；不传 = 全章节通用）
 * @param when.needReconsent 仅当「影响已入组受试者」勾选时触发
 * @param blocking          未完成前新版本不得实施
 * @param jump              去哪个模块处理（view = 启动管理/工作区子页）
 */
export const IMPACT_RULES = [
  {
    key: 'ethics', name: '伦理审查（修正案）', group: '合规审批', owner: '伦理秘书 / PI', blocking: true,
    when: { types: ['实质性', '非实质性'] },
    jump: { label: '伦理审查', kind: 'startup', view: 'ethics-review' },
    why: '实质性变更须会议审查；非实质性变更走简化审查（2026 修订稿导向），但都必须批件后才可实施'
  },
  {
    key: 'institution', name: '机构审查 / 备案', group: '合规审批', owner: '机构办', blocking: true,
    when: { types: ['实质性'] },
    jump: { label: '机构审查', kind: 'startup', view: 'institution-review' },
    why: '机构对方案修正做形式审查并备案'
  },
  {
    key: 'regulatory', name: '监管备案 / 补充申请', group: '合规审批', owner: '注册 / PM', blocking: false,
    when: { types: ['实质性'] },
    why: '注册类试验须更新登记信息；涉及注册事项的走补充申请'
  },
  {
    key: 'icf', name: '知情同意书改版', group: '受试者', owner: 'PI / CRC', blocking: true,
    when: { types: ['实质性'], sections: ['icf', 'risk', 'dose', 'visit'] },
    jump: { label: '文档管理', kind: 'module', view: 'document' },
    why: '方案/风险变化须同步修订 ICF 并启用新版本'
  },
  {
    key: 'reconsent', name: '已入组受试者重新知情', group: '受试者', owner: 'PI / CRC', blocking: true,
    when: { types: ['实质性'], needReconsent: true },
    jump: { label: '试验参与者', kind: 'module', view: 'subject' },
    why: '新信息可能影响受试者继续参与 ⇒ 须重新获取知情同意（GCP / ICH E6）'
  },
  {
    key: 'screening', name: '筛选期受试者改用新版 ICF', group: '受试者', owner: 'CRC', blocking: true,
    when: { types: ['实质性'] },
    jump: { label: '试验参与者', kind: 'module', view: 'subject' },
    why: '筛选期受试者尚未入组，须按新版本重新知情'
  },
  {
    key: 'crf', name: 'CRF / EDC 变更', group: '数据与文件', owner: '数据管理员', blocking: false,
    when: { types: ['实质性'], sections: ['visit', 'objective', 'eligibility'] },
    why: '访视/终点/入排变化须同步修改 CRF 与 EDC 校验规则'
  },
  {
    key: 'sap', name: '统计分析计划（SAP）', group: '数据与文件', owner: '统计师', blocking: false,
    when: { types: ['实质性'], sections: ['sample', 'objective'] },
    why: '样本量/终点/统计方法变化须更新 SAP 并保留版本'
  },
  {
    key: 'register', name: '试验注册信息更新', group: '数据与文件', owner: '注册 / PM', blocking: false,
    when: { types: ['实质性'] },
    why: 'ChiCTR / 药物临床试验登记平台须同步更新'
  },
  {
    key: 'tmf', name: 'TMF / ISF 归档（新版本 + 批件）', group: '数据与文件', owner: '资料管理员', blocking: false,
    when: { types: ['实质性', '非实质性'] },
    jump: { label: '文档管理', kind: 'module', view: 'document' },
    why: '新旧版本、伦理批件、培训记录均须归档'
  },
  {
    key: 'monitor', name: '监查计划更新', group: '数据与文件', owner: 'CRA / PM', blocking: false,
    when: { types: ['实质性'] },
    why: '监查重点与频次随方案变化调整'
  },
  {
    key: 'contract', name: '合同 / 预算变更', group: '执行资源', owner: 'PM / 财务', blocking: false,
    when: { types: ['实质性'], sections: ['visit', 'sample', 'site'] },
    jump: { label: '合同与预算', kind: 'startup', view: 'contract-budget' },
    why: '新增访视/检查项或中心 ⇒ 费用与合同须同步变更'
  },
  {
    key: 'drug', name: '试验药物重新包装 / 标签', group: '执行资源', owner: '药品管理员', blocking: true,
    when: { types: ['实质性'], sections: ['dose', 'ip'] },
    jump: { label: '药品管理', kind: 'module', view: 'drug' },
    why: '剂量/用法变化 ⇒ 已发放药物须评估回收，新批次重新包装贴签'
  },
  {
    key: 'training', name: '研究者培训（新版本）', group: '执行资源', owner: 'PM / PI', blocking: true,
    when: { types: ['实质性'] },
    jump: { label: '研究团队', kind: 'startup', view: 'study-team' },
    why: '新版本实施前须完成研究者培训并留痕'
  },
  {
    key: 'insurance', name: '保险变更', group: '执行资源', owner: 'PM', blocking: false,
    when: { types: ['实质性'], sections: ['risk', 'sample'] },
    why: '风险或样本量变化须确认保险覆盖'
  },
  {
    key: 'deviation', name: '既往方案偏离评估', group: '执行资源', owner: 'CRA / PI', blocking: false,
    when: { types: ['实质性'] },
    jump: { label: '质控管理', kind: 'module', view: 'quality' },
    why: '变更前的偏离须评估是否需补充知情或上报'
  }
]

/**
 * 推导影响清单
 * @param type           实质性 / 非实质性
 * @param sections       变更章节 key 数组
 * @param needReconsent  是否影响已入组受试者
 */
export function deriveImpacts(type, sections = [], needReconsent = false) {
  if (!type) return []
  return IMPACT_RULES.filter(r => {
    const w = r.when || {}
    if (w.types && !w.types.includes(type)) return false
    if (w.needReconsent && !needReconsent) return false
    if (w.sections && w.sections.length) {
      // 章节为空 = 用户没细选，按「全章节」处理（宁多勿漏 ✓）
      if (sections.length && !sections.some(s => w.sections.includes(s))) return false
    }
    return true
  }).map(r => ({ ...r, status: '待办' }))
}

/** 影响清单统计 */
export function impactSummary(list = []) {
  const total = list.length
  const done = list.filter(i => i.status === '已完成').length
  const blocking = list.filter(i => i.blocking && i.status !== '已完成').length
  return { total, done, blocking, pct: total ? Math.round((done / total) * 100) : 0 }
}
