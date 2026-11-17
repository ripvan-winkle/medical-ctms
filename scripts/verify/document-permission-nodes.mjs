import assert from 'node:assert/strict'
import { documentPermissionNodeIndex } from '../../src/utils/documentPermissionNodes.js'
const tree = [{ id: 'root', name: '项目', nodeType: 'folder', children: [{ id: 'a', name: '甲', nodeType: 'folder', projectNo: 'A', children: [{ id: 'file', name: '文件', nodeType: 'file' }] }] }]
let index = documentPermissionNodeIndex(tree)
assert.equal(index.file.projectNo, 'A')
assert.equal(index.file.parentId, 'a')
assert.equal(index.file.path, '项目 / 甲 / 文件')
tree[0].children.push({ id: 'a', name: '重复', nodeType: 'folder', children: [{ id: 'other', name: '其他', nodeType: 'file' }] })
index = documentPermissionNodeIndex(tree)
assert.equal(index.a, undefined)
assert.equal(index.file, undefined)
assert.equal(index.other, undefined)
assert.ok(index.root)
console.log('Document permission nodes exclude ambiguous identities and descendants')
