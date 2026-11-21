import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { createPrescreenDraftMiddleware } from '../../server/prescreenDraft.js'
import { fixtureDraft, FIXTURE_PARAPHRASE } from '../../server/prescreenFixtures.js'
import { FIXED_PRESCREEN_TEXT, prescreenCases } from '../../src/data/recruitmentPrescreenCases.js'
import { conditionInputError, PRESCREEN_DRAFT_PATH, validateConditionDraft } from '../../src/utils/prescreenDraftContract.js'
import { FIXED_PRESCREEN_RULES, runSyntheticPrescreen } from '../../src/utils/recruitmentPrescreen.js'

const sample = FIXED_PRESCREEN_TEXT
for (const text of [sample, FIXTURE_PARAPHRASE]) {
  const draft = validateConditionDraft(fixtureDraft(text), text)
  assert.equal(draft.status, 'draft')
  assert.deepEqual(draft.rules, FIXED_PRESCREEN_RULES)
  assert.ok(draft.clauses.every(clause => text.includes(clause.quote)))
  const candidate = runSyntheticPrescreen(prescreenCases, draft.rules).find(item => item.id === 'PS-SYN-07')
  assert.equal(candidate.outcome, 'conflict')
  assert.equal(candidate.clauses.find(clause => clause.key === 'hypertension').outcome, 'conflict')
}
function withHistory(field, quote, value, subject = 'self') {
  const payload = fixtureDraft(sample)
  const clause = payload.clauses.find(item => item.field === field)
  const text = sample.replace(clause.quote, quote)
  Object.assign(clause, { quote, value, subject })
  return { payload, text, validated: validateConditionDraft(payload, text) }
}
for (const [field, quote, value, subject] of [
  ['diabetes', '本人确诊二型糖尿病', 'yes', 'self'],
  ['diabetes', '本人明确否认二型糖尿病病史', 'no', 'self'],
  ['diabetes', '母亲确诊二型糖尿病', 'yes', 'family'],
  ['diabetes', '无二型糖尿病家族史', 'no', 'family'],
  ['hypertension', '没有高血压', 'yes', 'self'],
  ['hypertension', '本人明确否认高血压病史', 'yes', 'self'],
  ['hypertension', '排除有高血压病史者', 'yes', 'self'],
  ['hypertension', '排除高血压病史者', 'yes', 'self'],
  ['hypertension', '排除无高血压病史者', 'no', 'self'],
  ['hypertension', '排除高血压家族史', 'yes', 'family']
]) {
  const rule = field === 'diabetes' ? 'diabetes' : 'excludeHypertension'
  assert.equal(withHistory(field, quote, value, subject).validated?.rules?.[rule], value, quote)
  const opposite = value === 'yes' ? 'no' : 'yes'
  assert.equal(withHistory(field, quote, opposite, subject).validated, null, quote)
}
for (const [field, quote] of [
  ['diabetes', '二型糖尿病'],
  ['diabetes', '本人疑似二型糖尿病'],
  ['diabetes', '未确诊二型糖尿病'],
  ['diabetes', '排除二型糖尿病'],
  ['hypertension', '高血压'],
  ['hypertension', '患有高血压'],
  ['hypertension', '要求有高血压病史'],
  ['hypertension', '不排除高血压'],
  ['hypertension', '没有明确高血压病史'],
  ['hypertension', '排除疑似高血压']
]) {
  for (const value of ['yes', 'no']) {
    const { validated } = withHistory(field, quote, value)
    assert.equal(validated.status, 'needs_clarification', quote)
    assert.equal(validated.rules, null, quote)
  }
}
const uncertain = fixtureDraft(sample)
uncertain.clauses.pop()
uncertain.issues.push({ quote: '疑似高血压', reason: 'ambiguous' })
const unclearDraft = validateConditionDraft(uncertain, sample.replace('没有高血压', '疑似高血压'))
assert.equal(unclearDraft.status, 'needs_clarification')
assert.equal(unclearDraft.rules, null)
const partial = fixtureDraft(sample)
partial.clauses[3].quote = '有高血压'
assert.equal(validateConditionDraft(partial, sample)?.rules, null)
assert.equal(withHistory('diabetes', '母亲确诊二型糖尿病', 'yes').validated?.rules, null)
const familyText = sample.replace('患有二型糖尿病', '母亲确诊二型糖尿病')
const familyDraft = fixtureDraft(sample)
Object.assign(familyDraft.clauses[2], { subject: 'family', quote: '母亲确诊二型糖尿病' })
assert.equal(validateConditionDraft(familyDraft, familyText)?.rules.diabetesSubject, 'family')
for (const phrase of ['近期控制良好', '且 BMI 大于 27', '，最好无其他病史']) {
  const draft = validateConditionDraft(fixtureDraft(sample), sample + phrase)
  assert.equal(draft.status, 'needs_clarification')
  assert.equal(draft.rules, null)
  assert.ok(draft.issues.some(issue => issue.quote && (sample + phrase).includes(issue.quote)))
}
const missing = fixtureDraft(sample)
missing.clauses.pop()
assert.equal(validateConditionDraft(missing, sample).status, 'needs_clarification')
const badAge = fixtureDraft(sample)
badAge.clauses[0].value = [20, 50]
assert.equal(validateConditionDraft(badAge, sample), null)
const fabricated = fixtureDraft(sample)
fabricated.clauses[1].quote = '成年女性'
assert.equal(validateConditionDraft(fabricated, sample), null)
const wrongFieldType = fixtureDraft(sample)
wrongFieldType.clauses[0].field = ['age']
assert.equal(validateConditionDraft(wrongFieldType, sample), null)
const hiddenCondition = fixtureDraft(sample)
hiddenCondition.clauses[3].quote = '没有高血压且有完整随访'
assert.equal(validateConditionDraft(hiddenCondition, sample + '且有完整随访'), null)
assert.equal(conditionInputError('姓名：测试'), 'private_input')
assert.equal(conditionInputError('x'.repeat(501)), 'input')

