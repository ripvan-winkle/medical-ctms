import assert from 'node:assert/strict'
import { projectFilesForUniqueFolder, projectFileDirectoriesForUniqueFolder, projectFolderMatches } from '../../src/utils/fileUtils.js'
const folder = (projectNo, id) => ({ nodeType: 'folder', projectNo, children: [{ nodeType: 'folder', children: [{ nodeType: 'file', id }] }] })
const a = folder('A', 'a'), b = folder('B', 'b')
assert.deepEqual(projectFilesForUniqueFolder([a, b], 'A').map(row => row.id), ['a'])
assert.deepEqual(projectFilesForUniqueFolder([a, b], 'B').map(row => row.id), ['b'])
assert.deepEqual(projectFilesForUniqueFolder([a, folder('A', 'other')], 'A'), [])
assert.equal(projectFolderMatches([a, folder('A', 'other')], 'A').length, 2)
assert.deepEqual(projectFilesForUniqueFolder([a, b], ''), [])
const file = { nodeType: 'file', id: 'file' }
const scoped = { nodeType: 'folder', projectNo: 'C', children: [
  { nodeType: 'folder', name: '方案', children: [{ nodeType: 'folder', name: '版本', children: [file] }] },
  { nodeType: 'folder', name: 'ISF', scope: 'isf', children: [{ nodeType: 'file', id: 'private' }] }
] }
assert.equal(projectFileDirectoriesForUniqueFolder([scoped], 'C').get(file), '方案 / 版本')
assert.equal(projectFileDirectoriesForUniqueFolder([scoped], 'C').size, 1)
assert.equal(projectFileDirectoriesForUniqueFolder([scoped, folder('C', 'duplicate')], 'C').size, 0)
console.log('Archive files require a unique matching project folder')
