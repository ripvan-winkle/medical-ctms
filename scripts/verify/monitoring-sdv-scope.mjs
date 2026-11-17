import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { buildSdvRows } = await import('../../src/data/qualityManagement.js')
const { reconcileMonitoringSdv } = await import('../../src/utils/monitoringSdv.js')
const rows = buildSdvRows('MON-1', ['S1'], ['V1'], false)
rows[0].result = '有差异'; rows[0].remark = '保留记录'
const task = { taskNo: 'MON-1', sdvRows: rows, issueItems: [{ sdvId: rows[0].id }] }
assert.equal(reconcileMonitoringSdv(task, ['S2'], ['V1'], 30), null, 'recorded results cannot be discarded')
const expanded = reconcileMonitoringSdv(task, ['S2', 'S1'], ['V1'], 50)
assert.ok(expanded)
const kept = expanded.sdvRows.find(row => row.id === rows[0].id)
assert.equal(kept.remark, '保留记录')
assert.equal(kept.result, '有差异')
assert.equal(new Set(expanded.sdvRows.map(row => row.id)).size, expanded.sdvRows.length)
assert.deepEqual(expanded.sdvPlan.subjects, ['S2', 'S1'])
const clean = { taskNo: 'MON-2', sdvRows: buildSdvRows('MON-2', ['S1'], ['V1'], false), issueItems: [] }
assert.deepEqual(reconcileMonitoringSdv(clean, [], [], 30), { sdvPlan: null, sdvRows: [] })
clean.issueItems.push({ sdvId: clean.sdvRows[0].id })
assert.equal(reconcileMonitoringSdv(clean, [], [], 30), null, 'linked findings prevent removal')
console.log('Monitoring SDV scope preserves results, identities and linked findings')
