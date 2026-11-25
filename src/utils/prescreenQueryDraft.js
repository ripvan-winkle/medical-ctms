import { conditionInputError } from './prescreenDraftContract.js'
import { CONDITION_FIELDS, validateRecruitmentConditions } from './hospitalRecruitmentConditions.js'

export const QUERY_DRAFT_CONTRACT = 'query-v2'
export const DEFAULT_QUERY_TEXT = '20-45周岁的女性 有二型糖尿病 并没有高血压'
export const QUERY_DRAFT_EXAMPLE = '我要20–45周岁的女性，拥有二型糖尿病，不含有高血压'

const diagnosis = '(?:(?:二|2|II)型糖尿病|T2DM|高血压)'
const relative = '(?:家族(?:中|成员)?|家人|亲属|父母|父亲|母亲|父母亲|兄弟|姐妹|子女|祖父|祖母|外公|外婆)'
const history = new RegExp(`^(?:(排除|需排除|应排除|不纳入|纳入|仅纳入|要求|必须|须))?(?:(?:患者|受试者)?本人|患者|受试者)?(?:的)?(${relative})?(明确否认|明确无|明确没有|不含有|不包含|没有|否认|不患有?|未患有?|无|拥有|明确有|(?:已经|已)?确诊(?:患有|为)?|诊断为|患有|患|有|存在)?(${diagnosis})(家族史|病史|史)?$`, 'i')
const negation = /^(?:明确否认|明确无|明确没有|不含有|不包含|没有|否认|不患有?|未患有?|无)$/
const ageBoundary = /不(?:包含?|包括|计入|含有?)\s*(?:两个?|两侧|两端|上下限|上下界|边界|端点|下限|上限|下界|上界|\d+)|(?:端点|两端|边界|上下限|上下界|下限|上限|下界|上界)[^，,。；;]{0,12}不(?:包含|含|包括|计入|取|算)|开区间|排除端点|不取等/
const ageComparator = /未满|不满|超过|大于|小于|以上|以下|[<>＜＞]/
const alternative = /或(?:者|是)?|任一|择一|二者之一|二选一|\//
const leading = /^(?:(?:你好|请帮我|请为我|请找|我想找|我想要|我想|我要|帮我|请|筛选|招募|寻找|选出|找出|找|符合|年龄为|年龄在|年龄介于|年龄|周岁在|条件为|条件|限|为)\s*)+/
const trailing = /(?:的?(?:患者|人群|候选人|志愿者|参与者)|的|者|为宜)$/
const messages = {
  ambiguous: '请补充明确、可执行的条件。',
  unsupported: '当前筛选无法表达这个条件，请改写。',
  omitted: '响应遗漏了这段条件，请重试或手工核对。',
  mismatch: '响应与原文语义不一致，请重试或手工核对。',
  conflict: '已识别的条件存在冲突，请改写原句或手工调整。'
}

function excerpt(text, start, end) {
  const quote = text.slice(start, end).trim()
  const offset = text.indexOf(quote, start)
  return { quote, start: offset, end: offset + quote.length }
}

function classify(span) {
  const phrase = span.quote.normalize('NFKC').replace(/\s/g, '')
  const age = /^(?:仅纳入|纳入)?(\d{1,3})(?:周?岁)?(?:[-‐‑‒–—−~〜至到])(\d{1,3})(?:周?岁)?(?:(?:[（(])?(?:含两端|包含两端|含端点|包含端点)(?:[）)])?)?$/.exec(phrase)
  if (age) {
    const value = [Number(age[1]), Number(age[2])]
    if (value[0] <= value[1] && value[1] <= 120) {
      return { field: 'age', direction: 'include', subject: 'self', operator: 'betweenInclusive', value }
    }
  }
  const sex = /^(?:仅限|仅|限|性别为|性别是|性别[:：])?([男女])(?:性|士)?$/.exec(phrase)
  if (sex) return { field: 'sex', direction: 'include', subject: 'self', operator: 'equals', value: sex[1] === '女' ? 'female' : 'male' }
  const match = history.exec(phrase)
  if (!match) return null
  const [, instruction, family, polarity, disease, suffix] = match
  const field = disease === '高血压' ? 'hypertension' : 'diabetes'
  const subject = family || suffix === '家族史' ? 'family' : 'self'
  const excluded = /^(?:排除|需排除|应排除|不纳入)$/.test(instruction)
  const negative = negation.test(polarity)
  if (!polarity && !excluded && !suffix) return null
  if (field === 'hypertension' && !excluded && !instruction && !negative && !family && !suffix) return null
  const implicitExclusion = field === 'hypertension' && negative && !instruction
  return {
    field, subject, operator: 'history',
    direction: excluded || implicitExclusion ? 'exclude' : 'include',
    value: negative && !implicitExclusion ? 'no' : 'yes'
  }
}

