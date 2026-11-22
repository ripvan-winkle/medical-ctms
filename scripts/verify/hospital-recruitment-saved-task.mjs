import assert from 'node:assert/strict'
import { fixtureQueryDraft } from '../../server/prescreenFixtures.js'
import { prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'
import {
  prescreenTaskKey, readPrescreenTask, writePrescreenTask
} from '../../src/utils/hospitalRecruitmentSavedTask.js'
import { QUERY_DRAFT_EXAMPLE, toQueryCondition, validateQueryDraft } from '../../src/utils/prescreenQueryDraft.js'
import { runRecruitmentConditions } from '../../src/utils/recruitmentPrescreen.js'

const memory = new Map()
const storage = {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value)
}
const first = await prescreenTaskKey('demo-account-first')
const second = await prescreenTaskKey('demo-account-second')
assert.equal(await prescreenTaskKey('demo-account-first'), first)
assert.notEqual(first, second)
assert.doesNotMatch(first, /demo-account-first/)
assert.equal(await prescreenTaskKey(''), '')

const accepted = validateQueryDraft(fixtureQueryDraft(QUERY_DRAFT_EXAMPLE), QUERY_DRAFT_EXAMPLE)
const conditions = accepted.clauses.map((clause, idx) => toQueryCondition(clause, `ai-${idx}`, 'ai'))
const task = {
  conditions, queue: 'pending', trace: { requestId: 'test-request', mode: 'live', provider: 'ollama' },
  original: 'arbitrary whole input', rows: [{ private: 'should not persist' }]
}
assert.equal(writePrescreenTask(storage, first, task), 'ready')
const stored = memory.get(first)
assert.doesNotMatch(stored, /arbitrary whole input|should not persist|PS-SYN|demo-account-first/)
const restored = readPrescreenTask(storage, first)
assert.equal(restored.status, 'ready')
assert.equal(restored.task.queue, 'pending')
assert.deepEqual(restored.task.trace, task.trace)
assert.deepEqual(restored.task.conditions.map(item => item.excerpt.quote), accepted.clauses.map(item => item.quote))
const recompute = input => runRecruitmentConditions(prescreenCasesV2, input).map(row => ({
  id: row.id, outcome: row.outcome, evidence: row.clauses.map(({ outcome, reason, evidence }) => ({ outcome, reason, evidence }))
}))
assert.deepEqual(recompute(restored.task.conditions), recompute(conditions))
assert.deepEqual(['met', 'conflict', 'pending'].map(outcome => recompute(restored.task.conditions).filter(row => row.outcome === outcome).length), [5, 8, 7])
assert.equal(readPrescreenTask(storage, second).status, 'empty')
memory.set(second, stored)
assert.equal(readPrescreenTask(storage, second).status, 'invalid')
assert.equal(readPrescreenTask(storage, '').status, 'unavailable')
assert.equal(writePrescreenTask(null, first, task), 'unavailable')

function expect(mutator, status) {
  const candidate = JSON.parse(stored)
  mutator(candidate)
  memory.set(first, JSON.stringify(candidate))
  assert.equal(readPrescreenTask(storage, first).status, status)
}
expect(item => { item.datasetVersion = 'previous' }, 'stale')
expect(item => { item.ruleVersion = 'previous' }, 'stale')
expect(item => { item.schemaVersion = 0 }, 'stale')
expect(item => { item.queue = 'unknown' }, 'invalid')
expect(item => { item.trace = null }, 'invalid')
expect(item => { item.conditions[0].value.max = 50 }, 'invalid')
expect(item => { item.conditions[0].excerpt.quote = '女性' }, 'invalid')
expect(item => { item.conditions[0].source = 'edited'; item.conditions[0].excerpt.quote = '女性' }, 'invalid')
expect(item => { item.conditions[0].excerpt.quote = '近期控制良好' }, 'invalid')
expect(item => { item.conditions[0].value.max = -1 }, 'invalid')

const moved = { ...conditions[0], zone: 'exclude' }
assert.equal(writePrescreenTask(storage, first, { ...task, conditions: [moved] }), 'invalid')
assert.equal(writePrescreenTask(storage, first, { ...task, conditions: [{ ...moved, source: 'edited' }] }), 'ready')
assert.equal(readPrescreenTask(storage, first).task.conditions[0].source, 'edited')
assert.equal(readPrescreenTask(storage, first).task.conditions[0].zone, 'exclude')
const edited = { ...conditions[0], value: { min: 20, max: 50 }, source: 'edited' }
assert.equal(writePrescreenTask(storage, first, { ...task, conditions: [edited, ...conditions.slice(1)] }), 'ready')
assert.deepEqual(['met', 'conflict', 'pending'].map(outcome => recompute(readPrescreenTask(storage, first).task.conditions).filter(row => row.outcome === outcome).length), [6, 6, 8])
memory.set(first, '{')
assert.equal(readPrescreenTask(storage, first).status, 'invalid')
console.log('Saved task restores scoped conditions, source and evidence without caching results and rejects invalid or stale snapshots')
