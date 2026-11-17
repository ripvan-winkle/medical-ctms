import assert from 'node:assert/strict'
import { updateSharedProblemCatalog } from '../../src/utils/qualityProblemCatalog.js'
const catalog = [{ id: 1, code: 'A', title: '旧' }, { id: 2, code: 'B', title: '保留' }]
const snapshot = JSON.stringify(catalog)
const draft = [{ id: 1, code: 'A', title: '新' }, { id: 2, code: 'B', title: '保留' }]
const saved = updateSharedProblemCatalog(catalog, draft, snapshot)
assert.equal(saved[0].title, '新')
draft[0].title = '后续草稿'
assert.equal(saved[0].title, '新')
assert.equal(updateSharedProblemCatalog(catalog, draft, '[]'), null)
assert.equal(updateSharedProblemCatalog(catalog, [draft[0], { ...draft[0] }], snapshot), null)
console.log('Shared problem catalogue rejects stale or duplicate IDs and isolates drafts')
