import assert from 'node:assert/strict'
import { canTransitionRemoteApplication, activeRemoteAuthorization } from '../../src/utils/remoteApplicationTransition.js'
const row = { id: 1, requestNo: 'R1', projectNo: 'A', status: '待审批', scope: ['脱敏病历'] }
const ctx = { allowed: true, projectNo: 'A', openedProject: 'A', rows: [row], row, snapshot: JSON.stringify(row), expectedStatus: '待审批' }
assert.equal(canTransitionRemoteApplication(ctx), true)
assert.equal(canTransitionRemoteApplication({ ...ctx, projectNo: 'B' }), false)
assert.equal(canTransitionRemoteApplication({ ...ctx, allowed: false }), false)
assert.equal(canTransitionRemoteApplication({ ...ctx, rows: [row, { ...row }] }), false)
assert.equal(canTransitionRemoteApplication({ ...ctx, rows: [{ ...row }] }), false)
row.scope.push('试验参与者文件夹')
assert.equal(canTransitionRemoteApplication(ctx), false, 'confirmation cannot authorize modified scope')
row.scope.pop(); row.status = '已撤回'
assert.equal(canTransitionRemoteApplication(ctx), false, 'confirmation cannot revive a withdrawn application')
console.log('Remote application transitions reject changed project, identity and state')

const granted = { projectNo: 'A', requestedRole: 'CRA', applicant: '甲', status: '有效', accessStart: '2026-01-01 00:00', accessEnd: '2026-12-31 23:59' }
assert.equal(activeRemoteAuthorization([granted], 'A', 'CRA', '乙', '2026-06-01 12:00'), null)
assert.equal(activeRemoteAuthorization([granted], 'A', 'CRA', '甲', '2026-06-01 12:00'), granted)
assert.equal(activeRemoteAuthorization([granted], 'B', 'CRA', '甲', '2026-06-01 12:00'), null)
