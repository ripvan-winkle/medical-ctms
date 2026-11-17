import assert from 'node:assert/strict'
import { enrollmentPlanSource, enrollmentPlanDraftError } from '../../src/utils/enrollmentPlanDraft.js'
const row = { projectNo: 'A', planned: 4, enrolled: 1, months: [{ month: '2026-01', planned: 4, enrolled: 1 }] }
const rows = [row, { projectNo: 'B', planned: 3, enrolled: 0, months: [] }]
assert.equal(enrollmentPlanSource(rows, 'A'), row)
assert.equal(enrollmentPlanSource([...rows, { ...row }], 'A'), null)
const ctx = { source: row, projectNo: 'A', openedProject: 'A', snapshot: JSON.stringify(row), draft: structuredClone(row), allowed: true }
assert.equal(enrollmentPlanDraftError(ctx), '')
assert.match(enrollmentPlanDraftError({ ...ctx, projectNo: 'B' }), /项目/)
assert.match(enrollmentPlanDraftError({ ...ctx, allowed: false }), /权限/)
assert.match(enrollmentPlanDraftError({ ...ctx, draft: { ...row, months: [row.months[0], row.months[0]] } }), /重复/)
assert.match(enrollmentPlanDraftError({ ...ctx, draft: { ...row, months: [{ month: '2026-13', planned: 1, enrolled: 0 }] } }), /月份/)
row.planned = 8
assert.match(enrollmentPlanDraftError(ctx), /变化/)
console.log('Enrollment plan drafts reject ambiguous projects, stale records and invalid months')
