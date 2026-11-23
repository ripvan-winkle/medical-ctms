import { handlePublicModelResponse } from './publicAuth.js'
import { QUERY_DRAFT_CONTRACT, summarizeQueryDraft } from './prescreenQueryDraft.js'
import { PROJECT_DRAFT_CONTRACT, validateProjectDraft } from './projectPrescreenDraft.js'
import { PRESCREEN_DRAFT_PATH, validateConditionDraft } from './prescreenDraftContract.js'

export const draftErrors = Object.freeze({
  input: '请输入一行合成条件，最多 500 个字符。',
  private_input: '请只输入合成筛选条件，移除身份标识或病历内容后重试。',
  no_key: '服务端尚未配置解析 Key。可切换到手工输入或打开已有回放。',
  config: '服务端解析配置不可用。可检查配置后重试，或改用手工输入。',
  timeout: '条件解析超时，原句已保留。',
  provider_error: '解析服务请求失败，原句已保留。',
  invalid_output: '解析结果未通过校验，原句已保留。',
  unavailable: '条件服务不可用，原句已保留。',
  session_required: '会话已失效，请重新登录。',
  screening_forbidden: '此登录账号没有智能筛选的模型使用权限。',
  model_unavailable: '服务端尚未配置可用的模型。可切换到条件编排。'
})

export async function requestPrescreenDraft(text, signal) {
  return requestDraft({ text }, signal)
}

export async function requestQueryDraft(text, source, signal) {
  return requestDraft({ text, contract: QUERY_DRAFT_CONTRACT, source }, signal)
}

export function requestProjectDraft(text, source, signal) {
  return requestDraft({ text, contract: PROJECT_DRAFT_CONTRACT, source }, signal)
}

async function requestDraft(input, signal) {
  const { text, contract, source } = input
  let response
  try {
    response = await fetch(PRESCREEN_DRAFT_PATH, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input)
    })
  } catch {
    return { code: 'unavailable' }
  }

  handlePublicModelResponse(response)
  let body
  try { body = await response.json() } catch { return { code: 'unavailable' } }
  if (!response.ok) return { code: Object.hasOwn(draftErrors, body?.code) ? body.code : 'unavailable', trace: body?.trace }

  const { draft, trace } = body ?? {}
  if (typeof trace?.requestId !== 'string' || !['fixture', 'live'].includes(trace.mode) ||
      !Array.isArray(draft?.issues) || !Array.isArray(draft?.clauses) ||
      !['draft', 'needs_clarification'].includes(draft.status)) return { code: 'invalid_output' }

  if (contract === PROJECT_DRAFT_CONTRACT) {
    if (source === 'fixed' && trace.mode !== 'fixture') return { code: 'invalid_output', trace }
    const normalized = { clauses: draft.clauses, issues: draft.issues.filter(issue => issue?.reason === 'ambiguous' || issue?.reason === 'unsupported') }
    const checked = validateProjectDraft(normalized, text.trim())
    return checked?.status === draft.status ? { draft: checked, trace } : { code: 'invalid_output', trace }
  }

  if (contract === QUERY_DRAFT_CONTRACT) {
    if (source === 'fixed' && trace.mode !== 'fixture') return { code: 'invalid_output', trace }
    const checked = summarizeQueryDraft(text.trim(), draft)
    return checked ? { draft: checked, trace } : { code: 'invalid_output', trace }
  }

  if (draft.status === 'draft') {
    const checked = validateConditionDraft({ clauses: draft.clauses, issues: [] }, text)
    if (checked?.status !== 'draft' || draft.issues.length) return { code: 'invalid_output', trace }
    return { draft: checked, trace }
  }
  if (!draft.issues.length || draft.rules !== null) return { code: 'invalid_output', trace }
  return { draft, trace }
}
