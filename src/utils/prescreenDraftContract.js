import { normalizePrescreenRules } from './recruitmentPrescreen.js'

export const PRESCREEN_DRAFT_PATH = '/api/ctms/prescreen/draft'
export const conditions = Object.freeze({
  age: { title: '年龄', direction: 'include', operator: 'betweenInclusive', subjects: ['self'] },
  sex: { title: '性别', direction: 'include', operator: 'equals', subjects: ['self'], values: ['female', 'male'] },
  diabetes: { title: '二型糖尿病', direction: 'include', operator: 'history', subjects: ['self', 'family'], values: ['yes', 'no'] },
  hypertension: { title: '高血压', direction: 'exclude', operator: 'history', subjects: ['self', 'family'], values: ['yes', 'no'] }
})
const ambiguous = /近期|最近|近来|近\s*[一二三四五六七八九十\d]+\s*[天周月年]|控制良好|控制稳定|血糖稳定|可能|疑似|疑为|疑患|怀疑|待排|未确诊|未排除|未满|不满|超过|大于|小于|不含|大概|左右|约\s*\d+|择一|或是?|任一|酌情/g
const connector = /你好|请帮我|我想要|我想|我要|请|筛选|招募|寻找|符合|要求|条件|须为|年龄为|病史为|人群|候选人|患者|志愿者|的|者|并且|以及|且|和|并|[\p{P}\s]+/gu

export function conditionInputError(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 500) return 'input'
  // Keep the condition endpoint separate from common pasted record formats and identifiers.
  if (/[\r\n]|(?:https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d{7,}|(?:姓名|身份证|手机号|住院号|病历号|就诊号)\s*[：:])/i.test(text)) return 'private_input'
  return ''
}

function resolveExcerpt(text, quote, occupied) {
  if (typeof quote !== 'string' || !quote.trim() || quote !== quote.trim()) return null
  for (let start = text.indexOf(quote); start !== -1; start = text.indexOf(quote, start + 1)) {
    const end = start + quote.length
    if (!occupied.some(span => span.start < end && start < span.end)) return { start, end, quote }
  }
  return null
}

function expectedHistoryValue(field, quote, subject) {
  let phrase = quote.replace(/\s/g, '').replace(/(?:的?患者|的?人群|的?候选人|者)$/, '')
  const exclusion = /^(?:应排除|需排除|排除|不纳入)/.exec(phrase)
  if (exclusion && field !== 'hypertension') return null
  const instruction = exclusion || /^(?:仅纳入|纳入|要求|必须|须)/.exec(phrase)
  if (instruction) phrase = phrase.slice(instruction[0].length)

  const familyPrefix = /^(?:其|本人(?:的)?|受试者的|患者的)?(?:家族(?:中|成员)?|家人|亲属|父母|父亲|母亲|兄弟|姐妹|子女|祖父|祖母|外公|外婆)/.exec(phrase)
  const selfPrefix = /^(?:患者本人|受试者本人|本人|患者|受试者)/.exec(phrase)
  const prefix = familyPrefix || selfPrefix
  if (prefix) phrase = phrase.slice(prefix[0].length)

  const familySuffix = phrase.endsWith('家族史')
  if (familySuffix) phrase = phrase.slice(0, -'家族史'.length)
  const sourceSubject = familyPrefix || familySuffix ? 'family' : 'self'
  if (sourceSubject !== subject) return null

  const negative = /^(?:明确否认|明确无|没有|否认|不患有?|未患有?|无)/.exec(phrase)
  const positive = /^(?:明确有|已经确诊(?:为)?|已确诊(?:为)?|确诊患有|确诊(?:为)?|诊断为|患有|患|有|存在)/.exec(phrase)
  const polarity = negative || positive
  if (polarity) phrase = phrase.slice(polarity[0].length)
  const diagnosis = field === 'diabetes' ? /^(?:(?:二|2|II)型糖尿病|T2DM)(?:病史|史)?$/i : /^高血压(?:病史|史)?$/
  // A bare diagnosis only expresses polarity when it is explicitly excluded.
  if (!diagnosis.test(phrase) || (!polarity && !exclusion)) return null

  const historyValue = negative ? 'no' : 'yes'
  if (field === 'diabetes' || exclusion) return historyValue
  // The implicit exclusion form supports a requirement for absence only.
  return negative ? 'yes' : null
}

