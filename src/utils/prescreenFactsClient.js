import { handlePublicModelResponse } from './publicAuth.js'
import { PRESCREEN_FACTS_PATH, validateFactDraft } from './prescreenFactsContract.js'

export const factErrors = Object.freeze({
  input: '无法定位所选合成记录。',
  no_key: '服务端尚未配置解析 Key。',
  config: '服务端解析配置不可用。',
  timeout: '病例事实抽取超时。',
  provider_error: '病例事实抽取请求失败。',
  invalid_output: '抽取结果未通过结构或来源校验。',
  unavailable: '病例事实服务不可用。',
  session_required: '会话已失效，请重新登录。',
  screening_forbidden: '此登录账号没有事实抽取的模型使用权限。',
  model_unavailable: '服务端尚未配置可用的模型。可继续查看人工标注和原文。'
})

export async function requestFactDraft({ version, caseId, record }, signal) {
  let response, body
  try {
    response = await fetch(PRESCREEN_FACTS_PATH, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version, caseId, recordId: record.id })
    })
    handlePublicModelResponse(response)
    body = await response.json()
  } catch {
    return { code: 'unavailable' }
  }
  if (!response.ok) return { code: Object.hasOwn(factErrors, body?.code) ? body.code : 'unavailable' }
  if (body?.version !== version || body.caseId !== caseId || body.recordId !== record.id ||
      typeof body.trace?.requestId !== 'string' || !['fixture', 'live'].includes(body.trace.mode)) {
    return { code: 'invalid_output' }
  }

  const facts = validateFactDraft(body, record)
  return facts === null ? { code: 'invalid_output' } : { facts, trace: body.trace }
}
