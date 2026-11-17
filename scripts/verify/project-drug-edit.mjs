import assert from 'node:assert/strict'
import { findProjectDrug, projectDrugDraftError, updateProjectDrug, toggleProjectDrugStatus } from '../../src/utils/projectDrugScope.js'
const rows = [{ id: '1', projectNo: 'A', masterId: 'M', status: '启用', role: '试验药', useSpecs: ['10mg'] }, { id: '2', projectNo: 'B', masterId: 'M', status: '启用', role: '试验药', useSpecs: ['10mg'] }]
const source = rows[0], snapshot = JSON.stringify(source), draft = { masterId: 'M', role: '对照药', isBlinded: '否', useSpecs: ['10mg'], usageNote: '备注' }, master = { masterId: 'M', specs: [{ spec: '10mg' }] }
assert.equal(findProjectDrug(rows, 'B', '1', true), null)
assert.equal(findProjectDrug(rows, 'A', '1', false), null)
assert.equal(findProjectDrug([...rows, { ...source }], 'A', '1', true), null, 'duplicate project record IDs are ambiguous')
assert.equal(updateProjectDrug([...rows, { ...source }], 'A', '1', true, draft, snapshot), null)
assert.equal(projectDrugDraftError({ allowed: true, openedProject: 'A', projectNo: 'A', source, originalSnapshot: snapshot, draft, master, rows }), '')
assert.equal(updateProjectDrug(rows, 'A', '1', true, draft, snapshot), source)
assert.equal(rows[0].role, '对照药'); assert.equal(rows[1].role, '试验药')
assert.equal(updateProjectDrug(rows, 'A', '1', true, draft, snapshot), null, 'stale edits are rejected')
assert.equal(toggleProjectDrugStatus(rows, 'A', { ...rows[0] }, true).status, '停用')
assert.equal(toggleProjectDrugStatus(rows, 'B', { ...rows[0] }, true), null)
assert.match(projectDrugDraftError({ allowed: true, openedProject: 'A', projectNo: 'A', source: null, draft, master, rows }), /已配置/)
console.log('Project drug edits update source records and reject stale or cross-project changes')
