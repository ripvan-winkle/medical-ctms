import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const requestStatus = {
  input: 400, private_input: 400, method: 405, origin: 403, no_key: 503, config: 503,
  timeout: 504, provider_error: 502, invalid_output: 502
}
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i
const ollamaTags = 'http://127.0.0.1:11434/api/tags'
const ollamaChat = 'http://127.0.0.1:11434/api/chat'

function write(res, status, content) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(content))
}

export async function readJsonInput(req, maxBytes = 4096) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new Error()
  const chunks = []
  let size = 0
  // Stop accumulating oversize input and let the server drain the stream.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) { req.resume(); throw new Error() }
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export function providerSettings(env, qwen) {
  const key = env.CTMS_PRESCREEN_API_KEY?.trim() || (qwen ? env.DASHSCOPE_API_KEY?.trim() : '')
  if (!key) return { error: 'no_key' }
  const model = env.CTMS_PRESCREEN_MODEL?.trim() || (qwen ? 'qwen3.8-flash' : '')
  if (!model || !/^[\w./:-]{1,100}$/.test(model) || model === key) return { error: 'config' }
  if (qwen && !/^qwen3\.8-flash(?:-[\w.-]+)?$/.test(model)) return { error: 'config' }
  try {
    const url = new URL(env.CTMS_PRESCREEN_BASE_URL)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return { error: 'config' }
    if (qwen && !/(?:^[a-z0-9-]+\.[a-z0-9-]+\.maas\.aliyuncs\.com$|^dashscope(?:-intl|-us)?\.aliyuncs\.com$)/i.test(url.hostname)) return { error: 'config' }
    url.pathname = url.pathname.replace(/\/+$/, '') + '/chat/completions'
    return { url, model, key }
  } catch {
    return { error: 'config' }
  }
}

async function readProviderJson(response) {
  if (!response.body) throw new Error()
  const decoder = new TextDecoder()
  let bytes = 0, text = ''
  for await (const chunk of response.body) {
    bytes += chunk.byteLength
    if (bytes > 32_768) throw new Error()
    text += decoder.decode(chunk, { stream: true })
  }
  text += decoder.decode()
  return JSON.parse(text)
}

async function readProviderContent(response, ollama = false) {
  const body = await readProviderJson(response)
  const output = ollama ? body.done === true && body.message?.content : body.choices?.[0]?.message?.content
  if (typeof output !== 'string') throw new Error()
  return JSON.parse(output)
}

function ollamaModel(env) {
  const model = env.CTMS_PRESCREEN_OLLAMA_MODEL?.trim()
  return model && /^[\w.-]{1,80}:[\w.-]{1,40}$/.test(model) && !/cloud/i.test(model) ? model : null
}

async function hasLocalModel(fetcher, model, signal) {
  const response = await fetcher(ollamaTags, { signal, redirect: 'error' })
  if (!response.ok) throw new Error()
  const { models } = await readProviderJson(response)
  return Array.isArray(models) && models.some(item =>
    item?.model === model && item.details?.format === 'gguf' &&
    Number.isSafeInteger(item.size) && item.size > 0 && !item.remote_host && !item.remote_model
  )
}

