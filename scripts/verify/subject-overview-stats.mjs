import assert from 'node:assert/strict'
import { enrollmentProgress, subjectNeedsAttention } from '../../src/utils/subjectOverviewStats.js'

assert.deepEqual(enrollmentProgress(12, 13), { rate: 108, barRate: 100 })
assert.deepEqual(enrollmentProgress(10, 6), { rate: 60, barRate: 60 })
assert.deepEqual(enrollmentProgress(0, 0), { rate: null, barRate: 0 })
assert.deepEqual(enrollmentProgress(0, 3), { rate: null, barRate: 0 })
assert.equal(subjectNeedsAttention({ status: '筛选中' }), true)
assert.equal(subjectNeedsAttention({ status: '入组' }), false)
assert.equal(subjectNeedsAttention({ status: '退出', history: [{ status: '筛选中', reason: '签署知情同意' }, { status: '退出', reason: '' }] }), true)
assert.equal(subjectNeedsAttention({ status: '退出', history: [{ status: '退出', reason: '撤回同意' }] }), false)
assert.equal(subjectNeedsAttention({ status: '筛选失败', exitReason: '不符合条件' }), false)
assert.equal(subjectNeedsAttention({ status: '筛选失败', history: [{ status: '筛选失败', reason: '批量导入' }] }), true)
assert.equal(subjectNeedsAttention({ status: '退出', history: [{ status: '退出', reason: '旧原因' }, { status: '退出', reason: '  ' }] }), true)
console.log('subject overview statistics verified')
