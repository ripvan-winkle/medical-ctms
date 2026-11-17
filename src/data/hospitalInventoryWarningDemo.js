// Fixed synthetic samples. No reads or writes to the real mock inventory store.
export const DEMO_TODAY = '2026-11-16'
export const DEMO_EXPIRY_DAYS = 30
export const warningDemoBatches = [
  { projectNo:'CTMS-2026-001', projectName:'CT-101实体瘤I期', batch:'DEMO-BATCH-01', drug:'演示药品 A', unit:'瓶', available:5, isolated:2, minStock:10, expires:'2026-12-16', source:'DEMO-INV-001' },
  { projectNo:'CTMS-2026-003', projectName:'新型抗凝药房颤研究', batch:'DEMO-BATCH-01', drug:'演示药品 B', unit:'支', available:10, isolated:0, minStock:10, expires:'2026-12-17', source:'DEMO-INV-031' },
  { projectNo:'CTMS-2026-001', projectName:'CT-101实体瘤I期', batch:'DEMO-BATCH-02', drug:'演示药品 A', unit:'瓶', available:20, isolated:1, minStock:10, expires:'2026-11-15', source:'DEMO-INV-002' },
  { projectNo:'CTMS-2026-003', projectName:'新型抗凝药房颤研究', batch:'DEMO-BATCH-03', drug:'演示药品 B', unit:'支', available:null, isolated:null, minStock:10, expires:null, source:null },
  { projectNo:'CTMS-2026-001', projectName:'CT-101实体瘤I期', batch:'DEMO-BATCH-04', drug:'演示药品 A', unit:'瓶', available:8, isolated:0, minStock:10, expires:'2026-12-17', source:'DEMO-INV-004' },
  { projectNo:'CTMS-2026-003', projectName:'新型抗凝药房颤研究', batch:'DEMO-BATCH-04', drug:'演示药品 B', unit:'支', available:50, isolated:3, minStock:20, expires:'2026-11-16', source:'DEMO-INV-034' },
  { projectNo:'CTMS-2026-003', projectName:'新型抗凝药房颤研究', batch:'DEMO-BATCH-05', drug:'演示药品 B', unit:'支', available:20, isolated:0, minStock:10, expires:'2026-12-16', source:'DEMO-INV-035' }
]
const quantity = n => typeof n === 'number' && Number.isFinite(n) && n >= 0
function utcDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time / 86400000 : null
}
export function warningState(batch) {
  const hasSource = typeof batch?.source === 'string' && !!batch.source.trim()
  const low = !hasSource || !quantity(batch.available) || !quantity(batch.minStock) ? '待核对' : batch.available < batch.minStock ? '低库存' : '正常'
  const expiry = utcDay(batch?.expires), today = utcDay(DEMO_TODAY)
  const days = expiry == null || today == null ? null : expiry - today
  const date = !hasSource || days == null ? '待核对' : days < 0 ? '已过期' : days <= DEMO_EXPIRY_DAYS ? '近效期' : '正常'
  return { low, date, days }
}
export function matchesWarning(batch, kind) {
  const s = warningState(batch)
  return !kind || (kind === 'low' && s.low === '低库存') || (kind === 'near' && s.date === '近效期') || (kind === 'expired' && s.date === '已过期') || (kind === 'unknown' && (s.low === '待核对' || s.date === '待核对'))
}
export function findWarningBatch(projectNo, batchNo) {
  if (typeof projectNo !== 'string' || !projectNo || typeof batchNo !== 'string' || !batchNo) return null
  const matches = warningDemoBatches.filter(b => b.projectNo === projectNo && b.batch === batchNo)
  return matches.length === 1 ? matches[0] : null
}
export function totalsByUnit(batches) {
  return [...new Set(batches.map(b => b.unit))].sort().map(unit => {
    const rows = batches.filter(b => b.unit === unit)
    const sum = key => ({ value: rows.filter(b => quantity(b[key])).reduce((n,b) => n+b[key],0), unknown: rows.filter(b => !quantity(b[key])).length })
    return { unit, available:sum('available'), isolated:sum('isolated') }
  })
}
