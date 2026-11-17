import assert from 'node:assert/strict'
import { applicationDocumentRows } from '../../src/utils/applicationDocuments.js'
const checklist = [{ key: 'protocol', name: '方案', required: true }, { key: 'license', name: '执照', required: true }]
const legacy = applicationDocumentRows(checklist, { completeness: 100 })
assert.deepEqual(legacy.map(item => item.uploaded), [null, null], 'aggregate completeness cannot prove individual files')
assert.equal(legacy[0].fileName, '')
const current = applicationDocumentRows(checklist, { applicationDocuments: [{ key: 'protocol', status: '已上传', fileName: 'real-name.pdf', uploadedBy: '甲' }, { key: 'license', status: '未上传' }] })
assert.equal(current[0].fileName, 'real-name.pdf')
assert.equal(current[0].uploader, '甲')
assert.equal(current[0].uploaded, true)
assert.equal(current[1].uploaded, false)
assert.equal(current[1].fileName, '')
console.log('Application attachment status uses available records only')
