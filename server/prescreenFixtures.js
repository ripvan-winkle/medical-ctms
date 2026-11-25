import { DEFAULT_QUERY_TEXT, QUERY_DRAFT_EXAMPLE } from '../src/utils/prescreenQueryDraft.js'
import { FIXED_PRESCREEN_TEXT } from '../src/data/recruitmentPrescreenCases.js'

export const FIXTURE_PARAPHRASE = '请筛选年龄20到45岁的女性，确诊2型糖尿病且无高血压病史'
const samples = [
  { text: FIXED_PRESCREEN_TEXT, quotes: ['20–45周岁', '女性', '患有二型糖尿病', '没有高血压'] },
  { text: FIXTURE_PARAPHRASE, quotes: ['年龄20到45岁', '女性', '确诊2型糖尿病', '无高血压病史'] }
]
export function fixtureDraft(text) {
  const sample = samples.find(item => item.text === text)
  if (!sample) return {
    clauses: [],
    issues: [{ quote: text, reason: /近期|控制良好/.test(text) ? 'ambiguous' : 'unsupported' }]
  }
  return fourClauses(sample.quotes)
}

function fourClauses([age, sex, diabetes, hypertension], range = [20, 45], gender = 'female') {
  return {
    clauses: [
      { field: 'age', direction: 'include', subject: 'self', operator: 'betweenInclusive', value: range, quote: age },
      { field: 'sex', direction: 'include', subject: 'self', operator: 'equals', value: gender, quote: sex },
      { field: 'diabetes', direction: 'include', subject: 'self', operator: 'history', value: 'yes', quote: diabetes },
      { field: 'hypertension', direction: 'exclude', subject: 'self', operator: 'history', value: 'yes', quote: hypertension }
    ],
    issues: []
  }
}

const querySamples = new Map([
  ['纳入18至65周岁、患有二型糖尿病的女性；排除本人有高血压史者。', fourClauses(['纳入18至65周岁', '女性', '患有二型糖尿病', '排除本人有高血压史'], [18, 65])],
  ['仅纳入18至65周岁的女性，确诊二型糖尿病；排除本人有高血压史', fourClauses(['仅纳入18至65周岁', '女性', '确诊二型糖尿病', '排除本人有高血压史'], [18, 65])],
  ['纳入18至65周岁、患有二型糖尿病的男性；排除本人有高血压史者', fourClauses(['纳入18至65周岁', '男性', '患有二型糖尿病', '排除本人有高血压史'], [18, 65], 'male')],
  ...['有', '无'].map(polarity => {
    const quote = `排除本人${polarity}高血压史`
    return [quote, { clauses: [{ field: 'hypertension', direction: 'exclude', subject: 'self', operator: 'history',
      value: polarity === '有' ? 'yes' : 'no', quote }], issues: [] }]
  }),
  [DEFAULT_QUERY_TEXT, fourClauses(['20-45周岁', '女性', '有二型糖尿病', '没有高血压'])],
  [QUERY_DRAFT_EXAMPLE, fourClauses(['20–45周岁', '女性', '拥有二型糖尿病', '不含有高血压'])],
  [FIXTURE_PARAPHRASE, fixtureDraft(FIXTURE_PARAPHRASE)],
  ['女性', { clauses: [{ field: 'sex', direction: 'include', subject: 'self', operator: 'equals', value: 'female', quote: '女性' }], issues: [] }],
  ['母亲确诊二型糖尿病，近期控制良好', {
    clauses: [{ field: 'diabetes', direction: 'include', subject: 'family', operator: 'history', value: 'yes', quote: '母亲确诊二型糖尿病' }],
    issues: [{ reason: 'ambiguous', quote: '近期控制良好' }]
  }]
])

export function fixtureQueryDraft(text) {
  return querySamples.get(text) ?? { clauses: [], issues: [{ quote: text, reason: 'unsupported' }] }
}
