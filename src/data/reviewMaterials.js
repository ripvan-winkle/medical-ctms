/**
 * 审查类型配置（2026-10-27）
 *
 * ## 为什么审查类型不能只是个下拉标签
 * 「初始审查 / 修正案审查 / 年度跟踪审查 / 结题审查」这四件事的**材料、审查方式、
 * 批件有效期规则完全不同**。原来选了类型只是表格里多显示一个词，表单、材料、
 * 有效期逻辑都不变 ⇒ 等于没做。
 *
 * 这里把三件事挂到类型上：
 *  ① materials      —— 本类型必须递交的材料（驱动提交弹窗的清单）
 *  ② reviewMode     —— 会议审查 / 快速审查（决定排期与周期）
 *  ③ inheritValidTo —— 批件有效期是否**继承原批件**（修正案/年度跟踪不重新起算）
 *
 * ## 有效期为什么要继承
 * 修正案批件通常不单独给有效期，而是「在原批件有效期内继续有效」。
 * 如果让人自己填，很容易填成「批准日 +1 年」，把有效期**凭空延长**，属于合规问题。
 */

/** 伦理审查类型 */
export const ETHICS_REVIEW_TYPES = [
  {
    value: '初始审查',
    reviewMode: '会议审查',
    inheritValidTo: false,
    requireNewFiles: false,
    materials: ['伦理递交信', '临床试验方案', '知情同意书（ICF）', '研究者手册（IB）', '招募材料', '受试者赔偿与保险说明', '研究者资质与授权分工表', 'GCP 证书']
  },
  {
    value: '修正案审查',
    reviewMode: '快速审查',
    inheritValidTo: true,
    requireNewFiles: true,
    materials: ['修正案申请函', '修正案对照表', '修订版方案 / ICF（涉及页）']
  },
  {
    value: '年度跟踪审查',
    reviewMode: '快速审查',
    inheritValidTo: true,
    requireNewFiles: true,
    materials: ['年度 / 定期跟踪审查报告', '期间 SAE 汇总', '入组与脱落情况']
  },
  {
    value: '结题审查',
    reviewMode: '会议审查',
    inheritValidTo: false,
    requireNewFiles: true,
    materials: ['结题报告', 'SAE 结题汇总', '剩余药品 / 样本处置说明']
  },
  {
    value: '安全性审查',
    reviewMode: '快速审查',
    inheritValidTo: true,
    requireNewFiles: true,
    materials: ['SAE 报告', '安全性事件说明']
  }
]

export const ETHICS_REVIEW_TYPE_OPTIONS = ETHICS_REVIEW_TYPES.map(t => t.value)

export function ethicsTypeConfig(type) {
  return ETHICS_REVIEW_TYPES.find(t => t.value === type) || null
}

/** 机构审查类型（机构办侧事项） */
export const INSTITUTION_REVIEW_TYPES = [
  { value: '机构立项', materials: ['立项申请表', '临床试验方案', '研究者资质与授权分工表', 'GCP 证书', '保险凭证'] },
  { value: '研究者资质备案', materials: ['研究者简历', 'GCP 培训证书', '执业证书', '授权分工表'] },
  { value: 'GCP证书', materials: ['GCP 培训证书（在有效期内）'] },
  { value: '机构合同审查', materials: ['合同草案', '经费预算表', '保险凭证'] },
  { value: '机构结题审查', materials: ['结题报告', '经费决算', '剩余物资处置说明'] }
]

export function institutionTypeConfig(type) {
  return INSTITUTION_REVIEW_TYPES.find(t => t.value === type) || null
}
