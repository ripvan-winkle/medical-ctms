import assert from 'node:assert/strict'
import { uniqueRecruitmentProtocol, recruitmentProtocolError } from '../../src/utils/recruitmentProtocolDraft.js'
const source = { id: 'p1', protocolNo: 'P1', title: '方案一', planned: 50 }
const rows = [source, { id: 'p2', protocolNo: 'P2', title: '方案二', planned: 80 }]
const snapshot = JSON.stringify(source)
const ctx = { allowed: true, rows, source, sourceId: 'p1', snapshot, draft: { ...source } }
assert.equal(uniqueRecruitmentProtocol(rows, 'p1'), source)
assert.equal(uniqueRecruitmentProtocol([...rows, { ...source }], 'p1'), null)
assert.equal(recruitmentProtocolError(ctx), '')
assert.match(recruitmentProtocolError({ ...ctx, draft: { ...source, protocolNo: 'P3' } }), /关联/)
assert.match(recruitmentProtocolError({ ...ctx, source: null, sourceId: '', draft: { protocolNo: 'P2', title: '新增', planned: 30 } }), /已存在/)
source.title = '已变更'
assert.match(recruitmentProtocolError(ctx), /已变化/)
globalThis.localStorage = { getItem: () => '[]', setItem: () => {}, removeItem: () => {} }
const { standaloneProtos, persistProtos } = await import('../../src/data/recruitmentProtocol.js')
assert.deepEqual(standaloneProtos.value, [], 'a deliberately emptied list must not reload seed data')
console.log('Recruitment protocol drafts preserve identity and empty persisted lists')

assert.equal(persistProtos(), true)
globalThis.localStorage.setItem = () => { throw Error('unavailable') }
assert.equal(persistProtos(), false)
