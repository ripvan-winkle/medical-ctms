import assert from 'node:assert/strict'
import { computed } from 'vue'
import { safetyPreviewRecords } from '../../src/utils/safetyPreviewScope.js'
import { createAuditStore } from '../../src/data/auditFactory.js'
import { auditRowsForProject } from '../../src/utils/auditProjectScope.js'
const rows = [{ id: 1, projectNo: 'A' }, { id: 2, projectNo: 'B' }, { id: 3 }, { id: 4, projectNo: '' }]
assert.deepEqual(auditRowsForProject(rows, 'A', true).map(row => row.id), [1])
assert.deepEqual(auditRowsForProject(rows, 'B', true).map(row => row.id), [2])
assert.deepEqual(auditRowsForProject(rows, 'A', false), [])
assert.deepEqual(auditRowsForProject(rows, '', true), [])
assert.equal(rows.length, 4, 'unattributed entries remain in the store')
const store = createAuditStore({ seed: rows })
const visible = computed(() => auditRowsForProject(store.rows, 'A', true))
assert.equal(visible.value.length, 1)
store.log({ projectNo: 'A', action: '修改', target: '记录' })
assert.equal(visible.value.length, 2, 'computed list updates when a matching audit entry is logged')
assert.equal(store.summarize(visible.value).today, 1, 'new entry is counted on the actual local day')
store.log({ projectNo: 'B', action: '修改', target: '记录' })
assert.equal(visible.value.length, 2, 'other-project entries stay out of the current list')
const events = [{ projectNo: 'A', eventType: 'SAE' }, { projectNo: 'B', eventType: 'SAE' }, { projectNo: 'A', eventType: 'SUSAR' }]
assert.deepEqual(safetyPreviewRecords(events, 'A', true, 'SAE'), [events[0]])
assert.deepEqual(safetyPreviewRecords(events, 'A', false, 'SAE'), [])
assert.deepEqual(safetyPreviewRecords(events, '', true, 'SAE'), [])
console.log('Project audit excludes other projects and unattributed entries without deleting them')
