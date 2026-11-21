import { PRESCREEN_DATE } from '../data/recruitmentPrescreenCases.js'
import { matchesRecruitmentCondition, validateRecruitmentConditions } from './hospitalRecruitmentConditions.js'

export const FIXED_PRESCREEN_RULES = Object.freeze({
  minAge: 20,
  maxAge: 45,
  sex: 'female',
  diabetesSubject: 'self',
  diabetes: 'yes',
  hypertensionSubject: 'self',
  excludeHypertension: 'yes'
})

export const emptyPrescreenRules = () => ({
  minAge: '', maxAge: '', sex: '', diabetesSubject: 'self', diabetes: '',
  hypertensionSubject: 'self', excludeHypertension: ''
})

export const PRESCREEN_OUTCOMES = Object.freeze({
  met: '满足本次预筛条件',
  conflict: '发现条件冲突',
  pending: '资料不足待复核'
})

const validChoice = (value, choices) => choices.includes(value)
export function normalizePrescreenRules(draft) {
  if (!draft) return null
  const { minAge, maxAge, sex, diabetesSubject, diabetes, hypertensionSubject, excludeHypertension } = draft
  const validAge = age => typeof age === 'number' && Number.isInteger(age) && age >= 0 && age <= 120
  if (!validAge(minAge) || !validAge(maxAge) || minAge > maxAge) return null
  if (!validChoice(sex, ['female', 'male']) ||
      !validChoice(diabetesSubject, ['self', 'family']) ||
      !validChoice(hypertensionSubject, ['self', 'family']) ||
      !validChoice(diabetes, ['yes', 'no']) ||
      !validChoice(excludeHypertension, ['yes', 'no'])) return null
  return { minAge, maxAge, sex, diabetesSubject, diabetes, hypertensionSubject, excludeHypertension }
}

function ageOn(birthDate, date) {
  const [year, month, day] = date.split('-').map(Number)
  const [birthYear, birthMonth, birthDay] = birthDate.split('-').map(Number)
  const beforeBirthday = month < birthMonth || (month === birthMonth && day < birthDay)
  return year - birthYear - Number(beforeBirthday)
}

function assess(key, sources, subject, predicate, describe, evidence) {
  const matching = sources.filter(source => source.subject === subject)
  if (!matching.length) {
    return {
      key, outcome: 'pending', evidence,
      reason: evidence.length ? '已有记录的归属不同，缺少指定对象的病史' : '病例未记录所需事实'
    }
  }
  const values = [...new Set(matching.map(source => source.value))]
  if (values.length > 1 || values[0] === 'suspected') {
    return {
      key, outcome: 'pending', evidence: matching,
      reason: values.length > 1 ? '记录相互矛盾，须核对来源' : '仅记载疑似，须进一步核对'
    }
  }
  const value = values[0]
  return { key, outcome: predicate(value) ? 'met' : 'conflict', reason: describe(value), evidence: matching }
}

export function runSyntheticPrescreen(cases, draft) {
  const rules = normalizePrescreenRules(draft)
  if (!rules) return []
  return evaluateConditions(cases, [
    { field: 'age', subject: 'self', value: { min: rules.minAge, max: rules.maxAge }, zone: 'include' },
    { field: 'sex', subject: 'self', value: rules.sex, zone: 'include' },
    { field: 'diabetes', subject: rules.diabetesSubject, value: rules.diabetes, zone: 'include' },
    { field: 'hypertension', subject: rules.hypertensionSubject, value: rules.excludeHypertension, zone: 'exclude' }
  ])
}

export function runRecruitmentConditions(cases, conditions) {
  if (validateRecruitmentConditions(conditions)) return []
  return evaluateConditions(cases, conditions)
}

const fieldChecks = {
  age: {
    source: 'birthDate',
    toValue: value => ageOn(value, PRESCREEN_DATE),
    describe: value => `预筛日周岁 ${ageOn(value, PRESCREEN_DATE)}`
  },
  sex: { source: 'sex', describe: value => `记录性别为${value === 'female' ? '女' : '男'}` },
  diabetes: { source: 'diabetes', describe: value => value === 'yes' ? '记录明确记载确诊' : '记录明确否认病史' },
  hypertension: { source: 'hypertension', describe: value => value === 'yes' ? '记录明确记载有高血压病史' : '记录明确否认高血压病史' }
}

function evaluateConditions(cases, conditions) {
  return cases.map(item => {
    const sources = item.records.flatMap(record => record.sections.flatMap(section =>
      section.facts.map(fact => ({
        ...fact, id: record.id, date: record.date, location: section.location, text: section.text
      }))))
    const clauses = conditions.map(({ id, field, subject, value, zone }) => {
      const check = fieldChecks[field]
      const evidence = sources.filter(source => source.field === check.source)
      const predicate = actual => {
        const normalized = check.toValue ? check.toValue(actual) : actual
        return matchesRecruitmentCondition(field, value, normalized) === (zone === 'include')
      }
      const clause = assess(field, evidence, subject, predicate, check.describe, evidence)
      return id ? { ...clause, conditionId: id } : clause
    })
    const outcome = clauses.some(clause => clause.outcome === 'conflict') ? 'conflict'
      : clauses.some(clause => clause.outcome === 'pending') ? 'pending' : 'met'
    return { ...item, outcome, clauses }
  })
}
