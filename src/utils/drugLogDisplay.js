export function drugLogRemark(log = {}) {
  const remark = String(log.remark ?? '')
  const codes = Array.isArray(log.codes) ? log.codes : []
  if (!codes.length) return remark
  const suffix = ` · 编码 ${codes.join('、')}`
  return remark.endsWith(suffix) ? remark.slice(0, -suffix.length) : remark
}

export function drugDispenseRemark(payload, codes = []) {
  const details = [payload.screenNo, payload.visit || '—']
  if (payload.prescriptionNo) details.push(payload.prescriptionNo)
  if (String(payload.remark || '').trim()) details.push(`备注：${String(payload.remark).trim()}`)
  return details.join(' / ') + (codes.length ? ` · 编码 ${codes.join('、')}` : '')
}

export function drugRecoveryRemark(payload, codes = []) {
  const detail = payload.exempt ? '按方案免回收' : `剩余药品 ${payload.drugQty || 0} + 空包装 ${payload.emptyQty || 0}`
  const note = String(payload.remark || '').trim()
  return `${payload.screenNo} / ${detail}${note ? ` / 备注：${note}` : ''}${codes.length ? ` · 编码 ${codes.join('、')}` : ''}`
}
