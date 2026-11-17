import assert from 'node:assert/strict'
import { useProjectManagement } from '../../src/composables/useProjectManagement.js'
import { pushVersion, rollbackVersion } from '../../src/data/versioning.js'
const store = useProjectManagement()
const first = store.docProjectNo.value
const other = store.docProjects.value.find(p => p.projectNo && p.projectNo !== first)?.projectNo
assert.ok(other)
const row = store.documents.value[0]
const originalVersion = row.version
pushVersion(row, { fileName: 'verified-version.pdf', uploader: 'tester' })
assert.equal(store.persistDocumentChange(first, row), true)
store.switchDocProject(other)
assert.equal(store.persistDocumentChange(first, row), false)
store.switchDocProject(first)
const restored = store.documents.value.find(item => item.key === row.key)
assert.equal(restored.fileName, 'verified-version.pdf')
const old = restored.versions.find(item => item.version === originalVersion)
if (old) {
  rollbackVersion(restored, old)
  assert.equal(store.persistDocumentChange(first, restored), true)
  store.switchDocProject(other)
  store.switchDocProject(first)
  assert.equal(store.documents.value.find(item => item.key === row.key).version, originalVersion)
}
console.log('Project document upload and rollback persist only in the selected project')
