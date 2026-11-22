import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:https'
import { request as httpRequest } from 'node:http'
import { join } from 'node:path'
import { createPublicApp, PUBLIC_HOST } from '../../server/publicApp.js'
import { createPasswordHash } from '../../server/publicAccounts.js'
import { SESSION_COOKIE } from '../../server/publicSessions.js'
import { fixtureQueryDraft } from '../../server/prescreenFixtures.js'
import { QUERY_DRAFT_CONTRACT, QUERY_DRAFT_EXAMPLE, toQueryCondition, validateQueryDraft } from '../../src/utils/prescreenQueryDraft.js'
import { PRESCREEN_DRAFT_PATH } from '../../src/utils/prescreenDraftContract.js'
import { PRESCREEN_FACTS_PATH, annotatedFacts } from '../../src/utils/prescreenFactsContract.js'
import { PRESCREEN_CASE_VERSION_V2, prescreenCasesV2 } from '../../src/data/recruitmentPrescreenCasesV2.js'

const directory = await mkdtemp(join(process.cwd(), '.r3-check-'))
const certPath = join(directory, 'cert.pem')
const tlsKey = join(directory, 'tls-key.pem')
const accountsPath = join(directory, 'accounts.json')
const dist = join(directory, 'dist')
const origin = 'https://ctms.test'
const taskDir = join(directory, 'tasks')
const taskPath = '/api/prescreen/task'
const configuration = {
  CTMS_PUBLIC_ORIGIN: origin, CTMS_PUBLIC_TLS_CERT_FILE: certPath, CTMS_PUBLIC_TLS_KEY_FILE: tlsKey,
  CTMS_PUBLIC_ACCOUNTS_FILE: accountsPath, CTMS_PUBLIC_SESSION_SECONDS: '60',
  CTMS_PRESCREEN_BASE_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  DASHSCOPE_API_KEY: 'r3-injected-model-key'
}
const password = 'r3-test-only-password'
const draft = { text: QUERY_DRAFT_EXAMPLE, contract: QUERY_DRAFT_CONTRACT, source: 'model' }
const candidate = prescreenCasesV2.find(item => item.id === 'PS-SYN-08')
const record = candidate.records[0]
const facts = { version: PRESCREEN_CASE_VERSION_V2, caseId: candidate.id, recordId: record.id }
let time = Date.now()
const modelCalls = [], log = []
const options = {
  dist, now: () => time, log: item => log.push(JSON.parse(item)),
  fetcher(url, input) {
    assert.equal(url.hostname, 'dashscope.aliyuncs.com')
    assert.equal(input.headers.Authorization, 'Bearer r3-injected-model-key')
    const body = JSON.parse(input.body)
    assert.equal(body.reasoning_effort, 'none')
    const text = body.messages[1].content
    modelCalls.push(text)
    const payload = text === QUERY_DRAFT_EXAMPLE ? fixtureQueryDraft(text) : { facts: annotatedFacts(record) }
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }))
  }
}

