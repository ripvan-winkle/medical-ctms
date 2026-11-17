/**
 * 试验分组与随机化设计
 *
 * 归属：启动管理 → 方案与研究设计（分组设计属于方案的一部分）
 *
 * 用途：
 *   ① 定义本试验的**组别**（组名 / 类型 / 计划例数 / 随机比例）
 *   ② 定义**随机化与盲态**（随机化方式 / 盲态类型 / 揭盲规则）
 *   ③ 试验参与者表单的「分组」从这里取值（下拉，不再手填）
 *   ④ 盲态保护（`isBlindedProject`）改由本配置判定，
 *      不再依赖项目名称里有没有「双盲」二字
 *
 * 说明：真实系统里这些字段来自方案的「试验设计」章节，
 * 本文件是原型期的等价配置。
 */

/** 组别类型 */
import { reactive } from 'vue'

export const ARM_TYPES = ['试验组', '对照组', '安慰剂组', '剂量组', '疫苗组']

/** 盲态类型 */
export const BLINDING_TYPES = ['开放', '单盲', '双盲', '三盲']

/** 随机化方式 */
export const RANDOMIZATION_TYPES = [
  '非随机（单臂/剂量爬坡）',
  '中央随机（区组随机）',
  '中央随机（分层区组随机）',
  '简单随机',
  '动态随机（最小化法）'
]

/**
 * 按项目的分组与随机化设计
 * arms[].ratio 为随机比例的分子（如 2:1 则试验组 ratio=2、对照组 ratio=1）
 */
export const groupDesigns = {
  'CTMS-2026-001': {
    projectNo: 'CTMS-2026-001',
    designType: '单臂剂量爬坡',
    arms: [
      { name: 'CT-101 50mg', type: '剂量组', planned: 6, ratio: 1, note: '起始剂量组' },
      { name: 'CT-101 100mg', type: '剂量组', planned: 12, ratio: 1, note: '' },
      { name: 'CT-101 150mg', type: '剂量组', planned: 12, ratio: 1, note: '' }
    ],
    randomization: '非随机（单臂/剂量爬坡）',
    blinding: '开放',
    unblinding: '不适用',
    updatedAt: '2026-06-16',
    note: 'Ⅰ 期剂量爬坡，采用 3+3 设计，开放标签'
  },
  'CTMS-2026-002': {
    projectNo: 'CTMS-2026-002',
    designType: '随机双盲对照',
    arms: [
      { name: '试验组（ABX-102 联合标准治疗）', type: '试验组', planned: 140, ratio: 2, note: '' },
      { name: '对照组（安慰剂联合标准治疗）', type: '对照组', planned: 70, ratio: 1, note: '' }
    ],
    randomization: '中央随机（分层区组随机）',
    blinding: '双盲',
    unblinding: '仅在发生 SAE 需紧急揭盲、或数据库锁库后按流程揭盲',
    updatedAt: '2026-05-26',
    note: '按中心与基线分层，区组长度 6，2:1 随机'
  },
  'CTMS-2026-003': {
    projectNo: 'CTMS-2026-003',
    designType: '随机双盲对照',
    arms: [
      { name: '试验组（新型抗凝药）', type: '试验组', planned: 120, ratio: 1, note: '' },
      { name: '对照组（华法林）', type: '对照组', planned: 120, ratio: 1, note: '' }
    ],
    randomization: '中央随机（区组随机）',
    blinding: '双盲',
    unblinding: '仅紧急揭盲',
    updatedAt: '2026-05-08',
    note: '1:1 随机，区组长度 4'
  },
  'CTMS-2026-004': {
    projectNo: 'CTMS-2026-004',
    designType: '随机开放对照',
    arms: [
      { name: '试验组（CT-201）', type: '试验组', planned: 90, ratio: 1, note: '' },
      { name: '对照组（研究者选择方案）', type: '对照组', planned: 90, ratio: 1, note: '' }
    ],
    randomization: '中央随机（分层区组随机）',
    blinding: '开放',
    unblinding: '不适用',
    updatedAt: '2026-04-10',
    note: '开放标签，按病理分型分层'
  },
  'CTMS-2026-005': {
    projectNo: 'CTMS-2026-005',
    designType: '随机双盲安慰剂对照',
    arms: [
      { name: '疫苗组（V21）', type: '疫苗组', planned: 200, ratio: 2, note: '' },
      { name: '安慰剂组', type: '安慰剂组', planned: 100, ratio: 1, note: '' }
    ],
    randomization: '中央随机（区组随机）',
    blinding: '双盲',
    unblinding: '仅紧急揭盲；揭盲由独立数据监查委员会执行',
    updatedAt: '2026-04-16',
    note: '2:1 随机，疫苗与安慰剂外观一致'
  }
}

/**
 * 响应式 store —— 让「方案与研究设计」里的编辑能同步到
 * 试验参与者表单的下拉与盲态判定，无需刷新
 */
export const groupDesignStore = reactive({ ...groupDesigns })

/** 取某项目的分组设计（无配置返回 null） */
export function groupDesignOf(projectNo) {
  return groupDesignStore[projectNo] || null
}

/** 取某项目的组名列表（供试验参与者表单下拉） */
export function armsOf(projectNo) {
  const d = groupDesignStore[projectNo]
  return d ? d.arms.map(a => a.name) : []
}

/**
 * 是否盲法（**按配置判定**）
 * 原实现靠项目名称文本匹配（`/双盲|单盲|盲法/`），作者已注明应改为配置字段。
 * 现在优先读本配置；未配置的项目回退到名称匹配，保持向后兼容。
 */
export function isBlindedByDesign(projectNo, projectText = '') {
  const d = groupDesignStore[projectNo]
  if (d) return d.blinding && d.blinding !== '开放'
  return /双盲|单盲|盲法/.test(String(projectText || ''))
}

/** 盲态类型文案（按配置） */
export function blindingTypeOfDesign(projectNo, projectText = '') {
  const d = groupDesignStore[projectNo]
  if (d) return d.blinding === '开放' ? '' : (d.blinding || '')
  const t = String(projectText || '')
  if (/双盲/.test(t)) return '双盲'
  if (/单盲/.test(t)) return '单盲'
  if (/盲法/.test(t)) return '盲法'
  return ''
}

/** 组别汇总：总计划例数 / 随机比例文案 */
export function armSummary(projectNo) {
  const d = groupDesignStore[projectNo]
  if (!d) return { total: 0, ratioText: '' }
  const total = d.arms.reduce((s, a) => s + (Number(a.planned) || 0), 0)
  const rs = d.arms.map(a => Number(a.ratio) || 1)
  const g = rs.reduce((a, b) => (b ? gcd(a, b) : a), rs[0] || 1)
  return { total, ratioText: rs.map(r => r / g).join(' : ') }
}

function gcd(a, b) { return b ? gcd(b, a % b) : a }

/** 保存分组设计（原型内存态） */
export function saveGroupDesign(projectNo, design) {
  groupDesignStore[projectNo] = {
    ...design,
    projectNo,
    updatedAt: new Date().toISOString().slice(0, 10)
  }
}
