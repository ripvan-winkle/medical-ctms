import { prescreenCases } from './recruitmentPrescreenCases.js'

export const PRESCREEN_CASE_VERSION_V2 = 'CTMS-PRESCREEN-SYNTH-2'

const fact = (field, value, subject = 'self') => ({ field, value, subject })
const section = (location, text, ...facts) => ({ location, text, facts })
const record = (id, date, ...sections) => ({ id, date, sections })
const base = (birthDate) => section('基本资料', `登记出生日期 ${birthDate}，性别女。`, fact('birthDate', birthDate), fact('sex', 'female'))

export const prescreenCasesV2 = [
  ...prescreenCases,
  { id: 'PS-SYN-12', records: [
    record('PS-SYN-12-R1', '2026-11-13', base('2006-11-17'),
      section('疾病记录', '合成问诊确认本人曾诊断为 2 型糖尿病。', fact('diabetes', 'yes')),
      section('既往史', '本人否认高血压病史。', fact('hypertension', 'no')))
  ] },
  { id: 'PS-SYN-13', records: [
    record('PS-SYN-13-R1', '2026-11-10', base('1980-11-19'),
      section('诊断', '本人确诊二型糖尿病。', fact('diabetes', 'yes')),
      section('否认项', '本人明确表示没有高血压病史。', fact('hypertension', 'no'))),
    record('PS-SYN-13-R2', '2026-11-14',
      section('电话复核', '本人再次否认高血压病史。', fact('hypertension', 'no')))
  ] },
  { id: 'PS-SYN-14', records: [
    record('PS-SYN-14-R1', '2026-11-08', base('1980-11-18'),
      section('诊断', '本人已确诊二型糖尿病。', fact('diabetes', 'yes')),
      section('初次记录', '本人否认有高血压病史。', fact('hypertension', 'no'))),
    record('PS-SYN-14-R2', '2026-11-16',
      section('补录', '另一份合成记录明确记载本人有高血压病史。', fact('hypertension', 'yes')))
  ] },
  { id: 'PS-SYN-15', records: [
    record('PS-SYN-15-R1', '2026-11-11', base('1987-02-12'),
      section('已有病史', '本人报告既往明确诊断高血压。', fact('hypertension', 'yes')))
  ] },
  { id: 'PS-SYN-16', records: [
    record('PS-SYN-16-R1', '2026-11-12', base('1994-09-19'),
      section('本人病史', '本人明确否认二型糖尿病病史。', fact('diabetes', 'no')),
      section('家族史', '其父亲确诊二型糖尿病。', fact('diabetes', 'yes', 'family')),
      section('本人病史', '本人否认高血压病史。', fact('hypertension', 'no')))
  ] },
  { id: 'PS-SYN-17', records: [
    record('PS-SYN-17-R1', '2026-11-14', base('1992-09-25'),
      section('诊断', '本人有明确的二型糖尿病诊断。', fact('diabetes', 'yes')),
      section('本人病史', '本人明确否认高血压。', fact('hypertension', 'no')),
      section('家族史', '母亲有高血压病史。', fact('hypertension', 'yes', 'family')))
  ] },
  { id: 'PS-SYN-18', records: [
    record('PS-SYN-18-R1', '2026-11-15', base('1990-01-01'),
      section('诊断', '本人已被诊断为二型糖尿病。', fact('diabetes', 'yes')),
      section('家族史', '母亲明确否认有高血压病史。', fact('hypertension', 'no', 'family')))
  ] },
  { id: 'PS-SYN-19', records: [
    record('PS-SYN-19-R1', '2026-11-10', base('1985-04-16'),
      section('首份本人病史', '记录一记载本人确诊二型糖尿病。', fact('diabetes', 'yes')),
      section('高血压史', '本人明确否认高血压病史。', fact('hypertension', 'no'))),
    record('PS-SYN-19-R2', '2026-11-17',
      section('补充本人病史', '记录二记载本人明确否认二型糖尿病病史。', fact('diabetes', 'no')))
  ] },
  { id: 'PS-SYN-20', records: [
    record('PS-SYN-20-R1', '2026-11-17',
      section('基本资料', '只记录性别女，出生日期缺失。', fact('sex', 'female')),
      section('诊断', '本人确诊二型糖尿病。', fact('diabetes', 'yes')),
      section('病史待核对', '记录提及本人疑似高血压。', fact('hypertension', 'suspected')),
      section('一次测量', '本次血压测得 116/77 mmHg。'))
  ] }
]
