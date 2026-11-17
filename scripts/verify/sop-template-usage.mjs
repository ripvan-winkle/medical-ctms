import assert from 'node:assert/strict'
import { sopTemplateUsage } from '../../src/utils/sopTemplateUsage.js'
const tasks = [{ projectNo: 'A', sopTemplateId: 'T1' }, { projectNo: 'B', sopTemplateId: 'T1' }, { projectNo: 'B', sopTemplateId: 'T2' }]
const plans = [{ projectNo: 'B', sopTemplateId: 'T1' }]
assert.deepEqual(sopTemplateUsage('T1', tasks, plans), { tasks: 2, plans: 1 })
assert.deepEqual(sopTemplateUsage('T2', tasks, plans), { tasks: 1, plans: 0 })
assert.deepEqual(sopTemplateUsage('missing', tasks, plans), { tasks: 0, plans: 0 })
console.log('Shared SOP template references include all projects')
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { qualitySopTemplates, copySopTemplate, moveSopItem } = await import('../../src/data/qualityManagement.js')
const realNow = Date.now
Date.now = () => 123456
const first = copySopTemplate(qualitySopTemplates[0].id)
const second = copySopTemplate(qualitySopTemplates[0].id)
Date.now = realNow
assert.notEqual(first.id, second.id)
assert.notEqual(first.code, second.code)
first.items = [
  { id: 'A1', category: 'A' }, { id: 'B1', category: 'B' },
  { id: 'A2', category: 'A' }, { id: 'B2', category: 'B' }
]
assert.equal(moveSopItem(first.id, 'A1', 1), true)
assert.deepEqual(first.items.map(item => item.id), ['A2', 'B1', 'A1', 'B2'])
assert.equal(first.version, 'V1.1')
assert.equal(moveSopItem(first.id, 'A1', 1), false)
assert.equal(moveSopItem(first.id, 'A1', 0), false)
assert.equal(first.version, 'V1.1')
assert.equal(moveSopItem(first.id, 'A1', -1), true)
assert.deepEqual(first.items.map(item => item.id), ['A1', 'B1', 'A2', 'B2'])
console.log('SOP sorting preserves category order and ignores boundary moves')
