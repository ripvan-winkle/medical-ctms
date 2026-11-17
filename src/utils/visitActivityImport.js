export function visitActivityImportKey(item) {
  return JSON.stringify([item.group, item.visit, item.name, item.code])
}

export function parseActivityRequired(value) {
  const text = String(value ?? '').trim()
  if (!text || text === '选做') return { valid: true, required: false }
  if (text === '必做') return { valid: true, required: true }
  return { valid: false, required: false }
}

export function validateActivityCsvHeader(header) {
  const fields = ['访视组', '访视名称', '活动名称', '代码', '是否必做']
  const duplicate = fields.find(field => header.filter(value => value === field).length > 1)
  return duplicate ? `表头包含重复的「${duplicate}」列，请修正后重新导入` : ''
}

export function validateActivityCsvRow(cells, header, line) {
  return cells.length === header.length ? '' : `第 ${line} 行：列数为 ${cells.length}，与表头的 ${header.length} 列不一致`
}

export function parseActivityCsv(text) {
  const source = String(text ?? '').replace(/^\uFEFF/, '')
  const rows = []
  let row = [], cell = '', quoted = false, afterQuote = false, line = 1, rowStartLine = 1, quoteStartLine = 1
  const pushCell = () => { row.push(cell); cell = ''; afterQuote = false }
  const pushRow = () => { pushCell(); rows.push({ cells: row, line: rowStartLine }); row = [] }
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    if (quoted) {
      if (ch === '"') {
        if (source[i + 1] === '"') { cell += '"'; i++ } else { quoted = false; afterQuote = true }
      } else {
        cell += ch
        if (ch === '\n') line++
      }
    } else if (ch === ',') {
      pushCell()
    } else if (ch === '\n' || ch === '\r') {
      pushRow()
      if (ch === '\r' && source[i + 1] === '\n') i++
      line++
      rowStartLine = line
    } else if (afterQuote) {
      if (!/\s/.test(ch)) throw new Error(`第 ${line} 行：引号后的内容格式无效`)
    } else if (ch === '"') {
      if (cell.trim()) throw new Error(`第 ${line} 行：引号位置无效`)
      cell = ''; quoted = true; quoteStartLine = line
    } else {
      cell += ch
    }
  }
  if (quoted) throw new Error(`第 ${quoteStartLine} 行：CSV 引号未闭合`)
  if (cell.length || row.length || afterQuote) pushRow()
  return rows.filter(r => r.cells.some(c => String(c).trim() !== ''))
}
