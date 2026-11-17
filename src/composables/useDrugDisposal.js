import { nowText } from '../utils/datetime.js'
import { drugReturnRows } from '../data/drugManagement.js'
import { logDrugAudit } from '../data/drugAudit.js'

/**
 * 隔离药品处置 —— **药品预警** 与 **药品隔离** 两个页面共用
 *
 * ⚠️ 作用对象是**批次当前的隔离量**（`batch.isolatedQty`），不是某条隔离日志的 qty。
 *    药品隔离页是日志视图（一行 = 一次隔离动作），同一个批次可能有多条日志，
 *    但它们共用同一份「当前隔离量」，所以处置都落到批次上。
 *
 * 三种方式：
 *   · 退回申办方 / 特殊药品销毁 —— 扣隔离量，写一条退回记录（与「药品退回」页共用数据源）
 *   · 解除隔离 —— 隔离量转回可用量（质检合格）
 *
 * @param {object} batch   库存批次对象（drugInventoryRows 里的一项）
 * @param {object} payload { type, qty, referenceNo, reason }
 * @returns {{ qty:number }|null} null = 参数不合法
 */
export function disposeIsolatedDrug(batch, payload) {
  if (!batch) return null
  const qty = Number(payload?.qty) || 0
  if (!Number.isInteger(qty) || qty <= 0 || qty > Number(batch.isolatedQty || 0)) return null
  if (!['退回申办方', '特殊药品销毁', '解除隔离'].includes(payload.type) || !String(payload.reason || '').trim()) return null
  if (payload.type !== '解除隔离' && !String(payload.referenceNo || '').trim()) return null
  if (Array.isArray(batch.codes)) {
    if (!Array.isArray(payload.codes) || payload.codes.length !== qty || new Set(payload.codes).size !== qty) return null
    if (payload.codes.some(code => {
      const matches = batch.codes.filter(item => item.code === code)
      return matches.length !== 1 || matches[0].status !== '已隔离'
    })) return null
  } else if (payload.codes?.length) return null

  batch.isolatedQty = Math.max(0, (batch.isolatedQty || 0) - qty)

  if (payload.type === '解除隔离') {
    // 质检合格：隔离量转回可用量
    batch.availableQty = (batch.availableQty || 0) + qty
  } else {
    // 退回 / 销毁：写一条退回记录（与「药品退回」页共用同一数据源）
    let id = Date.now()
    while (drugReturnRows.some(row => row.id === `RT-${id}`)) id++
    drugReturnRows.unshift({
      id: `RT-${id}`,
      batch: batch.batch, drug: batch.drug, spec: batch.spec,
      projectNo: batch.projectNo, projectName: batch.projectName,
      type: payload.type, qty,
      referenceNo: payload.referenceNo || '—',
      reason: payload.reason,
      operator: '药品管理员', time: nowText(), status: '已交接',
      codes: (payload.codes && payload.codes.length) ? payload.codes : undefined
    })
  }

  // 逐条编码处理：有编码批次把处置涉及的隔离编号转移到对应状态
  if (batch.codes && payload.codes && payload.codes.length) {
    payload.codes.forEach(code => {
      const c = batch.codes.find(x => x.code === code)
      if (c && c.status === '已隔离') {
        if (payload.type === '解除隔离') { c.status = '在库'; c.isolatedReason = '' }
        else { c.status = '历史已用'; c.consumedAt = nowText() }
      }
    })
  }

  // 隔离量清零后摘掉「已隔离」状态
  if (batch.isolatedQty === 0) {
    batch.statuses = (batch.statuses || []).filter(s => s !== '已隔离')
  }

  batch.logs = batch.logs || []
  batch.logs.push({
    type: '处置',
    time: nowText(),
    qty,
    operator: '药品管理员',
    remark: `${payload.type}：${payload.reason}`
  })

  logDrugAudit({
    projectNo: batch.projectNo,
    action: '隔离药品处置',
    target: `${batch.drug} / 批次 ${batch.batch}`,
    detail: `${payload.type} ${qty} 瓶/支${payload.referenceNo ? `（申办方确认 ${payload.referenceNo}）` : ''}；${payload.reason}`,
    operator: '药品管理员', role: '药品管理员'
  })

  return { qty }
}
