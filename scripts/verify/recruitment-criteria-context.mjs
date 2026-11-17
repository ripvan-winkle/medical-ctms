import assert from 'node:assert/strict'
import { criteriaContextUnchanged } from '../../src/utils/recruitmentCriteriaContext.js'
const group = { id: 1, protocolNo: 'P1', criteria: { scoreLow: 40 } }, source = { protocolNo: 'P1', fileName: 'A.pdf' }
const ctx = { allowed: true, projectNo: 'A', openedProject: 'A', group, openedGroup: group, groupSnapshot: JSON.stringify(group), source, sourceSnapshot: JSON.stringify(source) }
assert.equal(criteriaContextUnchanged(ctx), true)
assert.equal(criteriaContextUnchanged({ ...ctx, projectNo: 'B' }), false)
assert.equal(criteriaContextUnchanged({ ...ctx, group: { ...group } }), false)
assert.equal(criteriaContextUnchanged({ ...ctx, allowed: false }), false)
source.fileName = 'B.pdf'
assert.equal(criteriaContextUnchanged(ctx), false)
source.fileName = 'A.pdf'; group.criteria.scoreLow = 50
assert.equal(criteriaContextUnchanged(ctx), false)
console.log('Delayed criteria extraction cannot write into a changed project, group or protocol')
