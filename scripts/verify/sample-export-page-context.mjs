import assert from 'node:assert/strict'
import { nextSampleExportPageContext, sampleExportPageContextValid } from '../../src/utils/sampleExportPageContext.js'

const target = { id: 'EXP-1', prereport: '未提交', reviewBasis: '' }
const context = { mode: 'review', projectNo: 'P1', role: 'PI', snapshot: JSON.stringify(target) }
const state = { available: true, mode: 'review', projectNo: 'P1', role: 'PI', context, reviewTarget: target }
assert.equal(sampleExportPageContextValid(state), true)
for (const change of [{ available: false }, { projectNo: 'P2' }, { role: 'CRC' }, { mode: 'request' }, { reviewTarget: { ...target, reviewBasis: '已更新' } }]) {
  assert.equal(sampleExportPageContextValid({ ...state, ...change }), false)
}
assert.equal(sampleExportPageContextValid({ ...state, mode: 'request', context: { ...context, mode: 'request' }, reviewTarget: null }), true)
const opened = nextSampleExportPageContext(null, { ...state, record: 'EXP-1' })
const invalid = nextSampleExportPageContext(opened, { ...state, record: 'EXP-1', available: false, projectNo: '' })
assert.equal(invalid.context, opened.context, 'temporary loss keeps the opening context')
const differentProject = nextSampleExportPageContext(invalid, { ...state, record: 'EXP-1', projectNo: 'P2' })
assert.equal(differentProject.context.projectNo, 'P1', 'do not rebind a draft to another project')
assert.equal(sampleExportPageContextValid({ ...state, context: differentProject.context, projectNo: 'P2' }), false)
assert.equal(nextSampleExportPageContext(differentProject, { ...state, mode: '', record: '', available: false }).context, null)
assert.equal(nextSampleExportPageContext(opened, { ...state, mode: 'request', record: '', reviewTarget: null }).context.mode, 'request')
console.log('Sample export pages reject changed project, role, mode and review record')
