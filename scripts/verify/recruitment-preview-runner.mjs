import assert from 'node:assert/strict'
import { createRecruitmentPreviewRunner } from '../../src/utils/recruitmentPreviewRunner.js'

let callback, valid = true, completions = 0, invalidations = 0
const progress = []
const runner = createRecruitmentPreviewRunner({
  schedule: fn => { callback = fn; return 1 }, cancel: () => {}, isValid: () => valid,
  onProgress: n => progress.push(n), onComplete: () => completions++, onInvalid: () => invalidations++
})
runner.start()
const first = callback
first(); first()
runner.stop()
for (let i = 0; i < 8; i++) first()
assert.equal(completions, 0)
runner.start()
const second = callback
valid = false
second(); second()
assert.equal(invalidations, 1)
assert.equal(completions, 0)
valid = true
runner.start()
const third = callback
for (let i = 0; i < 8; i++) third()
assert.equal(completions, 1)
assert.equal(progress.at(-1), 100)
console.log('Recruitment preview cancels stale timers and publishes only a completed current run')
