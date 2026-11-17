import assert from 'node:assert/strict'
import { validateVisitVersionDraft, visitVersionSourceSnapshot } from '../../src/utils/visitVersionDraft.js'
const draft = { projectNo: 'A', version: 'V2.0', remark: '方案修订', versions: [{ projectNo: 'A', version: 'V1.0' }, { projectNo: 'B', version: 'V2.0' }], groups: [{ name: '研究组' }], schedules: [{ group: '研究组', visit: 'V1' }], activities: [{ group: '研究组', visit: 'V1' }] }
assert.equal(validateVisitVersionDraft(draft), '')
assert.match(validateVisitVersionDraft({ ...draft, version: 'v1.0' }), /已存在/)
assert.match(validateVisitVersionDraft({ ...draft, groups: [] }), /访视组/)
assert.match(validateVisitVersionDraft({ ...draft, schedules: [{ group: '其他组', visit: 'V1' }] }), /不存在的访视组/)
assert.match(validateVisitVersionDraft({ ...draft, activities: [{ group: '研究组', visit: '不存在' }] }), /不存在的访视节点/)
const versions = [{ projectNo: 'A', version: 'V1' }, { projectNo: 'B', version: 'V1' }]
const snapshot = visitVersionSourceSnapshot('A', versions)
versions[1].version = 'V2'
assert.equal(visitVersionSourceSnapshot('A', versions), snapshot, 'other projects do not invalidate the draft')
versions[0].version = 'V2'
assert.notEqual(visitVersionSourceSnapshot('A', versions), snapshot, 'changes to the current project invalidate the source snapshot')
console.log('Visit version drafts reject existing versions and broken references')
