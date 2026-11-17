import assert from 'node:assert/strict'
import { findProjectById } from '../../src/utils/projectRecord.js'
const projects = [
  { id: 1, projectNo: '待生成' },
  { id: 'application-2', projectNo: '待生成' }
]
assert.equal(findProjectById(projects, '1'), projects[0])
assert.equal(findProjectById(projects, 'application-2'), projects[1])
assert.equal(findProjectById(projects, '待生成'), null)
assert.equal(findProjectById(projects, ''), null)
assert.equal(findProjectById(projects, 'missing'), null)
console.log('Project detail uses stable IDs and handles missing records')