export function createPrescreenMiddleware(feature, { env = process.env, fetcher = globalThis.fetch, log = console.info,
  publicOrigin, qwenOnly = false, onResult
} = {}) {
  const configuredMode = env.CTMS_PRESCREEN_MODE || 'live'
  const scenario = env[feature.scenarioKey] || 'success'
  const configuredTimeout = Number(env.CTMS_PRESCREEN_TIMEOUT_MS)
  const timeout = Number.isInteger(configuredTimeout) && configuredTimeout >= 250 && configuredTimeout <= 30_000 ? configuredTimeout : 8000

  return async function prescreenRequest(req, res, next) {
    if (req.url?.split('?')[0] !== feature.path) return next()
    if (req.method !== 'POST') return write(res, 405, { code: 'method' })
    const host = req.headers.host
    const origin = req.headers.origin
    const permitted = publicOrigin
      ? origin === publicOrigin && host === new URL(publicOrigin).host
      : localHost.test(host || '') && (!origin || origin === `http://${host}` || origin === `https://${host}`)
    if (!loopback.has(req.socket.remoteAddress) || !permitted) return write(res, 403, { code: 'origin' })

    let body
    try { body = await readJsonInput(req) } catch { return write(res, 400, { code: 'input' }) }
    const input = feature.resolveInput(body)
    if (input.error) return write(res, requestStatus[input.error], { code: input.error })

    const profile = feature.requestProfile?.(input)
    const mode = profile?.fixed ? 'fixture' : configuredMode
    const qwen = qwenOnly || profile?.qwen
    const prompt = profile?.prompt ?? feature.prompt
    const promptVersion = profile?.promptVersion ?? feature.promptVersion
    const requestId = randomUUID()
    const opened = Date.now()
    const disconnected = new AbortController()
    res.once('close', () => {
      if (!res.writableEnded) disconnected.abort()
    })
    let model
    const finish = (status, content) => {
      if (res.destroyed || disconnected.signal.aborted) return
      const elapsedMs = Date.now() - opened
      const scope = mode === 'fixture' ? 'fixture' : 'live'
      const provider = mode === 'ollama' ? 'ollama' : model && mode === 'live' && qwen ? 'qwen' : undefined
      log(JSON.stringify({ event: feature.event, requestId, mode: scope, status, elapsedMs, promptVersion, provider }))
      const trace = { requestId, mode: scope, elapsedMs, promptVersion, model, provider }
      if (input.query && content?.draft) onResult?.(req, content.draft, trace)
      write(res, requestStatus[status] || 200, { ...content, trace })
    }
    const fail = code => finish(code, { code })
    const signal = AbortSignal.any([AbortSignal.timeout(timeout), disconnected.signal])

    let payload
    try {
      if (mode === 'fixture') {
        const fixtureScenario = profile?.fixed ? 'success' : scenario
        model = profile?.fixtureModel ?? feature.fixtureModel
        if (fixtureScenario === 'timeout') await delay(timeout + 100, undefined, { signal })
        else if (fixtureScenario === 'slow') await delay(1800, undefined, { signal })
        payload = fixtureScenario === 'invalid' ? null : feature.fixture(input, fixtureScenario)
      } else if (mode === 'ollama' && !publicOrigin && !qwenOnly) {
        model = ollamaModel(env)
        if (!model) return fail('config')
        let response
        try {
          if (!await hasLocalModel(fetcher, model, signal)) return fail('config')
          response = await fetcher(ollamaChat, {
            method: 'POST', signal, redirect: 'error',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model, stream: false, format: 'json',
              options: { temperature: 0, num_ctx: 2048, num_predict: 1000 },
              messages: [{ role: 'system', content: prompt }, { role: 'user', content: input.text }]
            })
          })
        } catch {
          return fail(signal.aborted ? 'timeout' : 'provider_error')
        }
        if (!response.ok) return fail('provider_error')
        try { payload = await readProviderContent(response, true) } catch { return fail(signal.aborted ? 'timeout' : 'invalid_output') }
      } else if (mode === 'live') {
        const settings = providerSettings(env, qwen)
        if (settings.error) return fail(settings.error)
        model = settings.model
        let response
        try {
          response = await fetcher(settings.url, {
            method: 'POST', signal, redirect: 'error',
            headers: { Authorization: `Bearer ${settings.key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model, temperature: 0, max_tokens: 1200, ...(qwen ? { reasoning_effort: 'none' } : {}), response_format: { type: 'json_object' },
              messages: [{ role: 'system', content: prompt }, { role: 'user', content: input.text }]
            })
          })
        } catch {
          return fail(signal.aborted ? 'timeout' : 'provider_error')
        }
        if (!response.ok) return fail('provider_error')
        try { payload = await readProviderContent(response) } catch { return fail(signal.aborted ? 'timeout' : 'invalid_output') }
      } else {
        return fail('config')
      }
    } catch {
      return fail(signal.aborted ? 'timeout' : 'invalid_output')
    }
    if (signal.aborted) return fail('timeout')
    const result = feature.validate(payload, input)
    if (!result) return fail('invalid_output')
    return finish(result.status, result.content)
  }
}
