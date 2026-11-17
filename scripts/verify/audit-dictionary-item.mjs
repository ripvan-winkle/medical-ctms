import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { auditChecklist, addAuditItem, moveAuditItemToTopic, buildAuditItems } = await import('../../src/data/qualityManagement.js')
const id = addAuditItem({ topic: '测试主题一', item: '原检查项', basis: '原依据' })
assert.ok(id)
assert.equal(moveAuditItemToTopic(id, '测试主题二', { item: '更新检查项', basis: '新依据', enabled: true }), true)
assert.equal(auditChecklist.find(group => group.topic === '测试主题一').items.some(item => item.id === id), false)
const moved = auditChecklist.find(group => group.topic === '测试主题二').items.find(item => item.id === id)
assert.equal(moved.item, '更新检查项')
assert.equal(moveAuditItemToTopic('missing', '测试主题三', {}), false)
assert.equal(moveAuditItemToTopic(id, '  ', {}), false)
const snapshot = buildAuditItems('test', 0)
assert.ok(snapshot.some(item => item.item === '更新检查项' && item.topic === '测试主题二'))
console.log('Audit dictionary topic changes retain item identity and update new task snapshots')
