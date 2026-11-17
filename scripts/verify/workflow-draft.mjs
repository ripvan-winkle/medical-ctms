import assert from 'node:assert/strict'
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
const { cloneFlowNodes, saveNodeConfigs, sharedNodeConfigs } = await import('../../src/data/flowableStore.js')
const key = '__workflow_draft_test__'
const original = [{ id: 'task', name: '原名称', candidateGroups: ['PI'], multiInstance: { type: 'parallel' } }]
saveNodeConfigs(key, original)
const draft = cloneFlowNodes(sharedNodeConfigs[key])
draft[0].name = '草稿名称'
draft[0].candidateGroups.push('CRC')
draft[0].multiInstance.type = 'sequential'
assert.equal(sharedNodeConfigs[key][0].name, '原名称')
assert.deepEqual([...sharedNodeConfigs[key][0].candidateGroups], ['PI'])
assert.equal(sharedNodeConfigs[key][0].multiInstance.type, 'parallel')
saveNodeConfigs(key, draft)
draft[0].name = '后续未保存'
assert.equal(sharedNodeConfigs[key][0].name, '草稿名称')
delete sharedNodeConfigs[key]
console.log('Workflow draft is isolated until saved')
