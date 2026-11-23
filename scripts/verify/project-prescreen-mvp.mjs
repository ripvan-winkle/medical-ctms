import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { createPrescreenDraftMiddleware } from '../../server/prescreenDraft.js'
import {
  PROJECT_DRAFT_CONTRACT, PROJECT_DRAFT_EXAMPLE, projectDraftCanUseModel, projectFixtureDraft, validateProjectDraft
} from '../../src/utils/projectPrescreenDraft.js'
import {
  canRunProjectPrescreen, evaluateProjectPrescreen, projectPrescreenAccess, projectPrescreenVersion, readProjectTask, writeProjectTask
} from '../../src/utils/projectPrescreen.js'
import { createTaskRequestGuard } from '../../src/utils/projectPrescreenSession.js'
import { evaluateHandoff } from '../../src/utils/recruitmentHandoff.js'

const example = PROJECT_DRAFT_EXAMPLE
const modelFragment = projectFixtureDraft(example)
const draft = validateProjectDraft(modelFragment, example)
assert.equal(draft.status, 'draft')
assert.deepEqual(draft.clauses.map(clause => [clause.field, clause.value]), [['pathology', 'solid'], ['stratum', 'L1']])
for (const clause of draft.clauses) assert.equal(example.slice(clause.start, clause.end), clause.quote)

const wrong = structuredClone(modelFragment)
wrong.clauses[1].value = 'L2'
assert.equal(validateProjectDraft(wrong, example), null, 'reversed model value cannot be adopted')
const missing = structuredClone(modelFragment)
missing.clauses.pop()
assert.equal(validateProjectDraft(missing, example).status, 'needs_clarification')
for (const input of ['病理记录不支持实体瘤', '方案演示分层为 L1 或 L2', '病理记录支持实体瘤，年龄大于30', '分层为L1，分层为L1', '分层为L1，分层为L2']) {
  assert.equal(projectDraftCanUseModel(input), false, input)
  assert.equal(validateProjectDraft(projectFixtureDraft(input), input).status, 'needs_clarification', input)
}
assert.equal(projectDraftCanUseModel('病理记录支持实体瘤且方案演示分层为 L2'), true)

const rules = draft.clauses.map(({ field, value, operator }) => ({ field, value, operator }))
const output = evaluateProjectPrescreen(rules, 'E1')
assert.deepEqual(output.map(row => [row.id, row.outcome]), [
  ['CAND-SYN-001-01', 'pending'], ['TUM-SYN-002', 'met'], ['TUM-SYN-003', 'conflict'],
  ['TUM-SYN-004', 'pending'], ['TUM-SYN-005', 'pending'], ['TUM-SYN-006', 'conflict']
])
assert.deepEqual(evaluateProjectPrescreen(rules, 'E1'), output)
assert.equal(output[4].checks[1].sources.length, 2, 'contradictory source identities remain visible')
const supplemented = evaluateProjectPrescreen(rules, 'E2')[0]
assert.equal(supplemented.outcome, 'met')
assert.equal(supplemented.sources.at(-1).id, 'TUM-SYN-001-R2')
assert.equal(supplemented.outcome, evaluateHandoff({ condition: 'C1', evidence: 'E2' }))
const changed = [...rules.slice(0, 1), { ...rules[1], value: 'L2' }]
assert.equal(evaluateProjectPrescreen(changed, 'E2')[0].outcome, evaluateHandoff({ condition: 'C2', evidence: 'E2' }))
assert.deepEqual(evaluateProjectPrescreen([], 'E1'), [])

const context = { account: 'user01', role: 'CRC', scopeValid: true, projectId: '1', projectNo: 'CTMS-2026-001' }
assert(canRunProjectPrescreen(context))
assert(projectPrescreenAccess({ ...context, role: 'PI' }))
assert(!canRunProjectPrescreen({ ...context, role: 'PI' }))
assert(!projectPrescreenAccess({ ...context, account: 'user02', role: 'PI' }))
assert(!projectPrescreenAccess({ ...context, account: 'user09' }))
assert(!projectPrescreenAccess({ ...context, projectId: '3', projectNo: 'CTMS-2026-003' }))
assert(!projectPrescreenAccess({ ...context, scopeValid: false }))
const memory = new Map()
const storage = { getItem: memory.get.bind(memory), setItem: memory.set.bind(memory) }
assert(writeProjectTask(storage, context, { rules, evidence: 'E1', trace: null }))
const version = projectPrescreenVersion.protocol
assert.equal(readProjectTask(storage, context.account, context.projectNo, version).evidence, 'E1')
assert.equal(readProjectTask(storage, 'user02', context.projectNo, version), null)
assert.equal(readProjectTask(storage, context.account, 'CTMS-2026-003', version), null)
assert.equal(readProjectTask(storage, context.account, context.projectNo, 'V2.1'), null)
assert(!writeProjectTask(storage, { ...context, role: 'PI' }, { rules, evidence: 'E1' }))

const guard = createTaskRequestGuard()
const first = guard.begin(), second = guard.begin()
assert(first.signal.aborted && !guard.current(first))
assert(guard.current(second))
guard.cancel()
assert(second.signal.aborted && !guard.current(second))

let providerCalls = 0
const middleware = createPrescreenDraftMiddleware({
  env: { CTMS_PRESCREEN_API_KEY: 'local-test-key', CTMS_PRESCREEN_BASE_URL: 'https://dashscope.aliyuncs.com/compatible-mode/v1' },
  async fetcher(_url, config) {
    providerCalls++
    const messages = JSON.parse(config.body).messages
    assert.deepEqual(messages[1], { role: 'user', content: example })
    assert(!config.body.includes('TUM-SYN-001-R1'))
    return Response.json({ choices: [{ message: { content: JSON.stringify(modelFragment) } }] })
  },
  log() {}
})
const server = createServer((req, res) => middleware(req, res, () => res.writeHead(404).end()))
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const url = `http://127.0.0.1:${server.address().port}/api/ctms/prescreen/draft`
  const post = async (text, source) => {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contract: PROJECT_DRAFT_CONTRACT, text, source })
    })
    return { status: response.status, ...(await response.json()) }
  }
  const fixture = await post(example, 'fixed')
  assert.equal(fixture.trace.mode, 'fixture')
  assert.equal(providerCalls, 0)
  const clarify = await post('方案演示分层为 L1，合并真实病历记录', 'model')
  assert.equal(clarify.draft.status, 'needs_clarification')
  assert.equal(providerCalls, 0)
  assert.equal((await post('姓名：钱某，试验分层为 L1', 'model')).code, 'private_input')
  assert.equal(providerCalls, 0)
  const live = await post(example, 'model')
  assert.equal(live.trace.mode, 'live')
  assert.equal(live.trace.provider, 'qwen')
  assert.deepEqual(live.draft, draft)
  assert.equal(providerCalls, 1)
} finally {
  await new Promise(resolve => server.close(resolve))
}
console.log('001 synthetic parsing, safe clarification, evidence determinism, candidate handoff, account/project isolation and stale request guard passed')
