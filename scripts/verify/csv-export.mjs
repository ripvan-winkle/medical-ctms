import assert from 'node:assert/strict'
import { csvText } from '../../src/utils/csvExport.js'

const csv = csvText(['名称', '数值', '备注'], [['含,逗号', -12, '双"引号'], ['=1+1', 2, '  @name']])
assert.equal(csv, '\ufeff"名称","数值","备注"\r\n"含,逗号","-12","双""引号"\r\n"\'=1+1","2","\'  @name"')
console.log('CSV escapes delimiters and protects formula-like text without changing numbers')
