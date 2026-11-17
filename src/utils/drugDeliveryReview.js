import { expandCodeRange } from '../data/drugManagement.js'

export function validateDrugDeliveryIdentity(delivery, deliveries, projectScope, allowed) {
  if (!allowed || !delivery || delivery.status !== '待审核' || deliveries.filter(row => row.id === delivery.id).length !== 1 || !deliveries.includes(delivery)) return '递送单状态或权限已变化，请刷新后重试'
  if (!delivery.projectNo || (projectScope !== null && delivery.projectNo !== projectScope)) return '递送单不属于当前项目范围'
  return ''
}

export function validateDrugDeliveryReview(delivery, deliveries, inventory, projectScope, allowed) {
  const identityError = validateDrugDeliveryIdentity(delivery, deliveries, projectScope, allowed)
  if (identityError) return { error: identityError }
  if (!Array.isArray(delivery.items) || !delivery.items.length) return { error: '递送单没有药品明细' }
  const seen = new Map()
  const lines = []
  for (const item of delivery.items) {
    if (!item.drug || !item.spec || !item.batch || !Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) return { error: '递送明细不完整或数量无效' }
    const matches = inventory.filter(row => row.projectNo === delivery.projectNo && row.batch === item.batch && row.drug === item.drug && row.spec === item.spec)
    if (matches.length > 1) return { error: '库存存在重复批次，请先核对' }
    const key = JSON.stringify([item.batch, item.drug, item.spec])
    if (!seen.has(key)) {
      const existing = matches[0]
      seen.set(key, { coded: existing ? Array.isArray(existing.codes) : !!item.hasCode, codes: new Set((existing?.codes || []).map(code => code.code)) })
    }
    const batch = seen.get(key)
    if (batch.coded !== !!item.hasCode) return { error: '同一批次的编码管理方式不一致' }
    const codes = item.hasCode ? (item.codeMode === 'rule' ? expandCodeRange(item.codeStart, item.codeEnd) : (item.codes || [])) : []
    if (item.hasCode && codes.length !== Number(item.qty)) return { error: '药品编码数量与递送数量不一致' }
    for (const code of codes) {
      if (!code || batch.codes.has(code)) return { error: '药品编码重复，请核对库存与递送单' }
      batch.codes.add(code)
    }
    lines.push({ item, codes })
  }
  return { error: '', lines }
}

export function applyDrugDeliveryReview(d, deliveries, inventory, projectScope, allowed, time) {
  const review = validateDrugDeliveryReview(d, deliveries, inventory, projectScope, allowed)
  if (review.error) return review
  review.lines.forEach(({ item: it, codes }) => {
    let row = inventory.find(x => x.projectNo === d.projectNo && x.batch === it.batch && x.drug === it.drug && x.spec === it.spec)
    if (row) {
      row.totalQty += Number(it.qty)
      row.availableQty += Number(it.qty)
      if (it.hasCode) row.codes.push(...codes.map(code => ({ code, status: '在库', dispensedTo: '', dispensedAt: '' })))
      // 同一批次再次到货：以本次递送单填写的阈值为准（未填则保留原值）
      if (it.minStock !== undefined && it.minStock !== '') row.minStock = Number(it.minStock)
      if (it.expireWarnDays !== undefined && it.expireWarnDays !== '') row.expireWarnDays = Number(it.expireWarnDays)
    } else {
      let id = Date.now()
      while (inventory.some(item => item.id === id)) id++
      row = {
        id,
        drug: it.drug, spec: it.spec, projectNo: d.projectNo, projectName: d.projectName,
        batch: it.batch, expireDate: it.expireDate,
        randomCode: it.hasCode
          ? (it.codeMode === 'rule' ? `${it.codeStart}~${it.codeEnd}` : it.codes.slice(0, 3).join('/') + (it.codes.length > 3 ? '…' : ''))
          : '',
        codes: it.hasCode ? codes.map(code => ({ code, status: '在库', dispensedTo: '', dispensedAt: '' })) : null,
        location: it.location, totalQty: Number(it.qty), availableQty: Number(it.qty), isolatedQty: 0, recoveredQty: 0,
        minStock: it.minStock ?? 10, expireWarnDays: it.expireWarnDays ?? 90,
        statuses: ['正常'], logs: [], reports: []
      }
      inventory.unshift(row)
    }
    row.logs = row.logs || []
    row.logs.push({
      type: '接收', time, qty: it.qty, operator: '机构药物管理员', receiver: d.deliverer,
      remark: `递送单 ${d.deliveryNo} 审核入库（承运 ${d.carrier}；${it.hasCode ? codes.length + ' 个编码' : it.qty + ' ' + it.unit}）`
    })
    ;(it.attachments || []).forEach(a => {
      row.reports = row.reports || []
      row.reports.push({ type: a.type, fileName: a.name, date: String(time).slice(0, 10), conclusion: '随货', uploadedBy: '机构药物管理员', uploadedAt: time })
    })
  })
  d.status = '已入库'
  d.reviewer = '机构药物管理员'
  d.reviewTime = time
  return { error: '' }
}
