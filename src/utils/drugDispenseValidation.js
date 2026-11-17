export function validateStockRemoval(batch, payload) {
  if (!batch || !payload) return '药品批次不存在'
  const qty = Number(payload.qty)
  if (!Number.isInteger(qty) || qty <= 0 || qty > Number(batch.availableQty || 0)) return '操作数量超出可用库存'
  if (Array.isArray(batch.codes)) {
    if (!Array.isArray(payload.codes) || payload.codes.length !== qty || new Set(payload.codes).size !== qty) return '药品编码数量不正确或存在重复'
    for (const code of payload.codes) {
      const matches = batch.codes.filter(item => item.code === code)
      if (matches.length !== 1 || matches[0].status !== '在库') return '药品编码不存在、不唯一或已不在库'
    }
  } else if (payload.codes != null) return '该批次不支持编码发放'
  return ''
}

export function validateDrugDispense(batch, payload) {
  if (!payload?.screenNo || !payload?.visit) return '请填写筛选号与访视'
  return validateStockRemoval(batch, payload)
}
