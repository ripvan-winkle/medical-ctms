import assert from 'node:assert/strict'
import { visitRuleUsage } from '../../src/utils/visitRuleUsage.js'

const rule = { projectNo: 'A', version: 'V2', group: '治疗期', visit: '复查' }
const base = { projectNo: 'A', version: 'V2', visitGroup: '治疗期', visitName: '复查', unplanned: false }
const visits = [base, { ...base, projectNo: 'B' }, { ...base, version: 'V1' }, { ...base, visitGroup: '随访期' }, { ...base, unplanned: true }]
assert.equal(visitRuleUsage(visits, rule), 1)
console.log('Visit rule counts exclude other projects, versions, groups and unplanned visits')
