// Each synthetic record carries a human annotation and the exact source text.
export const PRESCREEN_DATE = '2026-11-18'
export const PRESCREEN_CASE_VERSION = 'CTMS-PRESCREEN-SYNTH-1'
export const FIXED_PRESCREEN_TEXT = '我要20–45周岁的女性，患有二型糖尿病，没有高血压'

const demographics = (birthDate, sex = 'female') => ({
  location: '基本资料',
  text: `出生日期 ${birthDate}，性别${sex === 'female' ? '女' : '男'}。`,
  facts: [
    { field: 'birthDate', value: birthDate, subject: 'self' },
    { field: 'sex', value: sex, subject: 'self' }
  ]
})
const history = (field, subject, value, text) => ({
  location: subject === 'family' ? '家族史' : '病史',
  text,
  facts: [{ field, subject, value }]
})
const diabetes = history('diabetes', 'self', 'yes', '本人确诊二型糖尿病。')
const noHypertension = history('hypertension', 'self', 'no', '本人明确否认高血压病史。')
const hypertension = history('hypertension', 'self', 'yes', '本人有明确高血压病史。')

function syntheticCase(number, birthDate, histories, sex = 'female', supplement) {
  const id = `PS-SYN-${number}`
  const records = [{
    id: `${id}-R1`,
    date: '2026-11-10',
    sections: [demographics(birthDate, sex), ...histories]
  }]
  if (supplement) records.push({ id: `${id}-R2`, date: '2026-11-12', sections: [supplement] })
  return { id, records }
}

export const prescreenCases = [
  syntheticCase('01', '2006-11-18', [diabetes, noHypertension]),
  syntheticCase('02', '1981-11-18', [diabetes, noHypertension]),
  syntheticCase('03', '2006-11-19', [diabetes]),
  syntheticCase('04', '1980-11-18', [diabetes, noHypertension]),
  syntheticCase('05', '1990-03-15', [history('diabetes', 'family', 'yes', '母亲确诊二型糖尿病。'), noHypertension]),
  syntheticCase('06', '1991-05-03', [history('diabetes', 'self', 'suspected', '本人疑似二型糖尿病，待进一步检查。'), noHypertension]),
  syntheticCase('07', '1993-06-15', [diabetes, hypertension]),
  syntheticCase('08', '1994-07-19', [diabetes, { location: '本次测量', text: '记录本次血压 118/76 mmHg。', facts: [] }]),
  syntheticCase('09', '1992-08-01', [diabetes, noHypertension], 'female', hypertension),
  syntheticCase('10', '1995-02-17', [diabetes, noHypertension], 'male'),
  syntheticCase('11', '1989-09-05', [history('diabetes', 'self', 'no', '本人明确否认二型糖尿病病史。'), noHypertension])
]
