import assert from 'node:assert/strict'
import { appendBatchUpload, inspectDocumentFile } from '../../src/utils/documentUploadRule.js'

const shared = [{ id: 'a', nodeType: 'folder', projectNo: 'A', children: [{ id: 'folder', nodeType: 'folder', children: [] }] }, { id: 'b', nodeType: 'folder', projectNo: 'B', children: [{ id: 'other', nodeType: 'folder', children: [] }] }]
const local = structuredClone([shared[0]])
local[0].children[0].children.push({ id: 'local-file', nodeType: 'file', name: '单文件上传' })
const result = appendBatchUpload({ sharedLibrary: shared, localLibrary: local, targetId: 'folder', currentProjectNo: 'A', file: { id: 'batch-file', nodeType: 'file', name: '批量上传' }, updatedAt: 'now' })
assert.equal(result.projectNo, 'A')
assert.deepEqual(local[0].children[0].children.map(x => x.id), ['local-file', 'batch-file'])
assert.deepEqual(shared[0].children[0].children.map(x => x.id), ['batch-file'])
assert.notEqual(local[0].children[0].children[1], shared[0].children[0].children[0])
appendBatchUpload({ sharedLibrary: shared, localLibrary: local, targetId: 'other', currentProjectNo: 'A', file: { id: 'other-file', nodeType: 'file' }, updatedAt: 'now' })
assert.equal(shared[1].children[0].children[0].id, 'other-file')
assert.equal(local.length, 1)
const before = JSON.stringify(shared)
assert.equal(appendBatchUpload({ sharedLibrary: shared, localLibrary: local, targetId: 'missing', currentProjectNo: 'A', file: { id: 'x' } }), null)
assert.equal(JSON.stringify(shared), before)
assert.equal(inspectDocumentFile('batch-file', shared).projectNo, 'A')
const sameTree = [shared[0]]
appendBatchUpload({ sharedLibrary: shared, localLibrary: sameTree, targetId: 'folder', currentProjectNo: 'A', file: { id: 'shared-file', nodeType: 'file' }, updatedAt: 'now' })
assert.equal(shared[0].children[0].children.filter(file => file.id === 'shared-file').length, 1, 'a shared visible tree must not duplicate batch uploads')
assert.equal(inspectDocumentFile('missing', shared), null)
const duplicated = structuredClone(shared)
duplicated[1].children[0].children.push({ id: 'batch-file', nodeType: 'file' })
assert.equal(inspectDocumentFile('batch-file', duplicated), null)
const readonly = [{ id: 'public', nodeType: 'folder', scope: 'institution', children: [{ id: 'guide', nodeType: 'file' }] }]
assert.equal(inspectDocumentFile('guide', readonly).locked, true)
assert.equal(inspectDocumentFile('guide', readonly).institution, true)
console.log('Batch upload mirrors current-project files without replacing local edits')
