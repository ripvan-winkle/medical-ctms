import assert from 'node:assert/strict'
import { screeningOperationError } from '../../src/utils/recruitmentScreeningContext.js'

const patient = { patientId: 'P1', queue: 'screening' }
const group = { id: 1, criteria: { scoreLow: 40 } }
const row = { text: '检验', verdict: 'no', waivable: true }
const verdict = { conclusion: 'disq', rows: [row] }
const state = { allowed: true, role: 'PI', projectNo: 'A', standalone: false, patients: [patient], current: patient, group, verdict }
const context = { action: 'waive', criterion: row.text, patientId: patient.patientId, patientSnapshot: JSON.stringify(patient), groupSnapshot: JSON.stringify(group), verdictSnapshot: JSON.stringify(verdict), role: 'PI', projectNo: 'A', standalone: false }
assert.equal(screeningOperationError(context, state), '')
assert.ok(screeningOperationError(context, { ...state, role: 'CRC' }))
assert.ok(screeningOperationError(context, { ...state, projectNo: 'B' }))
assert.ok(screeningOperationError(context, { ...state, patients: [patient, { ...patient }] }))
assert.ok(screeningOperationError(context, { ...state, current: { ...patient } }))
assert.ok(screeningOperationError(context, { ...state, group: { ...group, criteria: {} } }))
assert.ok(screeningOperationError(context, { ...state, verdict: { ...verdict, rows: [{ ...row, waivable: false }] } }))
const hard = { ...verdict, rows: [{ ...row, waivable: false }] }
assert.ok(screeningOperationError({ ...context, verdictSnapshot: JSON.stringify(hard) }, { ...state, verdict: hard }))
const duplicate = { ...verdict, rows: [row, row] }
assert.ok(screeningOperationError({ ...context, verdictSnapshot: JSON.stringify(duplicate) }, { ...state, verdict: duplicate }))
assert.equal(screeningOperationError({ ...context, action: 'exclude' }, state), '')
const pass = { conclusion: 'pass', rows: [] }
assert.ok(screeningOperationError({ ...context, action: 'exclude', verdictSnapshot: JSON.stringify(pass) }, { ...state, verdict: pass }))
patient.queue = 'transferred'
assert.ok(screeningOperationError(context, state))
console.log('Screening actions reject stale patients, roles, criteria and ineligible waivers')
