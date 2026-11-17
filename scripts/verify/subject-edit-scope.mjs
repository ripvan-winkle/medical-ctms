import assert from 'node:assert/strict'
import { subjectForEdit, subjectForVisibleDetail, subjectDraftError } from '../../src/utils/subjectEditScope.js'
const a = { id: 1, projectNo: 'A', screenNo: 'S1', name: '甲', hospitalNo: 'H1', idCard: 'I1' }
const b = { id: 2, projectNo: 'B', screenNo: 'S2', name: '乙', hospitalNo: 'H2', idCard: 'I2' }
const rows = [a, b], snapshot = JSON.stringify(a)
assert.equal(subjectForEdit(rows, 'A', 'S1'), a)
assert.equal(subjectForEdit(rows, 'B', 'S1'), null)
assert.equal(subjectForEdit([...rows, { ...a }], 'A', 'S1'), null)
assert.equal(subjectForVisibleDetail(rows, [{ ...a }], 'A', 'S1'), a)
assert.equal(subjectForVisibleDetail(rows, [{ ...b }], 'A', 'S1'), null)
assert.equal(subjectForVisibleDetail([...rows, { ...a }], [{ ...a }], 'A', 'S1'), null)
assert.equal(subjectForVisibleDetail(rows, [{ ...a }], 'A', ['S1']), null)
const ctx = { allowed: true, projectNo: 'A', openedProject: 'A', source: a, snapshot, creating: false, draft: { ...a }, rows }
assert.equal(subjectDraftError(ctx), '')
assert.match(subjectDraftError({ ...ctx, projectNo: 'B' }), /项目/)
assert.match(subjectDraftError({ ...ctx, draft: { ...a, screenNo: 'S3' } }), /筛选号/)
assert.match(subjectDraftError({ ...ctx, creating: true, source: null, draft: { ...a, screenNo: 'S2' } }), /已存在/)
a.name = '已变化'
assert.match(subjectDraftError(ctx), /已变化/)
console.log('Subject editing checks scoped identity, linked screening number and stale source')
