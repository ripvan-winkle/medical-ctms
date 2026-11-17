import assert from 'node:assert/strict'
import { isScreeningWithdrawn, markScreeningWithdrawn, clearScreeningWithdrawn } from '../../src/utils/recruitmentScreeningSession.js'

markScreeningWithdrawn('user-a', '', true, 'P1')
assert.equal(isScreeningWithdrawn('user-a', '', true, 'P1'), true)
assert.equal(isScreeningWithdrawn('user-a', 'CTMS-1', false, 'P1'), false, 'hospital and project scopes are independent')
assert.equal(isScreeningWithdrawn('user-b', '', true, 'P1'), false, 'accounts are independent')
assert.equal(isScreeningWithdrawn('user-a', '', true, 'P2'), false, 'patients are independent')
markScreeningWithdrawn('user-a', 'CTMS-1', false, 'P1')
assert.equal(isScreeningWithdrawn('user-a', 'CTMS-2', false, 'P1'), false, 'projects are independent')
clearScreeningWithdrawn('user-a', '', true, 'P1')
assert.equal(isScreeningWithdrawn('user-a', '', true, 'P1'), false)
assert.equal(isScreeningWithdrawn('user-a', 'CTMS-1', false, 'P1'), true)
console.log('Recruitment withdrawal suppression is isolated by account, scope, project and patient')
