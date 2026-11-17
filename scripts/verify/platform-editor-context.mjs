import assert from 'node:assert/strict'
import { platformEditorContextValid } from '../../src/utils/platformEditorContext.js'
const source = { id: 1, name: 'A' }
const context = { key: 'user', role: '管理员', creating: false, source, snapshot: JSON.stringify(source) }
const state = { allowed: true, key: 'user', role: '管理员', creating: false, source }
assert.equal(platformEditorContextValid(context, state), true)
assert.equal(platformEditorContextValid(context, { ...state, role: '其他角色' }), false)
assert.equal(platformEditorContextValid(context, { ...state, allowed: false }), false)
assert.equal(platformEditorContextValid(context, { ...state, source: { ...source } }), false)
source.name = '变更'
assert.equal(platformEditorContextValid(context, state), false)
const create = { key: 'company', role: '管理员', creating: true, source: null }
assert.equal(platformEditorContextValid(create, { allowed: true, key: 'company', role: '管理员', creating: true, source: null }), true)
assert.equal(platformEditorContextValid(create, { allowed: true, key: 'company', role: '管理员', creating: false, source }), false)
console.log('Platform editors reject changed role, source and creation context')
