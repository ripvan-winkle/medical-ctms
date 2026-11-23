import { conditionInputError } from './prescreenDraftContract.js'

export const PROJECT_DRAFT_CONTRACT = 'project-001-v1'
export const PROJECT_DRAFT_EXAMPLE = '找病理记录支持实体瘤、且方案演示分层为 L1 的候选，缺少分层资料的留给我复核'
export const projectFields = Object.freeze({
  pathology: { label: '病理记录', allowed: ['solid'], clause: '演示预筛 P1', description: '组织病理记录支持实体瘤。' },
  stratum: { label: '方案演示分层', allowed: ['L1', 'L2'], clause: '演示预筛 P2', description: '按本次指定的方案演示分层比较。分层缺失或矛盾时提交人工复核。' }
})
export const projectValueLabel = value => ({ solid: '支持实体瘤', nonSolid: '明确非实体瘤' })[value] || value

function segments(text) {
  if (/或|任一|二选一|\/|别于|除外|之外/.test(text)) return [{ quote: text, start: 0, end: text.length }]
  return Array.from(text.matchAll(/[^，,、。；;！!？?]+/g), match => {
    const quote = match[0].trim()
    const start = match.index + match[0].indexOf(quote)
    return { quote, start, end: start + quote.length }
  }).filter(span => span.quote)
}

function readSpan(quote) {
  const phrase = quote.normalize('NFKC').replace(/\s/g, '')
    .replace(/^(?:请帮我找|帮我找|请筛选|请查找|请找|找出|筛选|查找|寻找|找|并且|以及|同时|并|且)/, '')
    .replace(/的候选(?:人)?$/, '')
  if (/^(?:组织)?病理(?:报告|记录)(?:证实|显示|支持|确认)(?:为)?实体瘤$/.test(phrase)) return { field: 'pathology', value: 'solid' }
  const stratum = /^(?:方案)?(?:演示)?分层(?:字段)?(?:是|为|等于|=)(L[12])$/i.exec(phrase)
  if (stratum) return { field: 'stratum', value: stratum[1].toUpperCase() }
  if (/^(?:缺少|缺失)(?:方案)?(?:演示)?分层(?:资料|记录|证据)(?:的)?(?:留给我|留待人工|需人工|需要|应|待|转人工)复核$/.test(phrase)) return { policy: true }
  return null
}

// The model may split an adjacent conjunction, but every clause must independently match its exact source.
function locate(text, quote) {
  if (typeof quote !== 'string' || !quote || quote !== quote.trim()) return null
  const start = text.indexOf(quote)
  if (start === -1 || text.indexOf(quote, start + 1) !== -1) return null
  return { quote, start, end: start + quote.length }
}
function readInput(text) {
  return segments(text).flatMap(span => {
    if (readSpan(span.quote) || /或|任一|二选一|\//.test(span.quote)) return [span]
    const joined = /(.+?)(并且|以及|同时|且)(.+)/.exec(span.quote)
    if (!joined || !readSpan(joined[1]) || !readSpan(joined[3])) return [span]
    return [joined[1], joined[3]].map((part, index) => {
      const quote = part.trim()
      const offset = index === 0 ? 0 : joined[1].length + joined[2].length
      const start = span.start + offset + part.indexOf(quote)
      return { quote, start, end: start + quote.length }
    })
  }).map(span => ({ ...span, expected: readSpan(span.quote) }))
}

export function projectFixtureDraft(text) {
  const clauses = [], issues = []
  for (const span of readInput(text)) {
    if (span.expected?.field && locate(text, span.quote)) clauses.push({ ...span.expected, operator: 'equals', quote: span.quote })
    else if (!span.expected?.policy && !span.expected?.field && locate(text, span.quote)) issues.push({ reason: 'unsupported', quote: span.quote })
  }
  return { clauses, issues }
}

export function validateProjectDraft(payload, text) {
  if (conditionInputError(text) || !payload || !Array.isArray(payload.clauses) || !Array.isArray(payload.issues) ||
      payload.clauses.length > 6 || payload.issues.length > 14) return null
  const clauses = [], issues = [], used = new Set()
  const expected = readInput(text)
  for (const clause of payload.clauses) {
    const span = locate(text, clause?.quote)
    const source = span && expected.find(item => item.start <= span.start && item.end >= span.end)
    if (!source?.expected?.field || used.has(source.start) || clause.field !== source.expected.field ||
        clause.value !== source.expected.value || clause.operator !== 'equals' ||
        readSpan(span.quote)?.field !== source.expected.field || readSpan(span.quote)?.value !== source.expected.value) return null
    used.add(source.start)
    clauses.push({ ...span, field: clause.field, value: clause.value, operator: 'equals' })
  }
  for (const issue of payload.issues) {
    if (!locate(text, issue?.quote) || !['ambiguous', 'unsupported'].includes(issue.reason)) return null
  }
  for (const span of expected) {
    if (span.expected?.policy || used.has(span.start)) continue
    issues.push({ quote: span.quote, reason: span.expected?.field ? 'omitted' : 'unsupported' })
  }
  if (!expected.length) issues.push({ quote: text, reason: 'unsupported' })
  if (new Set(clauses.map(clause => clause.field)).size !== clauses.length) issues.push({ quote: text, reason: 'conflict' })
  return { status: issues.length || !clauses.length ? 'needs_clarification' : 'draft', clauses, issues }
}

// Only recognized synthetic condition phrases reach the configured external provider.
export function projectDraftCanUseModel(text) {
  const spans = readInput(text)
  if (spans.some(span => !span.expected)) return false
  const fields = spans.flatMap(span => span.expected.field ? [span.expected.field] : [])
  return fields.length > 0 && new Set(fields).size === fields.length
}
