/**
 * 脱敏工具
 *
 * 患者编号（P260903001）、就诊号（ZY26090301）这类含**日期 + 序号**的标识，
 * 明文展示等于泄露患者身份线索（可反推就诊时间与序号），统一按
 * 「前 4 位 + **** + 后 3 位」脱敏，如 P260****001。
 *
 * 注意：
 *   · 只用于**展示与审计留痕**；数据本身保留原值（内部按它做唯一标识 / 列表 key / 选中态）。
 *   · 长度 ≤ 6 的原样返回（打码后已无信息量，反而不可读）。
 */

/** 编号脱敏：P260903001 → P260****001 */
export function maskNo(no = '') {
  const t = String(no || '')
  return t.length <= 6 ? t : `${t.slice(0, 4)}****${t.slice(-3)}`
}

/** 姓名脱敏：张三 → 张*；欧阳明 → 欧**（保留首字，其余打星） */
export function maskName(name = '') {
  const t = String(name || '').trim()
  if (!t) return ''
  if (t.length === 1) return t
  return t.slice(0, 1) + '*'.repeat(t.length - 1)
}

/** 手机号脱敏：13812345678 → 138****5678 */
export function maskPhone(phone = '') {
  const t = String(phone || '')
  return t.length < 7 ? t : `${t.slice(0, 3)}****${t.slice(-4)}`
}