async function exercise(env, check) {
  const { server } = await createPublicApp({ env, ...options })
  server.listen(0, PUBLIC_HOST)
  await once(server, 'listening')
  const ca = await readFile(certPath)
  const send = env.CTMS_PUBLIC_TRUST_PROXY === '1' ? httpRequest : request
  const call = (path, info = {}) => new Promise((resolve, reject) => {
    const isPost = info.method === 'POST' || info.body !== undefined
    const req = send({
      hostname: PUBLIC_HOST, port: server.address().port, servername: 'ctms.test', ca,
      path, method: isPost ? 'POST' : 'GET',
      headers: {
        host: 'ctms.test', ...(isPost ? { Origin: origin } : {}),
        ...(info.cookie ? { Cookie: info.cookie } : {}),
        ...(info.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...info.headers
      }
    }, async res => {
      try {
        const chunks = []
        for await (const chunk of res) chunks.push(chunk)
        const text = Buffer.concat(chunks).toString('utf8')
        resolve({ status: res.statusCode, headers: res.headers, text,
          json: text && res.headers['content-type']?.includes('application/json') ? JSON.parse(text) : null })
      } catch (error) { reject(error) }
    })
    req.on('error', reject)
    req.end(info.body === undefined ? undefined : JSON.stringify(info.body))
  })
  try { await check(call) } finally {
    server.closeAllConnections()
    await new Promise(resolve => server.close(resolve))
  }
}

const token = reply => reply.headers['set-cookie'][0].split(';')[0]
const login = (call, username, supplied = password, cookie) => call('/api/auth/login', { body: { username, password: supplied }, cookie })
const endpoints = [[PRESCREEN_DRAFT_PATH, draft], [PRESCREEN_FACTS_PATH, facts]]
try {
  execFileSync('openssl', ['req', '-x509', '-nodes', '-newkey', 'rsa:2048', '-days', '2',
    '-subj', '/CN=ctms.test', '-keyout', tlsKey, '-out', certPath], { stdio: 'ignore' })
  await mkdir(join(dist, 'assets'), { recursive: true })
  await mkdir(taskDir, { mode: 0o700 })
  await writeFile(join(dist, 'index.html'), '<!doctype html><html><head></head><body></body></html>')
  await writeFile(join(dist, 'assets', 'app-test.js'), 'export const synthetic = true')
  const passwordHash = await createPasswordHash(password)
  const records = [
    { username: 'interview', demoAccount: 'user01', passwordHash, canScreen: true },
    { username: 'observer', demoAccount: 'user01', passwordHash, canScreen: false },
    { username: 'second-screening', demoAccount: 'user01', passwordHash, canScreen: true }
  ]
  await writeFile(accountsPath, JSON.stringify(records), { mode: 0o600 })
  for (const env of [{}, { ...configuration, CTMS_PUBLIC_ACCOUNTS_FILE: '' },
    { ...configuration, CTMS_PUBLIC_ORIGIN: 'http://ctms.test' },
    { ...configuration, CTMS_PUBLIC_TLS_CERT_FILE: '' }]) await assert.rejects(createPublicApp({ env }))

  // A same-account snapshot cannot be inferred from a shared frontend demo identity.
  const taskEnv = { ...configuration, CTMS_PUBLIC_TASK_DIR: taskDir }
  const parsed = validateQueryDraft(fixtureQueryDraft(QUERY_DRAFT_EXAMPLE), QUERY_DRAFT_EXAMPLE)
  const conditions = parsed.clauses.map((clause, index) => toQueryCondition(clause, `saved-${index}`, 'ai'))
  const task = { conditions, queue: 'pending', trace: { requestId: 'unknown-synthetic', mode: 'live', provider: 'qwen' } }
  const generation = async (call, cookie) => {
    const html = await call('/', { cookie })
    return { 'X-CTMS-Task-Generation': html.text.match(/ctms-task-generation" content="([A-Za-z0-9_-]+)"/)?.[1] }
  }
  let firstCookie, firstHeaders, canonical
  await exercise(taskEnv, async call => {
    assert.equal((await call(taskPath)).status, 401)
    const observed = await login(call, 'observer')
    assert.equal((await call(taskPath, { cookie: token(observed) })).status, 403)
    assert.equal((await call(taskPath, { cookie: token(observed), body: task })).status, 403)
    const first = await login(call, 'interview')
    firstCookie = token(first)
    firstHeaders = await generation(call, firstCookie)
    assert.equal(first.json.taskScope, undefined)
    assert.equal(first.json.taskGeneration, undefined)
    assert.equal((await call('/api/auth/session', { cookie: firstCookie })).json.taskScope, undefined)
    assert.equal((await call(taskPath, { cookie: firstCookie })).status, 409)
    const firstOptions = { cookie: firstCookie, headers: firstHeaders }
    assert.equal((await call(taskPath, firstOptions)).json.status, 'empty')
    assert.equal((await call(taskPath, { ...firstOptions, body: task, headers: { ...firstHeaders, Origin: 'https://other.test' } })).status, 403)
    assert.equal((await call(taskPath, { ...firstOptions, headers: { ...firstHeaders, 'Sec-Fetch-Site': 'same-site' } })).status, 403)
    assert.equal((await call(taskPath, { ...firstOptions, body: { ...task, patientRecord: 'synthetic unwanted field' } })).status, 400)
    assert.equal((await call(taskPath, { ...firstOptions, body: task })).status, 400)
    const issued = await call(PRESCREEN_DRAFT_PATH, { cookie: firstCookie, body: draft })
    assert.equal(issued.status, 200)
    const { requestId, mode, provider } = issued.json.trace
    canonical = { requestId, mode, provider }
    const trueConditions = issued.json.draft.clauses.map((clause, index) => toQueryCondition(clause, `verified-${index}`, 'ai'))
    const real = { ...task, conditions: trueConditions, trace: canonical }
    const altered = { ...real, conditions: trueConditions.map((clause, i) => i ? clause : { ...clause, value: { min: 20, max: 50 } }) }
    assert.equal((await call(taskPath, { ...firstOptions, body: altered })).status, 400)
    const forgedTrace = { ...canonical, provider: 'ollama', mode: 'fixture' }
    assert.equal((await call(taskPath, { ...firstOptions, body: { ...real, trace: forgedTrace } })).json.status, 'ready')
    const read = await call(taskPath, firstOptions)
    assert.equal(read.headers['cache-control'], 'no-store')
    assert.equal(read.json.task.queue, 'pending')
    assert.deepEqual(read.json.task.trace, canonical)
    const second = await login(call, 'second-screening', password, firstCookie)
    const secondCookie = token(second), secondHeaders = await generation(call, secondCookie)
    assert.equal(second.json.account, first.json.account)
    assert.equal((await call(taskPath, { cookie: secondCookie, headers: firstHeaders })).status, 409)
    assert.equal((await call(taskPath, { cookie: secondCookie, headers: firstHeaders, body: real })).status, 409)
    assert.equal((await call(taskPath, { cookie: secondCookie, headers: secondHeaders })).json.status, 'empty')
    assert.equal((await call(taskPath, { cookie: secondCookie, headers: secondHeaders, body: real })).status, 400)
    const manual = { ...real, conditions: altered.conditions.map(item => ({ ...item, source: 'edited' })) }
    assert.equal((await call(taskPath, { cookie: secondCookie, headers: secondHeaders, body: manual })).status, 200)
    const clean = (await call(taskPath, { cookie: secondCookie, headers: secondHeaders })).json.task
    assert.equal(clean.trace, null)
    assert.ok(clean.conditions.every(item => item.source === 'manual' && !item.excerpt))
  })
  await exercise(taskEnv, async call => {
    assert.equal((await call(taskPath, { cookie: firstCookie })).status, 401)
    const replacement = token(await login(call, 'interview')), headers = await generation(call, replacement)
    assert.equal((await call(taskPath, { cookie: replacement, headers: firstHeaders })).status, 409)
    const reloaded = (await call(taskPath, { cookie: replacement, headers })).json.task
    assert.deepEqual(reloaded.trace, canonical)
    assert.equal((await call(taskPath, { cookie: replacement, headers, body: reloaded })).json.status, 'ready')
    const second = token(await login(call, 'second-screening'))
    const secondData = (await call(taskPath, { cookie: second, headers: await generation(call, second) })).json.task
    assert.equal(secondData.trace, null)
  })
  assert.equal(modelCalls.length, 1)
  modelCalls.length = 0
  log.length = 0

  await exercise(configuration, async call => {
    assert.deepEqual((await call('/healthz')).json, { status: 'ok', model: 'configured' })
    const html = await call('/')
    assert.equal(html.headers['cache-control'], 'no-store')
    assert.match(html.text, /ctms-auth-mode/)
    assert.doesNotMatch(html.text, /ctms-demo-account/)
    assert.equal((await call('/', { headers: { Host: 'other.test' } })).status, 421)
    assert.equal((await call('/assets/../server/publicApp.js')).status, 404)
    const asset = await call('/assets/app-test.js')
    assert.equal(asset.status, 200)
    assert.equal(asset.headers['x-content-type-options'], 'nosniff')
    assert.match(asset.headers['cache-control'], /immutable/)
    assert.equal((await call('/api/not-mounted', { method: 'POST' })).status, 404)
    for (const [path, body] of endpoints) assert.equal((await call(path, { body })).status, 401)
    const wrong = await login(call, 'interview', 'wrong-password')
    const unknown = await login(call, 'unknown')
    assert.deepEqual(wrong.json, unknown.json)
    assert.equal(wrong.status, 401)
    assert.equal(wrong.headers['set-cookie'], undefined)
    assert.equal((await call('/api/auth/login', { headers: { Origin: 'https://other.test' }, body: { username: 'interview', password } })).status, 403)

    const observer = await login(call, 'observer')
    assert.equal(observer.json.account, 'user01')
    assert.equal(observer.json.canScreen, false)
    for (const [path, body] of endpoints) {
      const denied = await call(path, { body, cookie: token(observer) + '; role=admin',
        headers: { 'X-CTMS-Role': 'admin', 'X-CTMS-Account': 'interview' } })
      assert.equal(denied.status, 403)
      assert.equal(denied.json.code, 'screening_forbidden')
    }
    assert.equal(modelCalls.length, 0)

    const accepted = await login(call, 'interview', password, token(observer))
    assert.equal(accepted.status, 200)
    const header = accepted.headers['set-cookie'][0]
    assert.match(header, new RegExp(`^${SESSION_COOKIE}=[A-Za-z0-9_-]{43}; Max-Age=60; Path=/; HttpOnly; Secure; SameSite=Strict$`))
    assert.doesNotMatch(accepted.text, /scrypt|password|r3-injected/)
    assert.notEqual(token(observer), token(accepted))
    assert.equal((await call('/api/auth/session', { cookie: token(observer) })).status, 401)
    const cookie = token(accepted)
    assert.equal((await call('/api/auth/session', { cookie })).json.account, 'user01')
    assert.match((await call('/', { cookie })).text, /ctms-demo-account" content="user01"/)
    for (const [path, body] of endpoints) {
      assert.equal((await call(path, { body, cookie, headers: { Origin: 'https://other.test' } })).status, 403)
      assert.equal((await call(path, { body, cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403)
      const result = await call(path, { body, cookie })
      assert.equal(result.status, 200, result.text)
      assert.equal(result.json.trace.provider, 'qwen')
      assert.doesNotMatch(result.text, /r3-injected-model-key|scrypt-v1/)
    }
    assert.equal(modelCalls.length, 2)
    const fixed = await call(PRESCREEN_DRAFT_PATH, { body: { ...draft, source: 'fixed' }, cookie })
    assert.equal(fixed.json.trace.mode, 'fixture')
    assert.equal(modelCalls.length, 2)
    const logout = await call('/api/auth/logout', { cookie, method: 'POST' })
    assert.equal(logout.status, 204)
    assert.match(logout.headers['set-cookie'][0], /Max-Age=0; Path=\/; HttpOnly; Secure; SameSite=Strict/)
    for (const [path, body] of endpoints) assert.equal((await call(path, { body, cookie })).status, 401)
    const expiring = token(await login(call, 'interview'))
    time += 60_000
    assert.equal((await call('/api/auth/session', { cookie: expiring })).status, 401)
    for (const [path, body] of endpoints) assert.equal((await call(path, { body, cookie: expiring })).status, 401)
    assert.equal(modelCalls.length, 2)
    assert.doesNotMatch(JSON.stringify(log), /r3-injected-model-key|r3-test-only|PS-SYN-08|母亲|20–45/)
  })

  const { DASHSCOPE_API_KEY, ...missingKey } = configuration
  await exercise(missingKey, async call => {
    assert.equal((await call('/healthz')).json.model, 'unavailable')
    const cookie = token(await login(call, 'interview'))
    for (const [path, body] of [...endpoints, [PRESCREEN_DRAFT_PATH, { ...draft, source: 'fixed' }]]) {
      const denied = await call(path, { body, cookie })
      assert.equal(denied.status, 503)
      assert.equal(denied.json.code, 'model_unavailable')
    }
    assert.equal(modelCalls.length, 2)
  })
  const { CTMS_PUBLIC_TLS_CERT_FILE, CTMS_PUBLIC_TLS_KEY_FILE, ...proxyEnv } = configuration
  await exercise({ ...proxyEnv, CTMS_PUBLIC_TRUST_PROXY: '1' }, async call => {
    assert.equal((await call('/')).status, 421)
    assert.equal((await call('/', { headers: { 'X-Forwarded-Proto': 'http, https' } })).status, 421)
    assert.equal((await call('/', { headers: { 'X-Forwarded-Proto': 'https' } })).status, 200)
    const response = await call('/api/auth/login', {
      body: { username: 'interview', password }, headers: { 'X-Forwarded-Proto': 'https' }
    })
    assert.equal(response.status, 200)
    assert.match(response.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/)
    assert.equal(modelCalls.length, 2)
  })
  console.log('Public R3 over trusted local HTTPS: credentials, secure cookie, permission, expiry, logout, fixed mode and two injected model calls verified')
} finally {
  await rm(directory, { recursive: true, force: true })
}
