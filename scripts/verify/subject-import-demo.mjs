import assert from 'node:assert/strict'
import { nextDemoSubjectIdentifiers } from '../../src/utils/subjectImportDemo.js'
const rows = [
  { id: 100, projectNo: 'CTMS-2026-001', screenNo: 'S001-032' },
  { id: 101, projectNo: 'OTHER', screenNo: 'S001-033' },
  { id: 102, projectNo: 'CTMS-2026-001', screenNo: 'S001-034' }
]
const ids = nextDemoSubjectIdentifiers('CTMS-2026-001', rows, 100)
assert.deepEqual(ids.map(item => item.screenNo), ['S001-035', 'S001-036'])
assert.deepEqual(ids.map(item => item.id), [103, 104])
assert.deepEqual(nextDemoSubjectIdentifiers('', rows), [])
console.log('Mock subject import allocates globally distinct identifiers')
