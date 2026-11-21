export const PRESCREEN_FACTS_PATH = '/api/ctms/prescreen/facts'
export const FACT_FIELDS = Object.freeze({
  birthDate: '出生日期',
  sex: '记录性别',
  diabetes: '二型糖尿病病史',
  hypertension: '高血压病史'
})
export const FACT_VALUES = Object.freeze({
  female: '女', male: '男', yes: '肯定', no: '否定', suspected: '疑似'
})

export function annotatedFacts(record) {
  return record.sections.flatMap((part, index) => part.facts.map(fact => ({
    ...fact, section: index + 1, quote: part.text
  })))
}

function dateValid(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

export function validateFactDraft(payload, record) {
  if (!record || !Array.isArray(payload?.facts) || payload.facts.length > 24) return null
  const keys = new Set()
  const facts = []
  for (const fact of payload.facts) {
    if (!fact || typeof fact.field !== 'string' || !Object.hasOwn(FACT_FIELDS, fact.field) ||
        !Number.isInteger(fact.section) || fact.section < 1 || typeof fact.value !== 'string') return null
    const part = record.sections[fact.section - 1]
    if (!part || fact.quote !== part.text) return null

    if (fact.field === 'birthDate' || fact.field === 'sex') {
      if (fact.subject !== 'self') return null
      if (fact.field === 'birthDate' ? !dateValid(fact.value) : !['female', 'male'].includes(fact.value)) return null
    } else if (!['self', 'family'].includes(fact.subject) || !['yes', 'no', 'suspected'].includes(fact.value)) {
      return null
    }
    const key = factKey(fact)
    if (keys.has(key)) return null
    keys.add(key)
    facts.push({ field: fact.field, subject: fact.subject, value: fact.value, section: fact.section, quote: part.text })
  }
  return facts
}

const factKey = ({ section, field, subject }) => JSON.stringify([section, field, subject])

export function compareFactDraft(record, facts) {
  const reference = new Map(annotatedFacts(record).map(fact => [factKey(fact), fact]))
  const reviewed = facts.map(fact => {
    const manual = reference.get(factKey(fact))
    reference.delete(factKey(fact))
    return { fact, manual, match: !manual ? 'extra' : manual.value === fact.value ? 'same' : 'different' }
  })
  return [...reviewed, ...[...reference.values()].map(manual => ({ manual, match: 'missing' }))]
}
