import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createPrescreenFactsMiddleware } from '../../server/prescreenFacts.js'
import { prescreenCases } from '../../src/data/recruitmentPrescreenCases.js'
import { PRESCREEN_CASE_VERSION_V2, prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'
import { annotatedFacts, compareFactDraft, PRESCREEN_FACTS_PATH, validateFactDraft } from '../../src/utils/prescreenFactsContract.js'
import { FIXED_PRESCREEN_RULES, runSyntheticPrescreen } from '../../src/utils/recruitmentPrescreen.js'

const expected = {
  met: [1, 2, 12, 13, 17],
  conflict: [3, 4, 7, 10, 11, 14, 15, 16],
  pending: [5, 6, 8, 9, 18, 19, 20]
}
const caseId = n => `PS-SYN-${String(n).padStart(2, '0')}`
const run = rules => runSyntheticPrescreen(prescreenCasesV2, rules)
const evaluated = run(FIXED_PRESCREEN_RULES)
assert.deepEqual(prescreenCasesV2.slice(0, 11), prescreenCases)
assert.deepEqual(evaluated, run({ ...FIXED_PRESCREEN_RULES }))
assert.equal(evaluated.length, 20)
assert.equal(new Set(evaluated.map(item => item.id)).size, 20)
for (const [outcome, cases] of Object.entries(expected)) {
  assert.deepEqual(evaluated.filter(item => item.outcome === outcome).map(item => item.id), cases.map(caseId))
}
const find = (n, results = evaluated) => results.find(item => item.id === caseId(n))
const clause = (n, field) => find(n).clauses.find(item => item.key === field)
assert.deepEqual([1, 2, 3, 4, 12, 13].map(n => clause(n, 'age').reason), [20, 45, 19, 46, 20, 45].map(n => `预筛日周岁 ${n}`))
assert.equal(clause(14, 'hypertension').outcome, 'pending')
assert.equal(clause(14, 'hypertension').evidence.length, 2)
assert.equal(clause(15, 'diabetes').outcome, 'pending')
assert.equal(clause(16, 'diabetes').evidence[0].subject, 'self')
assert.equal(clause(17, 'hypertension').outcome, 'met')
assert.equal(clause(18, 'hypertension').evidence[0].subject, 'family')
assert.equal(clause(19, 'diabetes').outcome, 'pending')
assert.equal(clause(8, 'hypertension').evidence.length, 0)
assert.equal(clause(20, 'age').outcome, 'pending')
assert.equal(clause(20, 'hypertension').evidence[0].value, 'suspected')
const edited = run({ ...FIXED_PRESCREEN_RULES, maxAge: 50 })
assert.equal(find(4, edited).outcome, 'met')
assert.equal(find(14, edited).outcome, 'pending')
assert.equal(find(7, edited).outcome, 'conflict')
assert.deepEqual(Object.keys(expected).map(outcome => edited.filter(item => item.outcome === outcome).length), [6, 6, 8])

const recordIds = new Set()
for (const candidate of prescreenCasesV2) {
  for (const record of candidate.records) {
    assert.ok(!recordIds.has(record.id))
    recordIds.add(record.id)
    assert.match(record.date, /^2026-11-\d{2}$/)
    const facts = annotatedFacts(record)
    assert.deepEqual(validateFactDraft({ facts }, record), facts)
    assert.ok(compareFactDraft(record, facts).every(item => item.match === 'same'))
  }
}
const [original, supplement] = find(19).records
const firstFacts = annotatedFacts(original)
const secondFacts = annotatedFacts(supplement)
assert.equal(validateFactDraft({ facts: secondFacts }, original), null)
assert.equal(validateFactDraft({ facts: [{ ...secondFacts[0], quote: '明确否认二型糖尿病' }] }, supplement), null)
assert.equal(validateFactDraft({ facts: [{ ...secondFacts[0], section: 2 }] }, supplement), null)
assert.equal(validateFactDraft({ facts: [...secondFacts, ...secondFacts] }, supplement), null)
assert.equal(validateFactDraft({ facts: [{ ...secondFacts[0], subject: 'unknown' }] }, supplement), null)
const altered = [{ ...firstFacts[0], value: '1985-04-15' }, { ...firstFacts[2], subject: 'family' }]
assert.deepEqual(compareFactDraft(original, altered).map(item => item.match), ['different', 'extra', 'missing', 'missing', 'missing'])
assert.deepEqual(run(FIXED_PRESCREEN_RULES), evaluated, 'comparison does not change rule inputs')

const request = { version: PRESCREEN_CASE_VERSION_V2, caseId: caseId(19), recordId: supplement.id }
async function locally(options, check) {
  const logs = []
  const middleware = createPrescreenFactsMiddleware({ ...options, log: line => logs.push(JSON.parse(line)) })
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const post = async (body = request) => {
    const res = await fetch(origin + PRESCREEN_FACTS_PATH, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body)
    })
    return [res.status, await res.json()]
  }
  try { await check(post, logs) } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}
