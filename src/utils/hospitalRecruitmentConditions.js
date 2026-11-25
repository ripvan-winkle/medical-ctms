export const CONDITION_FIELDS = Object.freeze({
  age: { label: '年龄', operator: 'between', value: { min: 20, max: 45 } },
  sex: { label: '性别', operator: 'is', value: 'female' },
  diabetes: { label: '二型糖尿病史', operator: 'is', value: 'yes' },
  hypertension: { label: '高血压史', operator: 'is', value: 'yes' }
})

export function createRecruitmentCondition(field, id, source = 'manual') {
  const definition = CONDITION_FIELDS[field]
  return {
    id, field, operator: definition.operator,
    subject: 'self', value: field === 'age' ? { ...definition.value } : definition.value,
    source
  }
}

export function conditionText({ field, value, subject }) {
  const label = CONDITION_FIELDS[field].label
  if (field === 'age') return `${label} ${value.min ?? '—'}–${value.max ?? '—'} 周岁（含两端）`
  if (field === 'sex') return `${label}为${value === 'female' ? '女' : '男'}`
  return `${subject === 'family' ? '亲属' : '本人'}${value === 'yes' ? '有' : '无'}${label}`
}

export function recruitmentClauseLabel(zone, outcome) {
  if (outcome === 'pending') return '证据不足'
  if (zone === 'exclude') return outcome === 'conflict' ? '排除项命中' : '排除项未命中'
  return outcome === 'conflict' ? '纳入项不满足' : '纳入项满足'
}

const conditionKey = ({ field, subject }) => `${field}:${subject}`
const ageRange = Array.from({ length: 121 }, (_, age) => age)
const choices = { age: ageRange, sex: ['female', 'male'], diabetes: ['yes', 'no'], hypertension: ['yes', 'no'] }

export function matchesRecruitmentCondition(field, expected, actual) {
  return field === 'age' ? actual >= expected.min && actual <= expected.max : actual === expected
}

export function recruitmentConditionGroups(included, excluded) {
  return [
    ...included.map(condition => ({ ...condition, zone: 'include' })),
    ...excluded.map(condition => ({ ...condition, zone: 'exclude' }))
  ]
}

export function validateRecruitmentConditions(conditions) {
  if (!conditions.length) return '请至少添加一条条件。'
  const possible = new Map()
  for (const condition of conditions) {
    const { field, value, operator, subject, zone } = condition
    const definition = Object.hasOwn(CONDITION_FIELDS, field) ? CONDITION_FIELDS[field] : null
    if (!definition || operator !== definition.operator || !['include', 'exclude'].includes(zone)) return '存在不支持的条件。'
    const label = definition.label
    if (field === 'age' || field === 'sex') {
      if (subject !== 'self') return `${label}只能按本人资料筛选。`
    } else if (!['self', 'family'].includes(subject)) return `请选择${label}的对象。`
    const validValue = field === 'age'
      ? ageRange.includes(value?.min) && ageRange.includes(value?.max) && value.min <= value.max
      : choices[field].includes(value)
    if (!validValue) return field === 'age' ? '请输入 0–120 的整数周岁，最低周岁不得大于最高周岁。' : `请选择${label}的有效取值。`
    const key = conditionKey(condition)
    const domain = possible.get(key) ?? choices[field]
    const remaining = domain.filter(actual => matchesRecruitmentCondition(field, value, actual) === (zone === 'include'))
    if (!remaining.length) return `${label}条件相互冲突，请调整后再筛选。`
    possible.set(key, remaining)
  }
  return ''
}

export function recruitmentConditionSignature(conditions) {
  return JSON.stringify(conditions.map(({ field, subject, operator, value, zone }) =>
    JSON.stringify([field, subject, operator, field === 'age' ? [value?.min, value?.max] : value, zone])).sort())
}

export function recruitmentExample(create) {
  return {
    included: ['age', 'sex', 'diabetes'].map(create),
    excluded: [create('hypertension')]
  }
}
