import assert from 'node:assert/strict'
import api from '../../src/api/flowableApi.js'
const beforeTasks = (await api.listTasks({})).data
const ids = new Set(beforeTasks.map(task => String(task.id)))
const instance = await api.startProcess({ processDefinitionKey: 'CTMS_ProjectApproval', businessKey: 'APP-TEST', businessName: '模拟测试' })
const newTasks = (await api.listTasks({ processInstanceId: instance.id })).data
assert.equal(newTasks.length, 1)
assert.equal(ids.has(String(newTasks[0].id)), false)
assert.equal(newTasks[0].businessKey, 'APP-TEST')
const all = (await api.listTasks({})).data.map(task => String(task.id))
assert.equal(new Set(all).size, all.length)
console.log('New simulated workflow and task identities do not collide with seed data')
