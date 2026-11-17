import assert from 'node:assert/strict'
import { applyProjectDocumentUploads } from '../../src/utils/projectDocumentUpload.js'
const rows = [{ key: 'a', status: '缺失', versions: [] }, { key: 'b', status: '缺失', versions: [] }]
assert.equal(applyProjectDocumentUploads(rows, [{ name: 'b.pdf', itemKey: 'b' }]), true)
assert.equal(rows[0].status, '缺失')
assert.equal(rows[1].fileName, 'b.pdf')
assert.equal(rows[1].versions.length, 1)
const before = JSON.stringify(rows)
assert.equal(applyProjectDocumentUploads(rows, [{ name: 'a.pdf', itemKey: 'a' }, { name: 'unknown.pdf', itemKey: 'x' }]), false)
assert.equal(JSON.stringify(rows), before)
assert.equal(applyProjectDocumentUploads([...rows, { ...rows[0] }], [{ name: 'a.pdf', itemKey: 'a' }]), false)
console.log('Project uploads update selected unique checklist targets atomically')