function supportedValue(clause, spec) {
  const quote = clause.quote.normalize('NFKC')
  if (clause.field === 'sex') {
    if (!spec.values.includes(clause.value)) return false
    const expected = clause.value === 'female' ? '女' : '男'
    const opposite = expected === '女' ? '男' : '女'
    return quote.includes(expected) && !quote.includes(opposite)
  }
  const [min, max] = Array.isArray(clause.value) ? clause.value : []
  if (clause.value?.length !== 2 || ![min, max].every(n => Number.isInteger(n) && n >= 0 && n <= 120) || min > max) return false
  // Both inclusive limits must be directly supported by the quoted numerals.
  const numbers = quote.match(/\d+/g)?.map(Number)
  return numbers?.length === 2 && numbers[0] === min && numbers[1] === max
}

function rulesFrom(entries) {
  if (entries.size !== 4) return null
  const age = entries.get('age'), sex = entries.get('sex')
  const diabetes = entries.get('diabetes'), hypertension = entries.get('hypertension')
  return normalizePrescreenRules({
    minAge: age.value[0], maxAge: age.value[1], sex: sex.value,
    diabetesSubject: diabetes.subject, diabetes: diabetes.value,
    hypertensionSubject: hypertension.subject, excludeHypertension: hypertension.value
  })
}

const issueMessages = {
  ambiguous: '请给出明确可执行的定义或改写条件。',
  unsupported: '此条件超出当前四项规则，需澄清后重试。',
  uncovered: '这段原句没有可核对的结构化条件，需澄清。',
  missing: '缺少这项条件的明确表述。'
}

export function validateConditionDraft(payload, text) {
  if (conditionInputError(text) || !payload || !Array.isArray(payload.clauses) || !Array.isArray(payload.issues) ||
      payload.clauses.length > 4 || payload.issues.length > 12) return null
  const occupied = [], entries = new Map(), issues = [], seen = new Set()
  const addIssue = (reason, quote, field) => {
    if (!issues.some(item => item.reason === reason && item.quote === quote && item.field === field)) {
      issues.push({ reason, quote, field, message: issueMessages[reason] })
    }
  }
  for (const clause of payload.clauses) {
    const field = clause?.field
    if (typeof field !== 'string' || !Object.hasOwn(conditions, field) || seen.has(field)) return null
    const spec = conditions[field]
    if (typeof clause.quote !== 'string' || /[，,；;。]|并且|以及|同时|而且|另外|此外|且/.test(clause.quote)) return null
    const span = resolveExcerpt(text, clause.quote, occupied)
    if (!span || clause.direction !== spec.direction || clause.operator !== spec.operator ||
        !spec.subjects.includes(clause.subject)) return null
    seen.add(field)
    occupied.push(span)
    if (spec.operator === 'history') {
      if (!spec.values.includes(clause.value)) return null
      const expected = expectedHistoryValue(field, span.quote.normalize('NFKC'), clause.subject)
      if (expected === null) {
        addIssue('unsupported', span.quote, field)
        continue
      }
      if (clause.value !== expected) return null
    } else if (!supportedValue(clause, spec)) {
      return null
    }
    entries.set(field, {
      field, direction: spec.direction, subject: clause.subject, operator: spec.operator, value: clause.value, quote: span.quote
    })
  }
  for (const issue of payload.issues) {
    if (!['ambiguous', 'unsupported'].includes(issue?.reason)) return null
    const span = resolveExcerpt(text, issue.quote, occupied)
    if (!span) return null
    occupied.push(span)
    addIssue(issue.reason, span.quote)
  }
  // Guard against common vagueness even when a provider marks its response as complete.
  for (const [phrase] of text.matchAll(ambiguous)) {
    if (!issues.some(issue => issue.reason === 'ambiguous' && issue.quote.includes(phrase))) {
      addIssue('ambiguous', phrase)
    }
  }
  let cursor = 0
  const uncovered = (end) => {
    const gap = text.slice(cursor, end).trim()
    if (gap.replace(connector, '')) addIssue('uncovered', gap)
  }
  for (const span of occupied.sort((a, b) => a.start - b.start)) {
    uncovered(span.start)
    cursor = span.end
  }
  uncovered(text.length)
  for (const field of Object.keys(conditions)) {
    if (!entries.has(field)) addIssue('missing', '', field)
  }
  const rules = rulesFrom(entries)
  return {
    status: issues.length ? 'needs_clarification' : 'draft',
    clauses: [...entries.values()],
    issues,
    rules: issues.length ? null : rules
  }
}
