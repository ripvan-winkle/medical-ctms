export function validateDrugRecovery(batch, payload) {
  if (!batch || !payload || !payload.screenNo) return '请选择药品批次和筛选号'
  const drugQty = Number(payload.drugQty), emptyQty = Number(payload.emptyQty)
  if (!Number.isInteger(drugQty) || !Number.isInteger(emptyQty) || drugQty < 0 || emptyQty < 0) return '回收数量必须为非负整数'
  if (payload.exempt) return drugQty === 0 && emptyQty === 0 && payload.codes == null ? '' : '免回收不能同时登记回收数量'
  if (!drugQty && !emptyQty) return '请填写剩余药品或空包装数量'
  if (Array.isArray(batch.codes)) {
    if (drugQty === 0 && payload.codes != null && payload.codes.length) return '空包装回收不应包含药品编码'
    if (drugQty > 0) {
      if (!Array.isArray(payload.codes) || payload.codes.length !== drugQty || new Set(payload.codes).size !== drugQty) return '回收药品编码数量不正确或存在重复'
      for (const code of payload.codes) {
        const matches = batch.codes.filter(item => item.code === code)
        if (matches.length !== 1 || matches[0].status !== '已发放' || matches[0].dispensedTo !== payload.screenNo) return '回收编码不存在、不唯一或不属于该参与者的已发放药品'
      }
    }
  } else if (payload.codes != null) return '该批次不支持编码回收'
  return ''
}
