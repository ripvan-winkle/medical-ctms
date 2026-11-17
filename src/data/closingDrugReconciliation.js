// Independent synthetic ledger; quantities are kept within each project, batch and unit.
export const closingDrugEvidence = [
  { projectNo:'CTMS-2026-001', batch:'DEMO-CLOSE-01', unit:'瓶', receipt:20, dispensed:10, recovered:4, participantUsed:6, returned:14, disposed:0, stock:0, isolated:0, counted:true, unresolved:0, sources:{ receipt:'DEMO-RCV-01', dispensed:'DEMO-DSP-01', recovered:'DEMO-REC-01', participantUsed:'DEMO-USE-01', returned:'DEMO-RET-01', disposed:'DEMO-DIS-01', stock:'DEMO-STK-01', isolated:'DEMO-ISO-01', counted:'DEMO-COUNT-01' } },
  { projectNo:'CTMS-2026-001', batch:'DEMO-CLOSE-02', unit:'支', receipt:10, dispensed:2, recovered:0, participantUsed:2, returned:0, disposed:0, stock:8, isolated:0, counted:false, unresolved:0, sources:{ receipt:'DEMO-RCV-02', dispensed:'', recovered:'DEMO-REC-02', participantUsed:'DEMO-USE-02', returned:'DEMO-RET-02', disposed:'DEMO-DIS-02', stock:'DEMO-STK-02', isolated:'DEMO-ISO-02', counted:'' } }
]
const fields = ['receipt','dispensed','recovered','participantUsed','returned','disposed','stock','isolated']
export function assessClosingDrugEvidence(projectNo, rows) {
  const records = (Array.isArray(rows) ? rows : []).filter(row => row?.projectNo === projectNo)
  if (!projectNo || !records.length) return { done:false, rows:[], reason:'没有可核实的项目批次，待核对' }
  const keys = records.map(r => JSON.stringify([r.projectNo,r.batch,r.unit]))
  const allSources = (Array.isArray(rows) ? rows : []).flatMap(row => [...fields, 'counted'].map(key => typeof row?.sources?.[key] === 'string' ? row.sources[key].trim() : '').filter(Boolean))
  const results = records.map((row,i) => {
    const validIdentity = typeof row.batch === 'string' && !!row.batch.trim() && typeof row.unit === 'string' && !!row.unit.trim() && keys.filter(k => k === keys[i]).length === 1
    const validValues = fields.every(k => Number.isFinite(row[k]) && row[k] >= 0)
    const validSources = [...fields,'counted'].every(k => typeof row.sources?.[k] === 'string' && !!row.sources[k].trim() && allSources.filter(id => id === row.sources[k].trim()).length === 1)
    const balanced = validValues && row.receipt - row.dispensed + row.recovered - row.returned - row.disposed === row.stock + row.isolated && row.dispensed === row.recovered + row.participantUsed
    const cleared = validValues && row.stock === 0 && row.isolated === 0
    const ok = validIdentity && validSources && row.counted === true && row.unresolved === 0 && balanced && cleared
    return { ...row, result: ok ? '已核对' : '待核对', reason: !validIdentity ? '批次或单位缺失/重复' : !validValues || !validSources || row.counted !== true || row.unresolved !== 0 ? '凭证缺失、未清点或差异未处理' : !balanced ? '流向与结存不相符' : !cleared ? '账面平衡但仍有库存或隔离，关中心未就绪' : '凭证齐全、账面平衡且库存与隔离已清零' }
  })
  return { done:results.every(r => r.result === '已核对'), rows:results, reason: results.every(r => r.result === '已核对') ? '全部合成批次已核对' : '存在未核对或异常批次' }
}
