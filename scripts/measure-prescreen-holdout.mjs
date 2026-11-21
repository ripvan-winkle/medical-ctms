import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PRESCREEN_DATE } from '../src/data/recruitmentPrescreenCases.js'
import { FIXED_PRESCREEN_RULES, PRESCREEN_OUTCOMES, runSyntheticPrescreen } from '../src/utils/recruitmentPrescreen.js'

const fixture = new URL('../fixtures/prescreen/holdout-v1.json', import.meta.url)
const bytes = readFileSync(fixture)
const sha256 = createHash('sha256').update(bytes).digest('hex')
assert.equal(sha256, '541c4ae09ffbe9953d3f428f34c02a3649bcfe851dadff122fa1d85a09b86aa1', '冻结留出集字节发生变化')

const { version, screeningDate, cases } = JSON.parse(bytes)
assert.equal(version, 'CTMS-PRESCREEN-HOLDOUT-1')
assert.equal(screeningDate, PRESCREEN_DATE)
assert.equal(cases.length, 6)
assert.equal(new Set(cases.map(item => item.id)).size, cases.length)

const outcomes = Object.keys(PRESCREEN_OUTCOMES)
const input = cases.map(({ id, records }) => ({ id, records }))
const observed = runSyntheticPrescreen(input, FIXED_PRESCREEN_RULES)
assert.equal(observed.length, cases.length)

// Expected labels enter only after the deterministic rule engine has returned.
const labels = new Map(cases.map(({ id, expected }) => [id, expected]))
const matrix = Object.fromEntries(outcomes.map(expected => [
  expected, Object.fromEntries(outcomes.map(actual => [actual, 0]))
]))

const rows = observed.map(({ id, outcome: actual, clauses }) => {
  assert.ok(labels.has(id), `缺少病例期望：${id}`)
  const expected = labels.get(id)
  assert.ok(outcomes.includes(expected) && outcomes.includes(actual))
  matrix[expected][actual] += 1
  return { id, expected, actual, clauses }
})

const counts = {
  sampleSize: rows.length,
  match: rows.filter(row => row.expected === row.actual).length,
  mismatches: rows.filter(row => row.expected !== row.actual).length,
  missedEligible: rows.filter(row => row.expected === 'met' && row.actual !== 'met').length,
  falseExclusions: rows.filter(row => row.expected !== 'conflict' && row.actual === 'conflict').length,
  falsePasses: rows.filter(row => row.expected !== 'met' && row.actual === 'met').length,
  pendingReview: rows.filter(row => row.actual === 'pending').length
}

console.log(JSON.stringify({
  version, sha256, screeningDate, ruleSource: 'FIXED_PRESCREEN_RULES',
  rules: FIXED_PRESCREEN_RULES, matrix, counts, rows
}, null, 2))
if (counts.mismatches) process.exitCode = 1
