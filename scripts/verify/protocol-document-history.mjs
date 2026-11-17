import assert from 'node:assert/strict'
import { documentVersionChoices, matchingDocumentSnapshotContent, sameDocumentVersion, retainCurrentDocumentVersion, docVersionsOf } from '../../src/data/designVersions.js'
const id = 'test-history'
const current = { version: 'V1', updated: '2026-01-01', size: '1 MB', owner: 'A', status: '生效', stage: '完成', content: '旧正文' }
const later = { ...current, version: 'V2', updated: '2026-02-01', content: '新正文' }
assert.equal(matchingDocumentSnapshotContent({ version: 'V1', updated: current.updated }, [current]), '旧正文')
assert.equal(matchingDocumentSnapshotContent({ version: 'V3', updated: current.updated }, [current]), null)
assert.equal(matchingDocumentSnapshotContent({ version: 'V1', updated: current.updated }, [current, current]), null)
assert.equal(matchingDocumentSnapshotContent({ version: 'V1' }, [current]), null)
assert.equal(matchingDocumentSnapshotContent({ ...current, content: '当前正文' }, [later]), '当前正文')
assert.deepEqual(documentVersionChoices(current, [later, current]).map(row => row.version), ['V1', 'V2'])
assert.equal(documentVersionChoices(current, [{ ...current, content: '同名不同正文' }]).length, 2)
assert.equal(documentVersionChoices({ version: 'V0' }, [])[0].content, null)
assert.equal(sameDocumentVersion(current, { ...current, content: '同名不同正文' }), false)
assert.equal(retainCurrentDocumentVersion(id, current), true)
assert.equal(docVersionsOf(id).length, 1)
assert.equal(retainCurrentDocumentVersion(id, current), false)
assert.equal(retainCurrentDocumentVersion(id, later), true)
assert.deepEqual(docVersionsOf(id).map(row => row.version), ['V2', 'V1'])
console.log('Document history retains rollback snapshots and includes later versions in comparisons')
