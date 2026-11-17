import { downloadText } from './projectManagement.js'

export function csvText(header, rows) {
  const cell = value => {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
  }
  return '\ufeff' + [header, ...rows].map(row => row.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(name, header, rows) {
  downloadText(name, csvText(header, rows), 'text/csv;charset=utf-8')
}
