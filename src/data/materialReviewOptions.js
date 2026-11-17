// 材料评审表单的下拉选项（jack 2026-10-20）
//
// 口径：**选项从既有档案数据里汇总** ✗ 不另造一份 ✗
//   · 申办方 ← 公司档案里的「申办方」+ 历史材料评审里出现过的申办方
//   · 拟任 PI ← 研究中心档案的 PI + 研究团队里的 PI + 历史材料评审里的 PI
//   · 专业科室 ← 标准临床科室表（受控词表 ✓）+ 历史材料评审里出现过的科室
// 这样下拉里的值天然与系统里已有的数据一致，不会出现「A 组 / 试验组」那种同义异写。

import { companyRows } from './platformManagement.js'
import { centerRows } from './centerManagement.js'
import { teamRows } from './studyTeam.js'
import { intentionRows } from './projectManagement.js'

/** 去重 + 去空 + 排序（保持稳定顺序 ✓） */
function uniq(list) {
  return [...new Set(list.map(v => String(v || '').trim()).filter(Boolean))]
}

/** 申办方（公司档案里 type=申办方 的 + 历史评审里出现过的） */
export const sponsorOptions = uniq([
  ...companyRows.filter(c => c.type === '申办方').map(c => c.name),
  ...intentionRows.map(r => r.sponsor)
]).sort((a, b) => a.localeCompare(b, 'zh-CN'))

/** 拟任 PI（研究中心档案 PI + 研究团队 PI + 历史评审 PI） */
export const piOptions = uniq([
  ...centerRows.map(c => c.pi),
  ...teamRows.filter(t => t.role === 'PI').map(t => t.name),
  ...intentionRows.map(r => r.pi)
]).sort((a, b) => a.localeCompare(b, 'zh-CN'))

/** 标准临床科室（受控词表 ✓ —— 只有这里允许新增科室，其他都靠这张表） */
export const DEPARTMENT_OPTIONS = [
  '肿瘤科', '血液科', '内分泌科', '心血管内科', '呼吸内科', '消化内科',
  '神经内科', '肾内科', '风湿免疫科', '感染科', '老年病科', '全科医学科',
  '普通外科', '骨科', '泌尿外科', '神经外科', '心胸外科', '肝胆外科',
  '妇产科', '儿科', '眼科', '耳鼻咽喉科', '皮肤科', '精神科',
  '麻醉科', '急诊科', '重症医学科 (ICU)', '康复医学科', '疼痛科', '医学影像科'
]

/** 专业科室 = 标准科室 + 历史评审里出现过的（历史值可能不在表里 ✓ 不丢 ✗） */
export const departmentOptions = uniq([
  ...DEPARTMENT_OPTIONS,
  ...intentionRows.map(r => r.department)
])

/** 当前值不在选项里时补进去（编辑历史数据时不至于显示空白 ✓） */
export function withCurrent(options, current) {
  const v = String(current || '').trim()
  if (!v) return options
  return options.includes(v) ? options : [v, ...options]
}
