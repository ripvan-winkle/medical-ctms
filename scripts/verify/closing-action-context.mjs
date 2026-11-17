import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { closingContextMatches } = await import('../../src/composables/useClosingActionContext.js')

const project = { projectNo: 'P1' }
const context = { project, projectNo: 'P1', role: 'PI', route: '/workspace/1/closing?view=stage', active: true, editable: true, mounted: true }
assert.equal(closingContextMatches(context, context), true)
for (const change of [{ project: { projectNo: 'P1' } }, { projectNo: 'P2' }, { role: 'CRC' }, { route: '/workspace/2/closing' }, { active: false }, { editable: false }, { mounted: false }]) {
  assert.equal(closingContextMatches(context, { ...context, ...change }), false)
}
assert.equal(closingContextMatches(context, { ...context, projectNo: '' }), false)
assert.equal(closingContextMatches({ ...context, editable: false }, context), false, 'a read-only starting context cannot authorize a later action')
console.log('Closing actions reject stale project, role, route and tab context')