async function usingServer(options, run) {
  const logs = []
  const middleware = createPrescreenDraftMiddleware({ ...options, log: line => logs.push(line) })
  const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const post = (body, request = {}) => fetch(origin + PRESCREEN_DRAFT_PATH, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body), ...request
  })
  try { await run(post, logs) } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

await usingServer({ env: { CTMS_PRESCREEN_MODE: 'fixture' } }, async (post, logs) => {
  const result = await post({ text: sample })
  assert.equal(result.status, 200)
  const body = await result.json()
  assert.equal(body.draft.status, 'draft')
  assert.equal(body.trace.mode, 'fixture')
  assert.equal(JSON.parse(logs[0]).requestId, body.trace.requestId)
  const clarification = await (await post({ text: '近期控制良好' })).json()
  assert.equal(clarification.draft.status, 'needs_clarification')
  assert.equal(clarification.draft.rules, null)
  assert.deepEqual(clarification.draft.issues.filter(issue => issue.reason === 'ambiguous').map(issue => issue.quote), ['近期控制良好'])
  assert.equal((await post({ text: sample, cases: [] })).status, 400)
  assert.equal((await post({ text: '姓名：测试' })).status, 400)
  assert.equal((await post({ text: 'x'.repeat(5000) })).status, 400)
  assert.equal((await post({ text: sample }, { headers: { 'Content-Type': 'application/json', Origin: 'https://example.invalid' } })).status, 403)
  assert.ok(logs.every(line => !line.includes(sample)))
})

for (const [env, code, status] of [
  [{}, 'no_key', 503],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FIXTURE: 'timeout', CTMS_PRESCREEN_TIMEOUT_MS: '250' }, 'timeout', 504],
  [{ CTMS_PRESCREEN_MODE: 'fixture', CTMS_PRESCREEN_FIXTURE: 'invalid' }, 'invalid_output', 502]
]) {
  await usingServer({ env, fetcher: () => assert.fail('must not contact a provider') }, async (post, logs) => {
    const response = await post({ text: sample })
    const body = await response.json()
    assert.equal(response.status, status)
    assert.equal(body.code, code)
    assert.equal(body.draft, undefined)
    assert.equal(JSON.parse(logs[0]).status, code)
  })
}

