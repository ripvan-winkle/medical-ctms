import assert from 'node:assert/strict'
import { interviewFinanceSource, interviewFinanceReturn } from '../../src/utils/interviewFinanceReturn.js'

const application = { path: '/project', query: { view: 'application', detail: 'interview-case', record: 'DEMO-APP-001' } }
assert.equal(interviewFinanceSource(application, 1), 'application')
for (const view of ['institution-review', 'ethics-review', 'contract-budget', 'startup-prep']) {
  assert.equal(interviewFinanceSource({ path: '/workspace/1/startup', query: { view } }, 1), view)
}
assert.equal(interviewFinanceSource(application, 2), '')
assert.equal(interviewFinanceSource({ ...application, query: { ...application.query, record: ['DEMO-APP-001', 'DEMO-APP-001'] } }, 1), '')
assert.equal(interviewFinanceSource({ path: '/workspace/1/startup', query: { view: 'contract-budget', detail: 'other' } }, 1), '')
const valid = { source: 'application', stateSource: 'application', projectId: '1', projectNo: 'CTMS-2026-001', record: '101', contractNo: 'HT-KX301-2026-01', evidenceValid: true, canAccess: () => true }
assert.deepEqual(interviewFinanceReturn(valid), application)
assert.deepEqual(interviewFinanceReturn({ ...valid, source: 'contract-budget', stateSource: 'contract-budget' }), { path: '/workspace/1/startup', query: { view: 'contract-budget' } })
for (const invalid of [
  { source: ['application', 'application'] }, { stateSource: undefined }, { stateSource: 'ethics-review' },
  { source: 'https://example.com', stateSource: 'https://example.com' }, { projectId: '2' },
  { projectNo: 'CTMS-2026-002' }, { record: ['101', '101'] }, { record: '102' },
  { contractNo: 'other' }, { evidenceValid: false }, { canAccess: () => false },
]) assert.equal(interviewFinanceReturn({ ...valid, ...invalid }), null)
console.log('Interview finance return scope and permissions passed')
