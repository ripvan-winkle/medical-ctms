import { csvText } from './csvExport.js'

function reportDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }
  const text = String(value || '')
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ''
}

export function filterReportRows(rows, filter = {}) {
  const range = Array.isArray(filter.dateRange) ? filter.dateRange : []
  const start = reportDate(range[0]), end = reportDate(range[1])
  return rows.filter(row => {
    const date = reportDate(row.submittedAt)
    return (!filter.department || row.department === filter.department) &&
      (!filter.status || row.status === filter.status) &&
      (!start || (date && date >= start)) && (!end || (date && date <= end))
  })
}

const REPORT_COLUMNS = [
  ['basic', '申请编号', 'applicationId'], ['basic', '项目名称', 'projectName'], ['basic', '申办方', 'sponsor'],
  ['basic', '科室', 'department'], ['basic', 'PI', 'pi'], ['basic', '提交日期', 'submittedAt'],
  ['node', '当前节点', 'currentNode'], ['elapsed', '流转耗时', 'elapsed'], ['status', '状态', 'status']
]
export function reportRowsCsv(rows, groups = ['basic', 'node', 'elapsed', 'status']) {
  const columns = REPORT_COLUMNS.filter(([group]) => groups.includes(group))
  return csvText(columns.map(([, label]) => label), rows.map(row => columns.map(([, , key]) => row[key])))
}

