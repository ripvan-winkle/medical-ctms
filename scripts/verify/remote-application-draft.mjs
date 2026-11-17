import assert from 'node:assert/strict'
import { remoteApplicationError, remoteProjectSubjectIds } from '../../src/utils/remoteApplicationDraft.js'
const context = { allowed: true, projectNo: 'A', openedProject: 'A', subjectIds: ['S1'], roleScopes: { CRA: ['脱敏病历'] }, form: { projectNo: 'A', requestedRole: 'CRA', subjects: ['S1'], scope: ['脱敏病历'], accessStart: '2026-02-01 08:00', accessEnd: '2026-02-02 08:00', reason: '监查' } }
assert.equal(remoteApplicationError(context), '')
assert.match(remoteApplicationError({ ...context, projectNo: 'B' }), /项目/)
assert.match(remoteApplicationError({ ...context, form: { ...context.form, subjects: ['S2'] } }), /参与者/)
assert.match(remoteApplicationError({ ...context, form: { ...context.form, scope: ['非脱敏病历'] } }), /权限/)
assert.match(remoteApplicationError({ ...context, form: { ...context.form, accessStart: '2026-02-30 08:00', accessEnd: '2026-03-05 08:00' } }), /时间/)
assert.match(remoteApplicationError({ ...context, form: { ...context.form, accessEnd: '2026-01-01 08:00' } }), /时间/)
assert.equal(remoteApplicationError({ ...context, form: { ...context.form, subjects: ['全部试验参与者'] } }), '')
console.log('Remote applications validate project, subject, scope and time')

assert.deepEqual(remoteProjectSubjectIds('A', [{ projectNo: 'A', screenNo: 'S1' }, { projectNo: 'B', screenNo: 'S2' }, { projectNo: 'A', screenNo: 'S3' }], [{ subject: 'S1' }, { subject: 'S2' }]), ['S1'])
assert.deepEqual(remoteProjectSubjectIds('', [{ projectNo: '', screenNo: 'S1' }], [{ subject: 'S1' }]), [])