const fakeKey = 'ctms-test-secret-only'
const env = {
  CTMS_PRESCREEN_MODE: 'live',
  CTMS_PRESCREEN_API_KEY: fakeKey,
  CTMS_PRESCREEN_MODEL: 'fixture-model',
  CTMS_PRESCREEN_BASE_URL: 'https://example.invalid/v1',
  CTMS_PRESCREEN_TIMEOUT_MS: '250'
}
await usingServer({
  env,
  fetcher: (url, options) => {
    assert.equal(url.href, 'https://example.invalid/v1/chat/completions')
    assert.equal(options.headers.Authorization, `Bearer ${fakeKey}`)
    assert.equal(options.redirect, 'error')
    const payload = JSON.parse(options.body)
    assert.deepEqual(payload.messages.map(message => message.role), ['system', 'user'])
    assert.equal(payload.messages[1].content, sample)
    assert.ok(!options.body.includes(fakeKey))
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(fixtureDraft(sample)) } }] }))
  }
}, async (post, logs) => {
  const raw = await (await post({ text: sample })).text()
  assert.ok(!raw.includes(fakeKey))
  assert.ok(logs.every(line => !line.includes(fakeKey) && !line.includes(sample)))
  assert.equal(JSON.parse(raw).draft.status, 'draft')
})
await usingServer({
  env,
  fetcher: (_url, { signal }) => delay(1000, undefined, { signal })
}, async post => {
  assert.equal((await (await post({ text: sample })).json()).code, 'timeout')
})
await usingServer({
  env,
  fetcher: () => new Response(JSON.stringify({ choices: [{ message: { content: '{"clauses":[]}' } }] }))
}, async post => {
  assert.equal((await (await post({ text: sample })).json()).code, 'invalid_output')
})
for (const [field, quote, value, status] of [
  ['hypertension', '没有高血压', 'no', 502],
  ['hypertension', '患有高血压', 'yes', 200],
  ['diabetes', '患有二型糖尿病', 'no', 502]
]) {
  const { text, payload } = withHistory(field, quote, value)
  await usingServer({
    env,
    fetcher: () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }))
  }, async (post, logs) => {
    const response = await post({ text })
    const body = await response.json()
    assert.equal(response.status, status)
    if (status === 502) {
      assert.equal(body.code, 'invalid_output')
      assert.equal(body.draft, undefined)
      assert.equal(JSON.parse(logs[0]).status, 'invalid_output')
    } else {
      assert.equal(body.draft.status, 'needs_clarification')
      assert.equal(body.draft.rules, null)
      assert.equal(JSON.parse(logs[0]).status, 'needs_clarification')
    }
  })
}
const localModel = 'devstral:24b'
const ollama = {
  CTMS_PRESCREEN_MODE: 'ollama', CTMS_PRESCREEN_OLLAMA_MODEL: localModel,
  CTMS_PRESCREEN_BASE_URL: 'https://example.invalid/v1', CTMS_PRESCREEN_API_KEY: fakeKey
}
const installed = { model: localModel, size: 14_333_928_046, details: { format: 'gguf' } }
await usingServer({
  env: ollama,
  fetcher: (url, options) => {
    assert.equal(options.redirect, 'error')
    if (url === 'http://127.0.0.1:11434/api/tags') return Response.json({ models: [installed] })
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    assert.equal(options.headers.Authorization, undefined)
    const sent = JSON.parse(options.body)
    assert.equal(sent.model, localModel)
    assert.equal(sent.stream, false)
    assert.equal(sent.format, 'json')
    assert.equal(sent.messages[1].content, sample)
    assert.ok(!options.body.includes(fakeKey))
    return Response.json({ done: true, message: { content: JSON.stringify(fixtureDraft(sample)) } })
  }
}, async (post, logs) => {
  const response = await post({ text: sample })
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.trace.mode, 'live')
  assert.equal(body.trace.provider, 'ollama')
  assert.equal(body.trace.model, localModel)
  assert.equal(body.draft.status, 'draft')
  assert.ok(logs.every(line => !line.includes(fakeKey) && !line.includes(sample)))
})
for (const model of [
  [],
  [{ ...installed, size: 0 }],
  [{ ...installed, remote_host: 'https://example.invalid' }]
]) {
  await usingServer({
    env: ollama,
    fetcher: url => {
      assert.equal(url, 'http://127.0.0.1:11434/api/tags')
      return Response.json({ models: model })
    }
  }, async post => assert.equal((await (await post({ text: sample })).json()).code, 'config'))
}
for (const model of ['name:cloud', 'https://example.invalid', 'model']) {
  await usingServer({
    env: { ...ollama, CTMS_PRESCREEN_OLLAMA_MODEL: model },
    fetcher: () => assert.fail('non-local model name must not reach the provider')
  }, async post => assert.equal((await (await post({ text: sample })).json()).code, 'config'))
}
console.log('Prescreen draft verifies excerpts, uncertainty, fixed local provider, privacy and failure modes')
