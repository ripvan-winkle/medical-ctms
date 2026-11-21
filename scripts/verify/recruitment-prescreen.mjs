import assert from 'node:assert/strict'
import { prescreenCases } from '../../src/data/recruitmentPrescreenCases.js'
import {
  FIXED_PRESCREEN_RULES, emptyPrescreenRules, normalizePrescreenRules, runSyntheticPrescreen
} from '../../src/utils/recruitmentPrescreen.js'

const expected = ['met', 'met', 'conflict', 'conflict', 'pending', 'pending', 'conflict', 'pending', 'pending', 'conflict', 'conflict']
const run = rules => runSyntheticPrescreen(prescreenCases, rules)
const original = run(FIXED_PRESCREEN_RULES)
assert.equal(new Set(original.map(item => item.id)).size, expected.length)
assert.deepEqual(original.map(item => item.outcome), expected)
assert.deepEqual(run({ ...FIXED_PRESCREEN_RULES }), original)
assert.deepEqual(original.slice(0, 4).map(item => item.clauses[0].reason), [20, 45, 19, 46].map(age => `预筛日周岁 ${age}`))

const clause = (id, key, results = original) => results.find(item => item.id === `PS-SYN-${id}`).clauses.find(item => item.key === key)
assert.equal(clause('03', 'hypertension').outcome, 'pending', 'hard conflict retains uncertainty in other criteria')
assert.equal(clause('05', 'diabetes').outcome, 'pending')
assert.equal(clause('05', 'diabetes').evidence[0].subject, 'family')
assert.equal(clause('05', 'diabetes', run({ ...FIXED_PRESCREEN_RULES, diabetesSubject: 'family' })).outcome, 'met')
assert.match(clause('06', 'diabetes').reason, /疑似/)
assert.equal(clause('07', 'hypertension').outcome, 'conflict')
assert.deepEqual(clause('08', 'hypertension').evidence, [], 'one BP measurement carries no hypertension history annotation')
assert.equal(clause('08', 'hypertension').outcome, 'pending')
assert.equal(clause('09', 'hypertension').outcome, 'pending')
assert.deepEqual(clause('09', 'hypertension').evidence.map(item => [item.id, item.value]), [
  ['PS-SYN-09-R1', 'no'], ['PS-SYN-09-R2', 'yes']
])
assert.equal(clause('11', 'diabetes').outcome, 'conflict')
assert.equal(run({ ...FIXED_PRESCREEN_RULES, maxAge: 50 })[3].outcome, 'met')
assert.equal(normalizePrescreenRules(emptyPrescreenRules()), null)
for (const rules of [{ minAge: 46 }, { minAge: '' }, { maxAge: 45.1 }, { maxAge: Infinity }, { sex: '' }, { diabetesSubject: 'unknown' }]) {
  assert.deepEqual(run({ ...FIXED_PRESCREEN_RULES, ...rules }), [])
}
for (const item of original) {
  for (const { evidence } of item.clauses) {
    for (const cited of evidence) {
      const record = item.records.find(source => source.id === cited.id && source.date === cited.date)
      assert.ok(record?.sections.some(section => section.location === cited.location && section.text === cited.text))
    }
  }
}
console.log('Synthetic prescreen verifies 11 cases, inclusive age limits, three outcomes, source fidelity and deterministic reruns')
