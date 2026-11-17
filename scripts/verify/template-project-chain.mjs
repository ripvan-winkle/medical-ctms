import assert from 'node:assert/strict'
import { templateSnapshots as snapshots, compareTemplateFields, fieldsNotAdopted } from '../../src/data/templateProvenanceDemo.js'

const project = snapshots['project:v1.0']
const institution = snapshots[project.reference]
const system = snapshots[institution.reference]
assert.equal(project.projectNo, 'CTMS-2026-001')
assert.equal(institution.reference, 'system:v1.0')
assert.deepEqual(project.schema.fields, institution.schema.fields)
assert.notEqual(project.schema.fields, institution.schema.fields)
assert.deepEqual(fieldsNotAdopted(project, snapshots['system:v1.1']), [{ prop: 'startDate', label: '计划开始日期' }])
assert.equal(project.schema.fields.some(field => field.prop === 'startDate'), false)
assert.equal(compareTemplateFields(system, institution).length, 2)
assert.equal(compareTemplateFields(null, institution), null)
console.log('Project template preserves fixed institution and system references')
