import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createPrescreenDraftMiddleware } from '../../server/prescreenDraft.js'
import { FIXTURE_PARAPHRASE, fixtureQueryDraft } from '../../server/prescreenFixtures.js'
import { QUERY_DRAFT_CONTRACT, QUERY_DRAFT_EXAMPLE, summarizeQueryDraft, toQueryCondition, validateQueryDraft } from '../../src/utils/prescreenQueryDraft.js'
import { PRESCREEN_DRAFT_PATH } from '../../src/utils/prescreenDraftContract.js'
import { runRecruitmentConditions } from '../../src/utils/recruitmentPrescreen.js'
import { prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'

const example = QUERY_DRAFT_EXAMPLE
const owner = fixtureQueryDraft(example)
const evaluate = clauses => runRecruitmentConditions(prescreenCasesV2, clauses.map((c, index) => toQueryCondition(c, String(index), 'ai')))
const counts = rows => ['met', 'conflict', 'pending'].map(status => rows.filter(item => item.outcome === status).length)
const [age, sex, diabetes, bp] = owner.clauses
function expectDraft(payload, text, reason, size) {
  const result = validateQueryDraft(payload, text)
  assert.equal(result.status, reason ? 'needs_clarification' : 'draft', text)
  if (reason) assert(result.issues.some(issue => issue.reason === reason), JSON.stringify(result))
  assert.equal(result.clauses.length, size, text)
  for (const span of [...result.clauses, ...result.issues]) assert.equal(text.slice(span.start, span.end), span.quote)
  assert.deepEqual(summarizeQueryDraft(text, result), result)
  return result
}
const spokenText = '我要20-45周岁的女性 拥有二型糖尿病不含有高血压的患者'
const spokenClauses = [{ ...age, quote: '20-45周岁' }, sex, diabetes, bp]
const spoken = { clauses: spokenClauses, issues: [] }
const spokenVariants = [
  spokenText,
  '我要20-45周岁的女性拥有二型糖尿病不含有高血压的患者',
  '我要20-45周岁的女性、拥有二型糖尿病；不含有高血压的患者',
  '我要20-45周岁的女性并拥有二型糖尿病且不含有高血压的患者',
  '20-45周岁的女性和拥有二型糖尿病以及不含有高血压'
]
for (const text of spokenVariants) {
  const result = expectDraft(spoken, text, null, 4)
  assert.deepEqual(result.clauses.map(clause => clause.quote), spokenClauses.map(clause => clause.quote))
  assert.deepEqual(counts(evaluate(result.clauses)), [5, 8, 7])
}
const omittedAdjacent = { clauses: spokenClauses.slice(0, -1), issues: [] }
assert.deepEqual(expectDraft(omittedAdjacent, spokenText, 'omitted', 3).issues.map(issue => issue.quote), [bp.quote])
const reversedAdjacent = { clauses: [...omittedAdjacent.clauses, { ...bp, value: 'no' }], issues: [] }
assert.deepEqual(expectDraft(reversedAdjacent, spokenText, 'mismatch', 3).issues.map(issue => issue.quote), [bp.quote])
expectDraft(spoken, spokenText.replace('糖尿病不含有', '糖尿病或不含有'), 'unsupported', 0)
expectDraft(spoken, spokenText.replace('周岁的女性', '周岁的女性并且不含端点，'), 'unsupported', 3)
expectDraft(spoken, spokenText.replace('拥有二型糖尿病', '可能拥有二型糖尿病'), 'ambiguous', 0)

const adjacentFamily = '女性母亲确诊二型糖尿病不含有高血压'
const correctFamily = { ...diabetes, quote: '母亲确诊二型糖尿病', subject: 'family' }
const familyDraft = expectDraft({ clauses: [sex, correctFamily, bp], issues: [] }, adjacentFamily, null, 3)
assert.equal(familyDraft.clauses[1].subject, 'family')
expectDraft({ clauses: [sex, { ...correctFamily, subject: 'self', quote: '确诊二型糖尿病' }, bp], issues: [] },
  adjacentFamily, 'mismatch', 2)
expectDraft({ clauses: [sex, correctFamily, { ...bp, subject: 'family' }], issues: [] }, adjacentFamily, 'mismatch', 2)

const standard = expectDraft(owner, example, null, 4)
assert.deepEqual(counts(evaluate(standard.clauses)), [5, 8, 7])
assert.deepEqual(counts(evaluate([{ ...standard.clauses[0], value: [20, 50] }, ...standard.clauses.slice(1)])), [6, 6, 8])
assert.deepEqual(counts(evaluate(expectDraft(fixtureQueryDraft(FIXTURE_PARAPHRASE), FIXTURE_PARAPHRASE, null, 4).clauses)), [5, 8, 7])
const one = expectDraft({ clauses: [sex], issues: [] }, '女性', null, 1)
assert.deepEqual(counts(evaluate(one.clauses)), [19, 1, 0])
assert(evaluate(one.clauses).every(item => item.clauses.length === 1 && item.clauses[0].key === 'sex'))
const family = '母亲确诊二型糖尿病，近期控制良好'
assert.equal(expectDraft(fixtureQueryDraft(family), family, 'ambiguous', 1).clauses[0].subject, 'family')
expectDraft({ clauses: [{ ...diabetes, quote: '确诊二型糖尿病' }], issues: [] }, family, 'mismatch', 0)
expectDraft({ clauses: [{ ...diabetes, quote: '母亲确诊二型糖尿病' }], issues: [] }, family, 'mismatch', 0)
expectDraft({ clauses: [age, sex, diabetes], issues: [] }, example, 'omitted', 3)
expectDraft({ clauses: [age, sex, diabetes, { ...bp, value: 'no' }], issues: [] }, example, 'mismatch', 3)
expectDraft({ clauses: [{ ...bp, quote: '患有高血压' }], issues: [] }, '患有高血压', 'unsupported', 0)
expectDraft({ clauses: [age, sex], issues: [] }, '20–45周岁，不含两端，女性', 'unsupported', 1)
expectDraft({ clauses: [age], issues: [] }, '20–45周岁（不含端点）', 'unsupported', 0)
expectDraft({ clauses: [age, sex], issues: [] }, '20–45周岁，上界和下界均不包含，女性', 'unsupported', 1)
expectDraft({ clauses: [age, sex], issues: [] }, '20–45周岁或女性', 'unsupported', 0)
expectDraft({ clauses: [sex, { ...sex, quote: '男性', value: 'male' }], issues: [] }, '女性，男性', 'conflict', 2)
assert.equal(validateQueryDraft({ clauses: [sex, age], issues: [] }, '女性'), null)
assert.equal(validateQueryDraft({ clauses: [sex], issues: [{ reason: 'ambiguous', quote: '女性' }] }, '女性'), null)
assert.equal(summarizeQueryDraft(example, { ...standard, clauses: [{ ...age, value: [20, 50] }, ...standard.clauses.slice(1)] }), null)

async function locally(env, fetcher, check, providerPolicy = {}) {
  const logs = []
  const middleware = createPrescreenDraftMiddleware({ env, fetcher, log: item => logs.push(JSON.parse(item)), ...providerPolicy })
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  try {
    await check(async (text = example, source = 'model') => {
      const response = await fetch(origin + PRESCREEN_DRAFT_PATH, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
        body: JSON.stringify({ text, contract: QUERY_DRAFT_CONTRACT, source })
      })
      return [response.status, await response.json()]
    }, logs)
  } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

const noProvider = () => assert.fail('No provider call expected')
await locally({}, noProvider, async (post, logs) => {
  const [status, body] = await post()
  assert.equal(status, 503)
  assert.equal(body.code, 'no_key')
  const [fixedStatus, fixed] = await post(example, 'fixed')
  assert.equal(fixedStatus, 200)
  assert.deepEqual(fixed.draft, standard)
  assert.equal(fixed.trace.mode, 'fixture')
  assert.equal(fixed.trace.model, 'ctms-fixture-v2')
  assert.equal(fixed.trace.provider, undefined)
  assert.equal(logs[1].requestId, fixed.trace.requestId)
})
for (const [env, status, code] of [
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FIXTURE: 'timeout', CTMS_PRESCREEN_TIMEOUT_MS: '250' }, 504, 'timeout'],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FIXTURE: 'invalid' }, 502, 'invalid_output'],
  [{ CTMS_PRESCREEN_MODE: 'ollama' }, 503, 'config'],
  [{ DASHSCOPE_API_KEY: 'fixture-key', CTMS_PRESCREEN_BASE_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    CTMS_PRESCREEN_MODEL: 'another-model' }, 503, 'config'],
  [{ CTMS_PRESCREEN_API_KEY: 'fixture-key', CTMS_PRESCREEN_BASE_URL: 'https://example.invalid/v1' }, 503, 'config']
]) {
  await locally(env, noProvider, async post => {
    const [actual, body] = await post()
    assert.equal(actual, status)
    assert.equal(body.code, code)
    assert.equal((await post(example, 'fixed'))[0], 200)
  })
}
const env = { DASHSCOPE_API_KEY: 'fixture-key', CTMS_PRESCREEN_BASE_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1' }
for (const [text, response, reason, size] of [
  [example, owner, null, 4],
  [spokenText, spoken, null, 4],
  [spokenText, omittedAdjacent, 'omitted', 3],
  [spokenText, reversedAdjacent, 'mismatch', 3],
  [FIXTURE_PARAPHRASE, fixtureQueryDraft(FIXTURE_PARAPHRASE), null, 4],
  ['女性', { clauses: [sex], issues: [] }, null, 1],
  [example, { clauses: [age, sex, diabetes], issues: [] }, 'omitted', 3],
  [example, { clauses: [age, sex, diabetes, { ...bp, value: 'no' }], issues: [] }, 'mismatch', 3],
  [family, fixtureQueryDraft(family), 'ambiguous', 1],
  [family, { clauses: [{ ...diabetes, quote: '母亲确诊二型糖尿病' }], issues: [] }, 'mismatch', 0],
  ['20–45周岁，不含端点', { clauses: [age], issues: [] }, 'unsupported', 0]
]) {
  let calls = 0
  await locally(env, (url, options) => {
    calls++
    assert.equal(url.href, 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions')
    assert.equal(options.headers.Authorization, 'Bearer fixture-key')
    assert.equal(options.redirect, 'error')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'qwen3.8-flash')
    assert.equal(body.reasoning_effort, 'none')
    assert.deepEqual(body.response_format, { type: 'json_object' })
    assert.match(body.messages[0].content, /JSON/)
    assert.equal(body.messages[1].content, text)
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(response) } }] }))
  }, async (post, logs) => {
    const [status, body] = await post(text)
    assert.equal(status, 200)
    assert.deepEqual(body.draft, expectDraft(response, text, reason, size))
    assert.equal(body.trace.provider, 'qwen')
    assert.equal(body.trace.requestId, logs[0].requestId)
    assert.equal(body.trace.model, 'qwen3.8-flash')
    assert.equal(calls, 1)
    assert(!JSON.stringify(logs).includes(text) && !JSON.stringify(body).includes('fixture-key'))
    if (text === spokenText && process.argv.includes('--evidence')) {
      console.log(JSON.stringify({
        mode: 'local-injected-provider-response', trace: logs[0], input: text, status: body.draft.status,
        clauses: body.draft.clauses, issues: body.draft.issues,
        queues: reason ? null : counts(evaluate(body.draft.clauses))
      }))
    }
  })
}
const ollamaEnv = { CTMS_PRESCREEN_MODE: 'ollama', CTMS_PRESCREEN_OLLAMA_MODEL: 'devstral:latest' }
const loopbackCalls = []
await locally(ollamaEnv, (url, options) => {
  loopbackCalls.push(url)
  if (url === 'http://127.0.0.1:11434/api/tags') {
    return Response.json({ models: [{ model: 'devstral:latest', details: { format: 'gguf' }, size: 42 }] })
  }
  assert.equal(url, 'http://127.0.0.1:11434/api/chat')
  assert.equal(options.redirect, 'error')
  const body = JSON.parse(options.body)
  assert.equal(body.model, 'devstral:latest')
  assert.match(body.messages[0].content, /不含有高血压/)
  assert.equal(body.messages[1].content, example)
  return Response.json({ done: true, message: { content: JSON.stringify(owner) } })
}, async post => {
  const [status, body] = await post()
  assert.equal(status, 200)
  assert.deepEqual(body.draft, standard)
  assert.equal(body.trace.mode, 'live')
  assert.equal(body.trace.provider, 'ollama')
  assert.deepEqual(loopbackCalls, ['http://127.0.0.1:11434/api/tags', 'http://127.0.0.1:11434/api/chat'])
  assert.equal((await post(example, 'fixed'))[0], 200)
  assert.equal(loopbackCalls.length, 2)
})
await locally(ollamaEnv, noProvider, async post => {
  const [status, body] = await post()
  assert.equal(status, 503)
  assert.equal(body.code, 'config')
}, { qwenOnly: true })
console.log('Hospital recruitment R2: partial drafts, grounded semantics, fixed responses, injected Qwen and loopback-only Ollama passed')
