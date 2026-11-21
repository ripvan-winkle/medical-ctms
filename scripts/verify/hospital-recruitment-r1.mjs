import assert from 'node:assert/strict'
import { ROLE_LIST, canView } from '../../src/data/roleMenuMatrix.js'
import { getFilteredPlatformNav } from '../../src/data/modules.js'
import { recruitmentMenuRoles } from '../../src/data/sidebarMenus.js'
import { normalizeHospitalRecruitmentRoute, resolveGuard } from '../../src/router/permissionGuard.js'
import { roleChangeDestination } from '../../src/utils/roleTransition.js'
import { prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'
import {
  createRecruitmentCondition, recruitmentConditionGroups, recruitmentConditionSignature,
  recruitmentExample, validateRecruitmentConditions
} from '../../src/utils/hospitalRecruitmentConditions.js'
import { FIXED_PRESCREEN_RULES, runRecruitmentConditions, runSyntheticPrescreen } from '../../src/utils/recruitmentPrescreen.js'

let serial = 0
const create = field => createRecruitmentCondition(field, String(++serial))
const { included, excluded } = recruitmentExample(create)
const group = recruitmentConditionGroups(included, excluded)
const evaluate = conditions => runRecruitmentConditions(prescreenCasesV2, conditions)
const counts = results => ['met', 'conflict', 'pending'].map(value => results.filter(row => row.outcome === value).length)
const standard = evaluate(group)
const legacy = runSyntheticPrescreen(prescreenCasesV2, FIXED_PRESCREEN_RULES)
assert.deepEqual(standard.map(row => ({ ...row, clauses: row.clauses.map(({ conditionId, ...clause }) => clause) })), legacy)
assert.deepEqual(counts(standard), [5, 8, 7])
assert.deepEqual([1, 2].map(index => standard[index - 1].outcome), ['met', 'met'])
assert.equal(standard[3].outcome, 'conflict')
assert.match(standard[3].clauses[0].reason, /46/)
assert.equal(standard[6].outcome, 'conflict')
assert.equal(standard[7].outcome, 'pending')
assert.match(standard[7].records.flatMap(record => record.sections).map(section => section.text).join(' '), /血压/)
assert.deepEqual(standard[7].clauses.find(clause => clause.key === 'hypertension').evidence, [])
const age50 = [{ ...group[0], value: { min: 20, max: 50 } }, ...group.slice(1)]
const updated = evaluate(age50)
assert.deepEqual(counts(updated), [6, 6, 8])
assert.equal(updated[3].outcome, 'met')
assert.equal(updated[7].outcome, 'pending')
assert.equal(updated[6].outcome, 'conflict')
assert.deepEqual(evaluate(group), standard)

const single = evaluate([group[1]])
assert(single.every(row => row.clauses.length === 1 && row.clauses[0].key === 'sex'))
assert.deepEqual(single.map(row => row.outcome), standard.map(row => row.clauses[1].outcome))
const reordered = [...group].reverse()
assert.equal(recruitmentConditionSignature(group), recruitmentConditionSignature(reordered))
assert.deepEqual(evaluate(reordered).map(row => [row.id, row.outcome]), standard.map(row => [row.id, row.outcome]))
assert.notEqual(recruitmentConditionSignature(group), recruitmentConditionSignature(age50))
assert.notEqual(recruitmentConditionSignature([group[1]]), recruitmentConditionSignature([{ ...group[1], zone: 'exclude' }]))
assert(!validateRecruitmentConditions([group[2], { ...group[2], subject: 'family', value: 'no' }]))
for (const invalid of [[], [{ ...group[0], value: { min: 51, max: 50 } }],
  [{ ...group[0], value: { min: 21.5, max: 45 } }],
  [group[1], { ...group[1], zone: 'exclude' }],
  [group[0], { ...group[0], zone: 'exclude', value: { min: 0, max: 30 } }, { ...group[0], zone: 'exclude', value: { min: 31, max: 120 } }]]) {
  assert(validateRecruitmentConditions(invalid))
  assert.deepEqual(evaluate(invalid), [])
}

const oldPaths = [
  { path: '/recruitment', query: {} },
  { path: '/recruitment', query: { view: 'screening', detail: 'recruitment-prescreen' } },
  { path: '/recruitment', query: { view: 'screening', detail: 'recruitment-evidence-demo' } },
  { path: '/Recruitment/', query: { view: 'audit', detail: 'recruitment-query-case', record: 'PS-SYN-01' } }
]
for (const role of [...ROLE_LIST, ...recruitmentMenuRoles.screening, '安全审计员', '医学部', null]) {
  const access = ROLE_LIST.includes(role) ? canView('recruitment.screening', role) : recruitmentMenuRoles.screening.includes(role)
  assert.equal(getFilteredPlatformNav(role).some(item => item.key === 'recruitment'), access, role)
  for (const route of oldPaths) {
    assert.equal(resolveGuard(route, { role }) === true, access, role)
    assert.equal(roleChangeDestination(route, role) === null, access, role)
  }
}
assert.equal(normalizeHospitalRecruitmentRoute(oldPaths[0]), null)
assert.deepEqual(normalizeHospitalRecruitmentRoute(oldPaths[1]).query, { detail: 'recruitment-prescreen' })
assert.deepEqual(normalizeHospitalRecruitmentRoute(oldPaths[2]).query, { detail: 'recruitment-evidence-demo' })
assert.deepEqual(normalizeHospitalRecruitmentRoute(oldPaths[3]).query, { detail: 'recruitment-query-case', record: 'PS-SYN-01' })
assert.deepEqual(normalizeHospitalRecruitmentRoute({ path: '/recruitment', query: { view: 'protocol', detail: 'old-detail' } }).query, {})
assert.equal(normalizeHospitalRecruitmentRoute({ path: '/workspace/1/recruitment', query: { view: 'review' } }), null)
console.log('Hospital recruitment R1 verifies optional and conflicting conditions, legacy parity, three outcomes, and route access')
