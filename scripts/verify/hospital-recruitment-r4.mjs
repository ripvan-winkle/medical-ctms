import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createPrescreenDraftMiddleware } from '../../server/prescreenDraft.js'
import { fixtureQueryDraft } from '../../server/prescreenFixtures.js'
import { createPrescreenTaskProvenance } from '../../server/prescreenTaskProvenance.js'
import { prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'
import { PRESCREEN_DATE } from '../../src/data/recruitmentPrescreenCases.js'
import { QUERY_DRAFT_CONTRACT, QUERY_DRAFT_EXAMPLE, summarizeQueryDraft, toQueryCondition, validateQueryDraft } from '../../src/utils/prescreenQueryDraft.js'
import { PRESCREEN_DRAFT_PATH } from '../../src/utils/prescreenDraftContract.js'
import { recruitmentClauseLabel, createRecruitmentCondition } from '../../src/utils/hospitalRecruitmentConditions.js'
import { runRecruitmentConditions } from '../../src/utils/recruitmentPrescreen.js'
import { annotatedFacts, compareFactDraft } from '../../src/utils/prescreenFactsContract.js'
import { readPrescreenTask, writePrescreenTask } from '../../src/utils/hospitalRecruitmentSavedTask.js'

const q1 = '纳入18至65周岁、患有二型糖尿病的女性；排除本人有高血压史者。'
const q2 = '仅纳入18至65周岁的女性，确诊二型糖尿病；排除本人有高血压史'
const q3 = '纳入18至65周岁、患有二型糖尿病的男性；排除本人有高血压史者'
const fields = draft => draft.clauses.map(({field, direction, subject, operator, value}) => [field, direction, subject, operator, value]).sort()
const toConditions = draft => draft.clauses.map((clause, i) => toQueryCondition(clause, `r4-${i}`, 'ai-fixture'))
const locate = (text, spans) => spans.forEach(({ start, end, quote }) => assert.equal(text.slice(start, end), quote))
function checked(text, payload = fixtureQueryDraft(text)) {
  const draft = validateQueryDraft(payload, text)
  assert(draft, text)
  locate(text, [...draft.clauses, ...draft.issues])
  assert.deepEqual(summarizeQueryDraft(text, draft), draft)
  return draft
}
const standard = checked(q1)
assert.equal(standard.status, 'draft', 'Q1')
assert.deepEqual(standard.clauses.map(item => item.quote), ['纳入18至65周岁', '患有二型糖尿病', '女性', '排除本人有高血压史'])
assert.deepEqual(fields(standard), [
  ['age','include','self','betweenInclusive',[18,65]],
  ['diabetes','include','self','history','yes'],
  ['hypertension','exclude','self','history','yes'],
  ['sex','include','self','equals','female']
])
assert.deepEqual(fields(checked(q2)), fields(standard), 'Q2')
const male = fields(checked(q3))
assert.deepEqual(male, fields(standard).map(row => row[0] === 'sex' ? [...row.slice(0,4), 'male'] : row), 'Q3')
const disease = (quote, value, subject = 'self') => ({ field: 'diabetes', direction: 'include', subject, operator: 'history', value, quote })
for (const [word, value] of [['有','yes'],['无','no']]) {
  const quote = `纳入本人${word}二型糖尿病史`
  assert.deepEqual(fields(checked(quote, { clauses: [disease(quote, value)], issues: [] })), [['diabetes','include','self','history',value]], 'Q4')
}
const caseOf = id => prescreenCasesV2.find(item => item.id === `PS-SYN-${id}`)
const bpCases = [caseOf('07'), caseOf('01'), caseOf('08')]
for (const [word, expected] of [['有',['conflict','met','pending']],['无',['met','conflict','pending']]]) {
  const conditions = toConditions(checked(`排除本人${word}高血压史`))
  const clauses = runRecruitmentConditions(bpCases, conditions).map(row => row.clauses[0])
  assert.deepEqual(clauses.map(item => item.outcome), expected, 'Q5')
  assert.deepEqual(clauses.map(item => recruitmentClauseLabel(conditions[0].zone, item.outcome)), word === '有'
    ? ['排除项命中','排除项未命中','证据不足'] : ['排除项未命中','排除项命中','证据不足'])
}
const familyRow = runRecruitmentConditions([caseOf('05')], [toConditions(standard)[1]])[0]
assert.equal(familyRow.outcome, 'pending', 'Q6')
assert.match(familyRow.clauses[0].reason, /归属不同/)
const source = familyRow.records[0]
const annotation = annotatedFacts(source)
const familyFact = annotation.find(item => item.field === 'diabetes')
assert.deepEqual([familyFact.subject,familyFact.value], ['family','yes'])
assert(compareFactDraft(source, annotation).every(item => item.match === 'same'))
assert.deepEqual(runRecruitmentConditions([caseOf('05')], [toConditions(standard)[1]])[0], familyRow, 'Q13 read-only fact comparison')
for (const quote of ['纳入有二型糖尿病家族史', '母亲患有二型糖尿病']) {
  const text = quote + '的女性'
  const [actual] = checked(text, { clauses: [disease(quote,'yes','family'), standard.clauses[2]].map(({start,end,...item})=>item), issues: [] }).clauses
  assert.equal(actual.subject, 'family', 'Q7')
  assert.equal(checked(text, { clauses: [disease(quote,'yes'), { ...standard.clauses[2], start: quote.length+1, end: text.length }], issues: [] }).status, 'needs_clarification')
}
for (const text of ['排除18至65周岁','排除女性','疑似二型糖尿病','近期控制良好','糖尿病或高血压','18至65周岁，不含端点']) {
  const result = checked(text, { clauses: [], issues: [] })
  assert.equal(result.status, 'needs_clarification', text)
  assert.equal(result.clauses.length, 0, text)
}

const raw = fixtureQueryDraft(q1)
const mutate = (index, patch) => ({ clauses: raw.clauses.map((item, i) => i === index ? { ...item, ...patch } : item), issues: [] })
const scenarios = [
  [mutate(0,{value:[18,64]}),'纳入18至65周岁'],
  [mutate(3,{value:'no'}),'排除本人有高血压史'],
  [mutate(2,{subject:'family'}),'患有二型糖尿病'],
  [mutate(3,{direction:'include'}),'排除本人有高血压史'],
  [mutate(0,{start:1,end:10}),'纳入18至65周岁'],
  [mutate(0,{quote:'18至65周岁'}),'纳入18至65周岁'],
  [mutate(2,{quote:'患有二型糖尿病的女性'}),'患有二型糖尿病'],
  [{clauses:raw.clauses.slice(0,-1), issues:[]}, '排除本人有高血压史'],
  [{clauses:[...raw.clauses,raw.clauses[2]], issues:[]}, '患有二型糖尿病']
]
for (const [payload, quote] of scenarios) {
  const rejected = checked(q1, payload)
  assert.equal(rejected.status, 'needs_clarification', 'Q10')
  assert(rejected.issues.some(item => item.quote === quote))
}
for (const patch of [{start:11},{value:'no'},{subject:'family'},{direction:'exclude'},{quote:'确诊二型糖尿病'}]) {
  const clauses = standard.clauses.map((item,i) => i === 1 ? { ...item, ...patch } : item)
  assert.equal(summarizeQueryDraft(q1,{ ...standard, clauses }), null, 'Q10 wire validation')
}

const parsed = toConditions(standard)
const manual = [
  { ...createRecruitmentCondition('age', 'r4-0'), value:{min:18,max:65}, zone:'include' },
  { ...createRecruitmentCondition('diabetes', 'r4-1'), zone:'include' },
  { ...createRecruitmentCondition('sex', 'r4-2'), zone:'include' },
  { ...createRecruitmentCondition('hypertension', 'r4-3'), zone:'exclude' }
]
const counts = rows => ['met','conflict','pending'].map(outcome => rows.filter(row => row.outcome === outcome).length)
const results = runRecruitmentConditions(prescreenCasesV2, parsed)
assert.deepEqual(results, runRecruitmentConditions(prescreenCasesV2, manual), 'Q11 all cases and all clauses')
const [year,month,day] = PRESCREEN_DATE.split('-')
const boundaryCases = [17,18,65,66].map(age => ({ id: String(age), records: [{
  id: `boundary-${age}`, date: PRESCREEN_DATE, sections: [{ location: '合成边界', text: '合成出生日期', facts: [
    { field: 'birthDate', subject: 'self', value: `${Number(year)-age}-${month}-${day}` }
  ] }]
}] }))
assert.deepEqual(runRecruitmentConditions(boundaryCases, [parsed[0]]).map(row => row.outcome), ['conflict','met','met','conflict'])
const defaultDraft = checked(QUERY_DRAFT_EXAMPLE)
assert.deepEqual(counts(runRecruitmentConditions(prescreenCasesV2, toConditions(defaultDraft))), [5,8,7], 'Q12')
const memory = new Map()
const storage = { getItem: k => memory.get(k) ?? null, setItem: (k,v) => memory.set(k,v) }
const trace = { requestId: 'r4-fixture', mode: 'fixture' }
const provenance = createPrescreenTaskProvenance(() => 100)
const snapshot = { conditions: parsed, queue:'pending', trace }
provenance.remember('r4', standard, trace)
assert(provenance.verify('r4', snapshot))
assert.equal(provenance.verify('other', snapshot), null)
const incompleteTrace = { requestId: 'r4-incomplete', mode: 'fixture' }
provenance.remember('r4', { ...standard, status: 'needs_clarification', issues: [{ reason: 'ambiguous' }] }, incompleteTrace)
assert.equal(provenance.verify('r4', { ...snapshot, trace: incompleteTrace }), null)
assert.equal(writePrescreenTask(storage,'r4',snapshot), 'ready')
const restored = readPrescreenTask(storage,'r4').task
assert.deepEqual(restored.conditions.map(({ excerpt }) => excerpt.quote), standard.clauses.map(({quote}) => quote))
assert.deepEqual(counts(runRecruitmentConditions(prescreenCasesV2, restored.conditions)), counts(results))
assert(provenance.verify('r4', { ...snapshot, conditions: restored.conditions }, restored))
const edited = { ...parsed[0], value:{min:18,max:40}, source:'edited' }
assert.equal(writePrescreenTask(storage,'r4',{ ...snapshot, conditions:[edited,...parsed.slice(1)] }), 'ready')
assert.equal(readPrescreenTask(storage,'r4').task.conditions[0].source,'edited')
assert.equal(writePrescreenTask(storage,'r4',{ ...snapshot, conditions:toConditions(defaultDraft) }), 'ready', 'previous contract task remains valid')

let injected = raw
const middleware = createPrescreenDraftMiddleware({
  env: { CTMS_PRESCREEN_API_KEY:'mock-key', CTMS_PRESCREEN_BASE_URL:'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  fetcher: async () => Response.json({ choices: [{ message:{ content:JSON.stringify(injected) } }] }),
  log() {}
})
const server = createServer((req,res) => middleware(req,res,() => res.writeHead(404).end()))
server.listen(0,'127.0.0.1')
await once(server,'listening')
try {
  const url = `http://127.0.0.1:${server.address().port}${PRESCREEN_DRAFT_PATH}`
  for (const [payload, expected] of [[raw,'draft'], ...scenarios.map(([item])=>[item,'needs_clarification'])]) {
    injected = payload
    const reply = await fetch(url,{ method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text:q1,contract:QUERY_DRAFT_CONTRACT,source:'model'}) })
    const body = await reply.json()
    assert.equal(body.draft.status,expected)
    assert.deepEqual(summarizeQueryDraft(q1,body.draft),body.draft)
  }
} finally { await new Promise(resolve => server.close(resolve)) }
console.log('R4 Q1–Q13 deterministic checks passed; Q1 frozen cohort', counts(results).join('/'))