await locally({ env: { CTMS_PRESCREEN_MODE: 'fixture' } }, async (post, logs) => {
  const [status, payload] = await post()
  assert.equal(status, 200)
  assert.equal(payload.trace.mode, 'fixture')
  assert.equal(payload.version, request.version)
  assert.equal(payload.caseId, request.caseId)
  assert.equal(payload.recordId, request.recordId)
  assert.deepEqual(payload.facts, secondFacts)
  assert.equal(logs[0].event, 'prescreen_facts')
  assert.equal(logs[0].requestId, payload.trace.requestId)
  assert.deepEqual(Object.keys(logs[0]).sort(), ['elapsedMs', 'event', 'mode', 'promptVersion', 'requestId', 'status'])
  for (const invalid of [
    { ...request, text: 'unapproved' },
    { ...request, version: 'CTMS-PRESCREEN-SYNTH-1' },
    { ...request, caseId: caseId(1) },
    { ...request, caseId: 'PS-HOLD-01', recordId: 'PS-HOLD-01-R1' }
  ]) assert.equal((await post(invalid))[0], 400)
})
for (const [env, status, error] of [
  [{}, 503, 'no_key'],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FACT_FIXTURE: 'timeout', CTMS_PRESCREEN_TIMEOUT_MS: '250' }, 504, 'timeout'],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FACT_FIXTURE: 'invalid' }, 502, 'invalid_output'],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FACT_FIXTURE: 'bad-source' }, 502, 'invalid_output']
]) await locally({ env, fetcher: () => assert.fail('No provider access') }, async post => {
  const [code, payload] = await post()
  assert.equal(code, status)
  assert.equal(payload.code, error)
  assert.equal(payload.facts, undefined)
})
const fakeKey = 'ctms-test-fake-key'
const live = {
  CTMS_PRESCREEN_MODE: 'live', CTMS_PRESCREEN_API_KEY: fakeKey,
  CTMS_PRESCREEN_MODEL: 'injected-fixture', CTMS_PRESCREEN_BASE_URL: 'https://example.invalid/v1'
}
await locally({ env: live, fetcher: (url, options) => {
  assert.equal(url.href, 'https://example.invalid/v1/chat/completions')
  assert.equal(options.headers.Authorization, `Bearer ${fakeKey}`)
  const requestBody = JSON.parse(options.body)
  assert.deepEqual(JSON.parse(requestBody.messages[1].content), {
    sections: [{ section: 1, text: supplement.sections[0].text }]
  })
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ facts: secondFacts }) } }] }))
} }, async (post, logs) => {
  const [status, body] = await post()
  assert.equal(status, 200)
  assert.deepEqual(body.facts, secondFacts)
  assert.ok(!JSON.stringify([body, logs]).includes(fakeKey))
})
console.log('20 active cases, deterministic three outcomes, single-record facts and isolated failure modes passed')