export function supportedQueryExcerpt(quote) {
  return !conditionInputError(quote) && quote === quote.trim() ? classify({ quote }) : null
}

export function queryConditionMatchesExcerpt(condition) {
  const quoted = supportedQueryExcerpt(condition.excerpt?.quote)
  if (!quoted || quoted.field !== condition.field || quoted.subject !== condition.subject ||
      quoted.direction !== condition.zone) return false
  return quoted.field === 'age'
    ? quoted.value[0] === condition.value?.min && quoted.value[1] === condition.value?.max
    : quoted.value === condition.value
}

export function queryTraceLabel(trace) {
  if (trace?.mode === 'fixture') return '固定响应'
  if (trace?.provider === 'ollama') return '本机 Ollama 实时解析'
  if (trace?.provider === 'qwen') return 'Qwen 实时解析'
  return '实时解析'
}

// Infer adjacency only when the entire piece has one supported reading.
function splitAdjacent(text, offset, raw) {
  const memo = new Map()
  function read(start, sexOnly = false) {
    if (start === raw.length) return [[]]
    const key = `${start}:${sexOnly}`
    if (memo.has(key)) return memo.get(key)
    const readings = []
    for (let end = start + 1; end <= raw.length; end++) {
      if (/\s/.test(raw[end - 1])) continue
      const span = excerpt(text, offset + start, offset + end)
      const condition = classify(span)
      if (!condition || (sexOnly && condition.field !== 'sex')) continue
      const gap = /^\s*(?:(并|和|与|及|的)\s*)?/.exec(raw.slice(end))
      const next = end + gap[0].length
      const modifiesSex = gap[1] === '的'
      const positiveDiabetes = condition.field === 'diabetes' && condition.direction === 'include' && condition.value === 'yes'
      if ((gap[1] && next === raw.length) || (modifiesSex && condition.field !== 'age' && !positiveDiabetes)) continue
      for (const tail of read(next, modifiesSex)) readings.push([{ span, condition }, ...tail])
      if (readings.length > 1) break
    }
    memo.set(key, readings)
    return readings
  }
  const readings = read(0)
  return readings.length === 1 ? readings[0] : null
}

function segments(text) {
  const found = []
  const blockedAge = ageBoundary.test(text) || ageComparator.test(text)
  if (alternative.test(text)) return [{ span: excerpt(text, 0, text.length), condition: null }]
  for (const part of text.matchAll(/[^，,；;。！!？?、]+/g)) {
    for (const piece of part[0].matchAll(/(?:并且|以及|同时|而且|且)|(?:(?!(?:并且|以及|同时|而且|且)).)+/g)) {
      const value = piece[0]
      if (/^(并且|以及|同时|而且|且)$/.test(value)) continue
      const index = part.index + piece.index
      const raw = value.trim().replace(leading, '').replace(trailing, '').trim()
      if (!raw) continue
      const start = index + value.indexOf(raw)
      const span = excerpt(text, start, start + raw.length)
      const condition = classify(span)
      const parts = condition ? [{ span, condition }] : splitAdjacent(text, start, raw) ?? [{ span, condition: null }]
      for (const part of parts) {
        found.push(blockedAge && part.condition?.field === 'age' ? { ...part, condition: null } : part)
      }
    }
  }
  return found
}

export function toQueryCondition(clause, id, source) {
  return {
    id, field: clause.field, subject: clause.subject, zone: clause.direction,
    operator: CONDITION_FIELDS[clause.field].operator,
    value: clause.field === 'age' ? { min: clause.value[0], max: clause.value[1] } : clause.value,
    source, excerpt: { quote: clause.quote, start: clause.start, end: clause.end }
  }
}

const sameMeaning = (item, expected) => ['field', 'direction', 'subject', 'operator'].every(key => item[key] === expected[key]) &&
  (Array.isArray(expected.value) ? Array.isArray(item.value) && item.value.length === 2 && item.value.every((n, i) => n === expected.value[i]) : item.value === expected.value)

const unresolvedReason = span => /近期|最近|控制良好|疑似|可能/.test(span.quote) ? 'ambiguous' : 'unsupported'

const overlaps = (a, b) => a.start < b.end && b.start < a.end

function locate(text, quote, used) {
  if (typeof quote !== 'string' || !quote.trim() || quote !== quote.trim()) return null
  for (let start = text.indexOf(quote); start >= 0; start = text.indexOf(quote, start + 1)) {
    const span = { quote, start, end: start + quote.length }
    if (!used.some(other => overlaps(other, span))) return span
  }
  return null
}

