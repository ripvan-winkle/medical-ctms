import assert from 'node:assert/strict'
import { parseActivityCsv, parseActivityRequired, validateActivityCsvHeader, validateActivityCsvRow, visitActivityImportKey } from '../../src/utils/visitActivityImport.js'

assert.deepEqual(parseActivityRequired('必做'), { valid: true, required: true })
assert.deepEqual(parseActivityRequired('选做'), { valid: true, required: false })
assert.deepEqual(parseActivityRequired(''), { valid: true, required: false })
assert.equal(parseActivityRequired('必须').valid, false)
assert.notEqual(
  visitActivityImportKey({ group: 'A|B', visit: 'C', name: 'D', code: 'E' }),
  visitActivityImportKey({ group: 'A', visit: 'B|C', name: 'D', code: 'E' })
)
assert.deepEqual(parseActivityCsv('\uFEFFA,B\r\n"一,二","含""引号""\n换行"\r\n\r\nC,D'), [
  { cells: ['A', 'B'], line: 1 }, { cells: ['一,二', '含"引号"\n换行'], line: 2 }, { cells: ['C', 'D'], line: 5 }
])
assert.throws(() => parseActivityCsv('A,B\n"未闭合\n'), /第 2 行：CSV 引号未闭合/)
assert.throws(() => parseActivityCsv('A,B\n"值"多余,数据'), /引号后的内容格式无效/)
assert.throws(() => parseActivityCsv('A,B\n不"合法,数据'), /引号位置无效/)
assert.match(validateActivityCsvHeader(['访视组', '访视名称', '活动名称', '代码', '代码']), /重复.*代码/)
assert.equal(validateActivityCsvHeader(['访视组', '访视名称', '活动名称', '代码', '是否必做']), '')
assert.match(validateActivityCsvRow(['一', '二'], ['A', 'B', 'C'], 5), /第 5 行.*列数/)
assert.match(validateActivityCsvRow(['一', '二', '三', '四'], ['A', 'B', 'C'], 6), /第 6 行.*列数/)
assert.equal(validateActivityCsvRow(['一', '', '三'], ['A', 'B', 'C'], 7), '')
console.log('Visit activity import validates required status and distinguishes composite keys')