function validClause(clause) {
  if (!clause || typeof clause.field !== 'string' || !Object.hasOwn(CONDITION_FIELDS, clause.field) ||
      !['include', 'exclude'].includes(clause.direction) || !['self', 'family'].includes(clause.subject)) return false
  const spec = { age: 'betweenInclusive', sex: 'equals', diabetes: 'history', hypertension: 'history' }
  if (clause.operator !== spec[clause.field]) return false
  if (clause.field === 'age') return Array.isArray(clause.value) && clause.value.length === 2 && clause.value.every(Number.isInteger)
  return (clause.field === 'sex' ? ['female', 'male'] : ['yes', 'no']).includes(clause.value)
}

export function validateQueryDraft(payload, text) {
  if (conditionInputError(text) || !Array.isArray(payload?.clauses) || !Array.isArray(payload?.issues) ||
      payload.clauses.length > 12 || payload.issues.length > 12) return null
  const used = []
  const candidates = []
  const issues = []
  const parts = segments(text)
  const addIssue = (reason, span) => {
    if (!issues.some(item => item.start === span.start && item.end === span.end)) {
      issues.push({ ...span, reason, message: messages[reason] })
    }
  }
  const matched = new Set()
  const rejected = new Set()
  for (const clause of payload.clauses) {
    if (!validClause(clause)) return null
    const span = locate(text, clause.quote, used)
    if (!span) {
      const repeated = locate(text, clause.quote, [])
      const sameField = parts.filter(part => part.condition?.field === clause.field)
      const related = repeated ? parts.find(part => overlaps(part.span, repeated))
        : sameField.length === 1 ? sameField[0] : null
      if (!related) return null
      rejected.add(related)
      addIssue('mismatch', related.span)
      continue
    }
    used.push(span)
    const part = parts.find(({ span: full }) => span.start <= full.start && full.end <= span.end &&
      !parts.some(other => other.span !== full && overlaps(other.span, span)))
    const hasOffsets = Object.hasOwn(clause, 'start') || Object.hasOwn(clause, 'end')
    if (!part?.condition || !sameMeaning(clause, part.condition) ||
        (hasOffsets && (clause.start !== span.start || clause.end !== span.end))) {
      const related = part ?? parts.find(candidate => overlaps(candidate.span, span))
      if (!related) return null
      rejected.add(related)
      addIssue(related.condition ? 'mismatch' : unresolvedReason(related.span), related.span)
      continue
    }
    if (matched.has(part)) return null
    matched.add(part)
    candidates.push(part)
  }
  for (const issue of payload.issues) {
    if (!['ambiguous', 'unsupported'].includes(issue?.reason)) return null
    const span = locate(text, issue.quote, used)
    if (!span) return null
    used.push(span)
  }
  for (const part of parts) {
    if (matched.has(part) || rejected.has(part)) continue
    const reason = part.condition ? 'omitted' : unresolvedReason(part.span)
    addIssue(reason, part.span)
  }
  if (!parts.length && !issues.length) addIssue('unsupported', excerpt(text, 0, text.length))
  const clauses = candidates.filter(part => !rejected.has(part)).map(part => ({ ...part.condition, ...part.span }))
  if (clauses.length && validateRecruitmentConditions(clauses.map((item, i) => toQueryCondition(item, String(i), 'ai')))) {
    const range = excerpt(text, 0, text.length)
    issues.push({ ...range, reason: 'conflict', message: messages.conflict })
  }
  return {
    status: issues.length ? 'needs_clarification' : 'draft',
    clauses: clauses.sort((a, b) => a.start - b.start),
    issues: issues.sort((a, b) => a.start - b.start)
  }
}

export function summarizeQueryDraft(text, response) {
  const payload = { clauses: response?.clauses, issues: [] }
  const checked = validateQueryDraft(payload, text)
  // Server can report an omitted segment as a semantic mismatch using its raw model output.
  if (!checked || checked.status !== response.status || checked.clauses.length !== response.clauses.length ||
      !Array.isArray(response.issues) || response.issues.length !== checked.issues.length ||
      checked.clauses.some((item, i) => response.clauses[i].start !== item.start || response.clauses[i].end !== item.end ||
        response.clauses[i].quote !== item.quote)) return null
  const issues = checked.issues.map(issue => {
    const server = response.issues.find(item => item?.start === issue.start && item.end === issue.end && item.quote === issue.quote)
    if (server?.reason === 'mismatch' && issue.reason === 'omitted') return { ...issue, reason: 'mismatch', message: messages.mismatch }
    return server?.reason === issue.reason ? issue : null
  })
  return issues.every(Boolean) ? { ...checked, issues } : null
}
